// Tumbler game server: runs every round, decides each alarm point from a
// provably fair hash chain, and keeps play-money balances. Node 18+, no dependencies.
//
//   node server.js            → http://localhost:8080
//   PORT=3000 SALT=... node server.js
//
// FAIRNESS (hash chain, the scheme most crash games use)
//   At first start the server draws a secret random seed s0 with crypto.randomBytes
//   and hashes it N times: s1 = sha256(s0), s2 = sha256(s1), …, sN. sN is the
//   "terminating hash" and is published straight away, together with the public salt.
//   Rounds use the chain backwards: round 1 uses s(N-1), round 2 uses s(N-2), …
//   so each round's seed hashes to the previous round's seed (and round 1's to sN).
//   Before a round starts, players are shown sha256(seed): the commitment.
//   After the alarm rings, the seed itself is revealed. Anyone can check that
//   sha256(seed) matches the commitment and recompute the alarm point:
//     h = HMAC-SHA256(key = seed, message = salt), as hex
//     r = first 13 hex digits (52 bits) / 2^52            (uniform in [0,1))
//     alarm = r < 0.05 ? 1.00 : floor(0.95 / (1 - r) * 100) / 100
//   Because the whole chain is fixed by sN before round 1, the server cannot swap
//   in a seed it likes better later. Set SALT to a public value that did not exist
//   when the chain was made (e.g. a future Bitcoin block hash) for the strongest
//   guarantee; otherwise a random salt is published alongside the terminating hash.

'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 8080;
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const STATE = path.join(DATA, 'state.json');
const CHAIN_LEN = +process.env.CHAIN_LEN || 100000;
const BOTS = process.env.BOTS !== '0';

// game rules: must match the client and verify.html
const RTP = 0.95, RATE = 0.094, ACC = 0.000707, MAXM = 1500;
const WAIT = 20, START_BAL = 100000; // cents
const MIN_BET = 10;                  // cents

const sha256 = hex => crypto.createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex');
const alarmFor = (seed, salt) => {
  const h = crypto.createHmac('sha256', Buffer.from(seed, 'hex')).update(salt).digest('hex');
  const r = parseInt(h.slice(0, 13), 16) / 2 ** 52;
  return r < 1 - RTP ? 1 : Math.floor(RTP / (1 - r) * 100) / 100;
};
const mAt = t => Math.exp(RATE * t + ACC * t * t);
const tFor = m => m <= 1 ? 0 : (-RATE + Math.sqrt(RATE * RATE + 4 * ACC * Math.log(m))) / (2 * ACC);
const rid = n => crypto.randomBytes(n).toString('hex');

// ---------- persistent state ----------
let st;
try { st = JSON.parse(fs.readFileSync(STATE, 'utf8')) } catch (e) { st = null }
if (!st || !st.s0) st = { players: {}, history: [], open: {} };
let chain = [];
function newChain() {
  st.s0 = rid(32); st.N = CHAIN_LEN; st.k = 1;
  st.salt = process.env.SALT || st.salt || rid(16);
  buildChain(); st.terminal = chain[st.N];
  console.log(`new hash chain: ${st.N} rounds, terminating hash ${st.terminal}, salt ${st.salt}`);
}
function buildChain() { chain = [st.s0]; for (let i = 1; i <= st.N; i++) chain.push(sha256(chain[i - 1])) }
if (!st.s0) newChain(); else { if (process.env.SALT && process.env.SALT !== st.salt) console.warn('SALT differs from the published salt; keeping the published one'); buildChain() }
// bets that were open when the server stopped are refunded
for (const [tok, c] of Object.entries(st.open || {})) if (st.players[tok]) st.players[tok].bal += c;
st.open = {};
let dirty = true;
const save = () => { dirty = true };
setInterval(() => { if (!dirty) return; dirty = false; fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(STATE + '.tmp', JSON.stringify(st)); fs.renameSync(STATE + '.tmp', STATE) }, 1000).unref();

// ---------- round engine ----------
// R.bets: Map pid -> {pid, name, tok|null, bet (cents), auto, out, joinAt, bot}
let R;
const NAMES = ['earlybird', 'snoozer88', 'tickTockTom', 'nightowl_', 'bellringer', 'k8te', 'alarmist', 'momo.p', 'zed_', 'frankie_b', 'r0b0', 'penny_p', 'grizz', 'juno', 'tempo', 'owlet', 'sundial', 'cuckoo9', 'marty.mc', 'hourglass', 'lazy_sunday', 'pip'];
const BOT_BETS = [1, 2, 3, 4, 5, 5, 8, 10, 10, 15, 20, 25, 40, 50, 100, 120];
const rnd = () => crypto.randomInt(2 ** 32) / 2 ** 32; // bots only; outcomes come from the chain

function startWait() {
  if (st.k >= st.N) newChain();
  const seed = chain[st.N - st.k];
  R = { id: st.k, phase: 'wait', seed, hash: sha256(seed), alarm: alarmFor(seed, st.salt), waitEnds: Date.now() + WAIT * 1000, bets: new Map() };
  if (BOTS) {
    const n = 8 + Math.floor(rnd() * 12), pool = [...NAMES].sort(() => rnd() - .5);
    for (let i = 0; i < n; i++) {
      const pid = 'b' + rid(4);
      R.bets.set(pid, { pid, name: rnd() < .15 ? '(Hidden)' : pool[i], tok: null, bot: true, bet: BOT_BETS[Math.floor(rnd() * BOT_BETS.length)] * 100, auto: Math.min(60, Math.floor(1.01 / (1 - rnd() * .92) * 100) / 100), out: 0, joinAt: R.waitEnds - WAIT * 1000 + (3 + rnd() * (WAIT - 4)) * 1000 });
    }
  }
  send({ type: 'wait', id: R.id, hash: R.hash, waitEnds: R.waitEnds, players: list() });
}
function startRun() {
  R.phase = 'run'; R.startAt = Date.now();
  R.max = R.alarm >= MAXM; R.endAt = R.startAt + tFor(R.max ? MAXM : R.alarm) * 1000;
  send({ type: 'run', id: R.id, startAt: R.startAt });
}
function pay(b, out) {
  b.out = out;
  if (b.tok) { const p = st.players[b.tok]; p.bal += Math.floor(b.bet * Math.round(out * 100) / 100); delete st.open[b.tok]; save() }
  send({ type: 'cash', pid: b.pid, out });
}
function endRun() {
  // auto cashouts below the alarm were reached before it rang, so they pay
  for (const b of R.bets.values()) if (!b.out && b.auto && b.auto < R.alarm && b.auto <= MAXM) pay(b, b.auto);
  if (R.max) for (const b of R.bets.values()) if (!b.out) pay(b, MAXM);
  for (const b of R.bets.values()) if (b.tok) delete st.open[b.tok];
  const rec = { id: R.id, hash: R.hash, seed: R.seed, alarm: R.alarm, at: Date.now() };
  st.history.unshift(rec); st.history = st.history.slice(0, 500); st.k++; save();
  send({ type: 'end', ...rec, kind: R.max ? 'max' : 'alarm' });
  startWait();
}
setInterval(() => {
  const now = Date.now();
  if (R.phase === 'wait') { if (now >= R.waitEnds) startRun(); return }
  const m = mAt((now - R.startAt) / 1000);
  if (now >= R.endAt) return endRun();
  for (const b of R.bets.values()) if (!b.out && b.auto && b.auto <= m) pay(b, b.auto);
}, 20);

// ---------- players ----------
function player(tok) {
  if (tok && st.players[tok]) return [tok, st.players[tok]];
  tok = rid(16);
  const p = st.players[tok] = { pid: 'p' + rid(4), bal: START_BAL };
  p.name = 'player-' + p.pid.slice(1, 5); save();
  return [tok, p];
}
const list = () => [...R.bets.values()].map(b => ({ pid: b.pid, name: b.name, bet: b.bet / 100, out: b.out, joinAt: b.joinAt, bot: b.bot }));
const roundInfo = tok => {
  const p = tok && st.players[tok], mine = p && R.bets.get(p.pid);
  return { id: R.id, phase: R.phase, hash: R.hash, waitEnds: R.waitEnds, startAt: R.startAt, players: list(), you: mine ? { bet: mine.bet / 100, out: mine.out, auto: mine.auto } : null };
};

// ---------- http ----------
const clients = new Set();
function send(o) { const s = `data: ${JSON.stringify(o)}\n\n`; for (const c of clients) c.write(s) }
setInterval(() => { for (const c of clients) c.write(': ping\n\n') }, 15000).unref();
const STATIC = { '/': 'index.html', '/index.html': 'index.html', '/verify.html': 'verify.html' };
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)) };
function body(req) {
  return new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 2048) { no(new Error('too big')); req.destroy() } }); req.on('end', () => { try { ok(d ? JSON.parse(d) : {}) } catch (e) { no(e) } }) });
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), tok = req.headers['x-player'] || u.searchParams.get('t');
  try {
    if (req.method === 'GET' && STATIC[u.pathname]) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      return fs.createReadStream(path.join(__dirname, STATIC[u.pathname])).pipe(res);
    }
    if (u.pathname === '/api/hello') {
      const [t, p] = player(tok);
      return json(res, 200, { game: 'tumbler', token: t, pid: p.pid, name: p.name, bal: p.bal / 100, now: Date.now(), salt: st.salt, terminal: st.terminal, chainLen: st.N, round: roundInfo(t), history: st.history.slice(0, 30), rules: { RTP, RATE, ACC, MAXM, WAIT } });
    }
    if (u.pathname === '/api/time') return json(res, 200, { now: Date.now() });
    if (u.pathname === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(': hi\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
    }
    if (u.pathname === '/api/rounds') {
      const n = Math.max(1, Math.min(500, +u.searchParams.get('limit') || 50));
      return json(res, 200, { salt: st.salt, terminal: st.terminal, chainLen: st.N, next: { id: R.id, hash: R.hash }, rounds: st.history.slice(0, n) });
    }
    if (req.method !== 'POST' || !u.pathname.startsWith('/api/')) return json(res, 404, { error: 'not found' });
    const p = tok && st.players[tok];
    if (!p) return json(res, 401, { error: 'unknown player' });
    const q = await body(req), mine = R.bets.get(p.pid);
    switch (u.pathname) {
      case '/api/bet': {
        if (R.phase !== 'wait') return json(res, 409, { error: 'Bets are closed until the next countdown.' });
        if (mine) return json(res, 409, { error: 'You already have a bet in this round.' });
        const bet = Math.round(+q.stake * 100);
        if (!(bet >= MIN_BET)) return json(res, 400, { error: 'Minimum bet is $0.10.' });
        if (bet > p.bal) return json(res, 400, { error: 'Not enough balance.' });
        const auto = +q.autoCash >= 1.01 ? Math.min(MAXM, Math.floor(+q.autoCash * 100) / 100) : 0;
        p.bal -= bet; st.open[tok] = bet; save();
        R.bets.set(p.pid, { pid: p.pid, name: p.name, tok, bot: false, bet, auto, out: 0, joinAt: Date.now() });
        send({ type: 'players', id: R.id, players: list() });
        return json(res, 200, { bet: bet / 100, auto, bal: p.bal / 100 });
      }
      case '/api/cancel': {
        if (R.phase !== 'wait' || !mine) return json(res, 409, { error: 'No bet to cancel.' });
        p.bal += mine.bet; delete st.open[tok]; R.bets.delete(p.pid); save();
        send({ type: 'players', id: R.id, players: list() });
        return json(res, 200, { bal: p.bal / 100 });
      }
      case '/api/cashout': {
        // the server's own clock decides: the multiplier at the moment this request arrives
        const now = Date.now();
        if (R.phase !== 'run' || !mine || mine.out) return json(res, 409, { error: 'Nothing to cash out.' });
        if (now >= R.endAt) return json(res, 409, { error: 'Too late: the alarm already rang.' });
        const out = Math.max(1, Math.min(R.alarm, Math.floor(mAt((now - R.startAt) / 1000) * 100) / 100));
        if (out >= R.alarm) return json(res, 409, { error: 'Too late: the alarm already rang.' });
        pay(mine, out);
        return json(res, 200, { out, bal: p.bal / 100 });
      }
      case '/api/refill': {
        if (st.open[tok]) return json(res, 409, { error: 'Finish this round first.' });
        p.bal = START_BAL; save();
        return json(res, 200, { bal: p.bal / 100 });
      }
    }
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 400, { error: 'bad request' }) }
}).listen(PORT, () => {
  startWait();
  console.log(`Tumbler on http://localhost:${PORT}  ·  round ${st.k} of ${st.N}  ·  terminating hash ${st.terminal}`);
});
