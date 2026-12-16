# Tumbler

An alarm-clock crash game with provably fair rounds. Play money only.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The game. Served by `server.js` it plays online; opened anywhere else it plays an offline demo. |
| `server.js` | Game server (Node 18+, no dependencies). It runs every round, decides each alarm point, validates bets and cash-outs, and keeps balances. |
| `verify.html` | Lets anyone check a round's revealed seed. When the server serves it, it also checks the latest 50 rounds automatically. |
| `data/state.json` | Created on first run. **It holds the secret chain seed, so never serve or share it.** |

## Run it

```bash
node server.js
```

Then open <http://localhost:8080>.

Settings, all optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `8080` | Port to listen on |
| `SALT` | random | Public salt that is mixed into every result |
| `CHAIN_LEN` | `100000` | Rounds per hash chain |
| `DATA_DIR` | `./data` | Where `state.json` is stored |
| `BOTS` | on | Set to `0` to turn off the simulated players |

## How fairness works

1. **Chain creation.** On first start the server draws a secret 32-byte seed `s0` with `crypto.randomBytes`. It hashes it N times: `s1 = SHA-256(s0)`, and so on up to `sN`.
2. **Publication.** `sN` (the terminating hash) and the salt are published before round 1.
3. **Seed order.** Rounds use the chain backwards. Round *k* uses `s(N-k)`, so each round's seed hashes to the previous round's seed.
4. **Before each round:** players see `SHA-256(seed)`, the commitment, while betting is open.
5. **After the alarm rings,** the seed is revealed. Then:
   - `h = HMAC-SHA256(key = seed, message = salt)`
   - `r = first 13 hex digits of h / 2^52`
   - `alarm = r < 0.05 ? 1.00 : floor(0.95 / (1 - r) * 100) / 100`, capped as a ×1500 jackpot.

Clients never receive a seed or an alarm point until the round has ended. A cash-out pays the multiplier at the moment the request reaches the server, provided the alarm has not rung yet.

For the strongest guarantee, set `SALT` to a public value that did not exist when the chain was created, such as a future Bitcoin block hash. Announce the value before round 1. Then even the operator could not have picked a chain with favourable results.

## Not done yet before real money

This is a working fairness core, not a licensed casino. Real money would also need:

- **Accounts and storage:**
  - real accounts and authentication (today a random token in the browser identifies a player);
  - a database with transactions in place of the JSON file;
  - payments, KYC (identity checks) and age checks.
- **Security:**
  - HTTPS;
  - rate limiting;
  - running several server instances safely.
- **Compliance:**
  - a gambling licence for each place you operate;
  - independent RNG and game certification, e.g. GLI or eCOGRA;
  - responsible-gambling tools: limits, self-exclusion, reality checks.
