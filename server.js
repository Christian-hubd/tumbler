// Tinkr game server: runs every round, decides each alarm point from a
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
//     alarm = r < 1 - RTP ? 1.00 : floor(RTP / (1 - r) * 100) / 100
//   RTP is the operator's return-to-player setting (0.95 by default); every round records the RTP
//   it was played at, so it can be verified later even if the setting changes.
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

// fixed game rules: must match the client and verify.html
const RATE = 0.094, ACC = 0.000707, MAXM = 1500;
const WAIT = 20, START_BAL = 100000; // cents
// operator settings: changed from the Operator settings screen (only from this computer), saved in state.json
const CFG_DEFAULT = { rtp: 0.95, minBet: 0.10, maxBet: 1000, maxWin: 250000, bots: true, dual: true };
function checkCfg(c) {
  const o = { rtp: +c.rtp, minBet: Math.round(+c.minBet * 100) / 100, maxBet: Math.round(+c.maxBet * 100) / 100, maxWin: Math.round(+c.maxWin * 100) / 100, bots: !!c.bots, dual: !!c.dual };
  if (!(o.rtp >= 0.9 && o.rtp <= 0.99) || !(o.minBet >= 0.01) || !(o.maxBet >= o.minBet) || !(o.maxWin >= o.maxBet) || o.maxWin > 1e9) return null;
  return o;
}

const sha256 = hex => crypto.createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex');
const alarmFor = (seed, salt, RTP) => {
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
st.cfg = checkCfg({ ...CFG_DEFAULT, ...(st.cfg || {}) }) || { ...CFG_DEFAULT };
if (process.env.BOTS === '0') st.cfg.bots = false;
let chain = [];
function newChain() {
  st.s0 = rid(32); st.N = CHAIN_LEN; st.k = 1;
  st.salt = process.env.SALT || st.salt || rid(16);
  buildChain(); st.terminal = chain[st.N];
  console.log(`new hash chain: ${st.N} rounds, terminating hash ${st.terminal}, salt ${st.salt}`);
}
function buildChain() { chain = [st.s0]; for (let i = 1; i <= st.N; i++) chain.push(sha256(chain[i - 1])) }
if (!st.s0) newChain(); else { if (process.env.SALT && process.env.SALT !== st.salt) console.warn('SALT differs from the published salt; keeping the published one'); buildChain() }
// bets that were open when the server stopped are refunded (keys are "token:slot")
for (const [k, c] of Object.entries(st.open || {})) { const tok = k.split(':')[0]; if (st.players[tok]) st.players[tok].bal += c }
st.open = {};
let dirty = true;
const save = () => { dirty = true };
setInterval(() => { if (!dirty) return; dirty = false; fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(STATE + '.tmp', JSON.stringify(st)); fs.renameSync(STATE + '.tmp', STATE) }, 1000).unref();

// ---------- round engine ----------
// R.bets: Map "pid:slot" -> {pid, slot, name, tok|null, bet (cents), auto, cap, out, joinAt, bot}
// every player may hold two bets per round (slot 0 and slot 1); cap is the multiplier at which the
// operator's maximum win is reached, so the bet is cashed out there automatically
let R;
const NAMES = ['earlybird', 'snoozer88', 'tickTockTom', 'nightowl_', 'bellringer', 'k8te', 'alarmist', 'momo.p', 'zed_', 'frankie_b', 'r0b0', 'penny_p', 'grizz', 'juno', 'tempo', 'owlet', 'sundial', 'cuckoo9', 'marty.mc', 'hourglass', 'lazy_sunday', 'pip'];
const BOT_BETS = [1, 2, 3, 4, 5, 5, 8, 10, 10, 15, 20, 25, 40, 50, 100, 120];
const rnd = () => crypto.randomInt(2 ** 32) / 2 ** 32; // bots only; outcomes come from the chain
const capFor = bet => Math.min(MAXM, Math.floor(st.cfg.maxWin * 100 / bet * 100) / 100);
const key = (pid, slot) => pid + ':' + slot;

function startWait() {
  if (st.k >= st.N) newChain();
  const seed = chain[st.N - st.k];
  const rtp = st.cfg.rtp;
  R = { id: st.k, phase: 'wait', seed, rtp, hash: sha256(seed), alarm: alarmFor(seed, st.salt, rtp), waitEnds: Date.now() + WAIT * 1000, bets: new Map() };
  if (st.cfg.bots) {
    const n = 8 + Math.floor(rnd() * 12), pool = [...NAMES].sort(() => rnd() - .5);
    for (let i = 0; i < n; i++) {
      const pid = 'b' + rid(4), bet = Math.min(st.cfg.maxBet * 100, Math.max(st.cfg.minBet * 100, BOT_BETS[Math.floor(rnd() * BOT_BETS.length)] * 100));
      R.bets.set(key(pid, 0), { pid, slot: 0, name: rnd() < .15 ? '(Hidden)' : pool[i], tok: null, bot: true, bet, cap: capFor(bet), auto: Math.min(60, Math.floor(1.01 / (1 - rnd() * .92) * 100) / 100), out: 0, joinAt: R.waitEnds - WAIT * 1000 + (3 + rnd() * (WAIT - 4)) * 1000 });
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
  if (b.tok) { const p = st.players[b.tok]; p.bal += Math.floor(b.bet * Math.round(out * 100) / 100); delete st.open[key(b.tok, b.slot)]; save() }
  send({ type: 'cash', pid: b.pid, slot: b.slot, out });
}
function endRun() {
  // auto cashouts (and max-win caps) below the alarm were reached before it rang, so they pay
  for (const b of R.bets.values()) { const at = stopAt(b); if (!b.out && at < R.alarm && at <= MAXM) pay(b, at) }
  if (R.max) for (const b of R.bets.values()) if (!b.out) pay(b, Math.min(MAXM, b.cap));
  for (const b of R.bets.values()) if (b.tok) delete st.open[key(b.tok, b.slot)];
  const rec = { id: R.id, hash: R.hash, seed: R.seed, alarm: R.alarm, rtp: R.rtp, at: Date.now() };
  st.history.unshift(rec); st.history = st.history.slice(0, 500); st.k++; save();
  send({ type: 'end', ...rec, kind: R.max ? 'max' : 'alarm' });
  startWait();
}
setInterval(() => {
  const now = Date.now();
  if (R.phase === 'wait') { if (now >= R.waitEnds) startRun(); return }
  const m = mAt((now - R.startAt) / 1000);
  if (now >= R.endAt) return endRun();
  for (const b of R.bets.values()) if (!b.out && stopAt(b) <= m) pay(b, stopAt(b));
}, 20);
function stopAt(b) { return Math.min(b.auto || Infinity, b.cap) }

// ---------- players ----------
function player(tok) {
  if (tok && st.players[tok]) return [tok, st.players[tok]];
  tok = rid(16);
  const p = st.players[tok] = { pid: 'p' + rid(4), bal: START_BAL };
  p.name = 'player-' + p.pid.slice(1, 5); save();
  return [tok, p];
}
const list = () => [...R.bets.values()].map(b => ({ pid: b.pid, slot: b.slot, name: b.name, bet: b.bet / 100, out: b.out, joinAt: b.joinAt, bot: b.bot }));
const roundInfo = tok => {
  const p = tok && st.players[tok];
  const you = [0, 1].map(s => { const b = p && R.bets.get(key(p.pid, s)); return b ? { bet: b.bet / 100, out: b.out, auto: b.auto } : null });
  return { id: R.id, phase: R.phase, hash: R.hash, rtp: R.rtp, waitEnds: R.waitEnds, startAt: R.startAt, players: list(), you };
};
// errors carry a code so the game can show them in the player's language
const ERR = { closed: 'Bets are closed until the next countdown.', already: 'You already have this bet in the round.', min: 'Bet is below the minimum.', max: 'Bet is above the maximum.', balance: 'Not enough balance.', nobet: 'No bet to cancel.', nothing: 'Nothing to cash out.', late: 'Too late: the alarm already rang.', finish: 'Finish this round first.', dual: 'A second bet is not allowed.', local: 'Operator settings can only be changed from the computer running the server.', cfg: 'Invalid settings.' };
const fail = (res, status, code, extra) => json(res, status, { error: ERR[code], code, ...extra });
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

// ---------- http ----------
const clients = new Set();
function send(o) { const s = `data: ${JSON.stringify(o)}\n\n`; for (const c of clients) c.write(s) }
setInterval(() => { for (const c of clients) c.write(': ping\n\n') }, 15000).unref();
const HTML = 'text/html; charset=utf-8', JS = 'text/javascript; charset=utf-8';
const STATIC = { '/': ['index.html', HTML], '/index.html': ['index.html', HTML], '/verify.html': ['verify.html', HTML], '/strings.js': ['strings.js', JS] };
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)) };
function body(req) {
  return new Promise((ok, no) => { let d = ''; req.on('data', c => { d += c; if (d.length > 2048) { no(new Error('too big')); req.destroy() } }); req.on('end', () => { try { ok(d ? JSON.parse(d) : {}) } catch (e) { no(e) } }) });
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), tok = req.headers['x-player'] || u.searchParams.get('t');
  try {
    if (req.method === 'GET' && STATIC[u.pathname]) {
      const [file, type] = STATIC[u.pathname];
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
      return fs.createReadStream(path.join(__dirname, file)).pipe(res);
    }
    if (u.pathname === '/api/hello') {
      const [t, p] = player(tok);
      return json(res, 200, { game: 'tumbler', token: t, pid: p.pid, name: p.name, bal: p.bal / 100, now: Date.now(), salt: st.salt, terminal: st.terminal, chainLen: st.N, round: roundInfo(t), history: st.history.slice(0, 30), cfg: st.cfg, local: isLocal(req), rules: { RATE, ACC, MAXM, WAIT } });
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
    if (u.pathname === '/api/operator') {
      // operator settings: only from the machine running the server, applied from the next round
      if (!isLocal(req)) return fail(res, 403, 'local');
      const c = checkCfg(await body(req));
      if (!c) return fail(res, 400, 'cfg');
      st.cfg = c; save(); send({ type: 'cfg', cfg: c });
      return json(res, 200, { cfg: c });
    }
    const p = tok && st.players[tok];
    if (!p) return json(res, 401, { error: 'unknown player' });
    const q = await body(req), slot = q.slot === 1 ? 1 : 0, k = key(p.pid, slot), mine = R.bets.get(k);
    switch (u.pathname) {
      case '/api/bet': {
        if (R.phase !== 'wait') return fail(res, 409, 'closed');
        if (slot && !st.cfg.dual) return fail(res, 409, 'dual');
        if (mine) return fail(res, 409, 'already');
        const bet = Math.round(+q.stake * 100);
        if (!(bet >= Math.round(st.cfg.minBet * 100))) return fail(res, 400, 'min', { amt: st.cfg.minBet });
        if (bet > Math.round(st.cfg.maxBet * 100)) return fail(res, 400, 'max', { amt: st.cfg.maxBet });
        if (bet > p.bal) return fail(res, 400, 'balance');
        const auto = +q.autoCash >= 1.01 ? Math.min(MAXM, Math.floor(+q.autoCash * 100) / 100) : 0;
        p.bal -= bet; st.open[key(tok, slot)] = bet; save();
        R.bets.set(k, { pid: p.pid, slot, name: p.name, tok, bot: false, bet, auto, cap: capFor(bet), out: 0, joinAt: Date.now() });
        send({ type: 'players', id: R.id, players: list() });
        return json(res, 200, { slot, bet: bet / 100, auto, bal: p.bal / 100 });
      }
      case '/api/cancel': {
        if (R.phase !== 'wait' || !mine) return fail(res, 409, 'nobet');
        p.bal += mine.bet; delete st.open[key(tok, slot)]; R.bets.delete(k); save();
        send({ type: 'players', id: R.id, players: list() });
        return json(res, 200, { slot, bal: p.bal / 100 });
      }
      case '/api/cashout': {
        // the server's own clock decides: the multiplier at the moment this request arrives.
        // "slots": [0, 1] cashes out both bets at that same moment (tapping the clock)
        const now = Date.now(), slots = Array.isArray(q.slots) ? [...new Set(q.slots.filter(x => x === 0 || x === 1))] : [slot];
        const open = slots.map(s => R.bets.get(key(p.pid, s))).filter(b => b && !b.out);
        if (R.phase !== 'run' || !open.length) return fail(res, 409, 'nothing');
        const m = Math.floor(mAt((now - R.startAt) / 1000) * 100) / 100;
        if (now >= R.endAt || Math.max(1, m) >= R.alarm) return fail(res, 409, 'late');
        const outs = open.map(b => { const out = Math.max(1, Math.min(b.cap, m)); pay(b, out); return { slot: b.slot, out } });
        return json(res, 200, { outs, bal: p.bal / 100 });
      }
      case '/api/refill': {
        if (Object.keys(st.open).some(x => x.split(':')[0] === tok)) return fail(res, 409, 'finish');
        p.bal = START_BAL; save();
        return json(res, 200, { bal: p.bal / 100 });
      }
    }
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 400, { error: 'bad request' }) }
}).listen(PORT, () => {
  startWait();
  console.log(`Tinkr on http://localhost:${PORT}  ·  round ${st.k} of ${st.N}  ·  terminating hash ${st.terminal}`);
});
