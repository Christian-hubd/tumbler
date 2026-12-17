// Every piece of text a player sees in Tinkr lives in this file.
//
// TO ADD A LANGUAGE
//   1. Copy the whole "en" block below, paste it after it, and rename the copy, e.g. "es".
//   2. Translate the text on the right of each colon. Leave the keys on the left alone.
//   3. Keep anything in {braces} exactly as it is: the game fills in amounts, multipliers and names there.
//      Keep simple tags like <em>, <b> and <span class="r"> around the same words: they colour the text.
//   4. Set _locale (number and date format) and _currency for that market.
//   5. Open the game with ?lang=es at the end of the address. Missing keys fall back to English.
window.TINKR_TEXT = {
en: {
  _locale: 'en-US',
  _currency: 'USD',

  // loading screen and top bar
  loading: 'Loading…',
  soundOn: 'Sound on. Turn sound off',
  soundOff: 'Sound off. Turn sound on',
  effects: 'Effects',
  fxDark: 'Dark clock face',
  fxGlow: 'Violet glow',
  fxGold: 'Violet + gold jackpot',
  fxToast: 'Win toast',
  balance: 'Balance',
  maxWinPill: 'Max win {m}',
  rules: 'Rules',

  // big-wins ticker
  bigWins: 'BIG WINS',
  bigWinsNone: 'Wins of ×5 or {amt}+ show up here.',
  wonAmount: 'won {amt}',

  // bet panel
  manual: 'Manual',
  auto: 'Auto',
  betAmount: 'Bet amount',
  halve: 'Halve bet',
  double: 'Double bet',
  max: 'Max',
  quickBets: 'Quick bet amounts',
  autoCashout: 'Auto cashout',
  autoCashoutOff: 'Off (e.g. 2.00)',
  autoCashoutClear: 'Clear auto cashout',
  autoCashoutPresets: 'Auto cashout presets',
  winsAt: 'Wins <b>{amt}</b> at {m}',
  numberOfBets: 'Number of bets · 0 = no limit',
  secondBet: 'Second bet',
  secondBetAmount: 'Second bet amount',
  secondBetAuto: 'Second bet auto cashout',
  autoShort: 'Auto off',
  practiceRound: 'Free practice round',
  refill: 'Refill balance to {amt}',

  // bet buttons
  betBtn: 'Bet {amt} · {s}s',
  bet2Btn: '2nd bet {amt} · {s}s',
  cancelBtn: 'Cancel bet · {s}s',
  cancel2Btn: 'Cancel 2nd bet · {s}s',
  cashBtn: 'Cash out · {amt}',
  cash2Btn: 'Cash out 2nd · {amt}',
  cashedBtn: 'Cashed {amt} at {m}',
  inProgressBtn: 'Round in progress · bet next round',
  inProgress2Btn: '2nd bet: next round',
  practiceBtn: 'Practice · {amt} and climbing',
  startAuto: 'Start autobet',
  stopAuto: 'Stop autobet',
  stopAutoLeft: 'Stop autobet · {n} left',
  auto2Btn: '2nd bet {amt} · with autobet',

  // players list
  playersOne: '1 player',
  playersMany: '{n} players',
  waitingPlayers: 'Waiting for players…',
  you: 'You',
  hidden: '(Hidden)',

  // status line
  nextRound: 'Next round in {cd}.',
  placeYourBet: '<em>Place your bet.</em>',
  betPlaced: '<span class="g">Bet {amt} placed.</span> Starts in {cd}.',
  aFewSeconds: 'a few seconds',
  roundOn: 'Ticking up. <em>Cash out</em> before the alarm rings.',
  roundOnNoBet: 'Round on. You are sitting this one out.',
  practiceOn: 'Practice round: free {amt} bet, no alarm. <em>Watch it climb to {m}.</em>',
  cashedMsg: '<span class="g">Cashed out {amt}</span> at {m}. Let’s see where the alarm rings…',
  maxWinMsg: '<span class="g">Max win reached: {amt}</span> paid at {m}.',
  alarmAt: '<span class="r">Alarm at {m}.</span>',
  alarmInstant: '<span class="r">The alarm rang straight away at ×1.00.</span>',
  jackpotMsg: '<em>JACKPOT! The clock hit {m}.</em>',
  endPractice: ' A real {amt} bet still in at the top pays <em>{win}</em>. Practice over: no money moved.',
  endJackpot: ' Jackpot: <em>{amt}</em>.',
  endCashed: ' You cashed out at {m}.',
  endCashedTotal: ' You cashed out {amt} in total.',
  endLost: ' Your {amt} pot is gone.',
  endMixed: ' You cashed out {amt} and lost {lost}.',
  notEnough: '<span class="r">Not enough balance for that bet.</span> Lower it, or refill below.',
  autoDone: 'Autobet finished.',
  connLost: '<span class="r">Connection lost.</span> Reconnecting…',
  serverError: 'Server error.',
  settingsSaved: 'Operator settings saved. They apply from the next round.',

  // win toast
  toastCashed: 'Cashed out at {m}',
  toastMaxWin: 'Max win reached',
  toastJackpot: 'JACKPOT · {m}',
  toastPracticeJackpot: 'Practice jackpot · {m}',

  // on the clock face
  faceCashed: 'cashed {amt}',
  facePractice: '{amt} · practice',
  faceNoBet: 'no bet this round',
  facePotLost: 'pot lost',
  faceJackpot: 'JACKPOT · {amt}',
  faceAlarm: 'alarm!',
  clockLabel: 'Alarm clock. Tap or press space to place your bets during the countdown, or to cash out all open bets during the round',

  // recent results strip
  recent: 'Recent',
  noRounds: 'No rounds yet',
  verifyRound: 'Round {id}: {m}. Verify',

  // bets table
  all: 'All',
  highWins: 'High wins',
  luckyWins: 'Lucky wins',
  myBets: 'My bets',
  colGame: 'Game',
  colUser: 'User',
  colTime: 'Time',
  colWager: 'Wager',
  colMult: 'Mult',
  colPayout: 'Payout',
  noBets: 'No bets here yet.',
  yourReturn: 'Your return so far: {pct}% ({paid} back from {staked} wagered).',

  // provably fair line
  fairNext: '<b>Provably fair.</b> Next round #{id} is locked to the hash <code>{hash}…</code>, published before any bet.',
  fairLast: ' Round #{id} rang at <b>{m}</b>; its seed is now revealed: <code>{seed}…</code> <a href="{url}" target="_blank" rel="noopener">Verify it</a> ·',
  fairAll: ' <a href="verify.html" target="_blank" rel="noopener">Check every round</a>',

  // footer note
  noteOffline: 'Play money only; your balance is saved in this browser. A new round starts after every {wait}-second countdown; the alarm point is random, with a {edge}% house edge at every cash-out point.',
  noteOnline: 'Play money only. Each round is run by the server, and its alarm point comes from a provably fair hash chain: the hash of every round is published before betting opens and the seed is revealed after it rings.',
  noteBots: ' The other players are simulated bots for this prototype.',
  noteBotsOnline: ' Other players are simulated bots unless their name starts with “player-”.',
  operatorLink: 'Operator settings (demo)',

  // rules screen
  rulesTitle: 'How to play Tinkr',
  close: 'Close',
  rHowTitle: 'How a round works',
  rHow: 'Place a bet during the {wait}-second countdown. When the round starts, the multiplier climbs from ×1.00 and the clock’s hand follows it. Cash out at any moment before the alarm rings to win your bet times the multiplier at that moment. If the alarm rings first, the bet is lost.',
  rTwoTitle: 'Two bets at once',
  rTwo: 'Turn on <b>Second bet</b> to place two independent bets in the same round, each with its own amount and auto cashout. For example, cash one out early to cover your stake and let the other ride. Tapping the clock, or pressing Space, cashes out every open bet at once.',
  rAutoTitle: 'Auto cashout and autobet',
  rAuto: 'With an auto cashout set, a bet is cashed out by itself as soon as the multiplier reaches it. In the <b>Auto</b> tab, autobet repeats your bets every round until you stop it or the number of bets runs out.',
  rLimitsTitle: 'Limits',
  rLimits: 'Minimum bet {min}. Maximum bet {max}. Maximum win per bet {maxWin}: a bet that reaches it is cashed out automatically. The top of the dial is {m}: bets still in when the clock gets there are paid at {m}.',
  rPayTitle: 'Return to player',
  rPay: 'The theoretical return to player (RTP) is <b>{rtp}%</b>, whenever you cash out. The chance that the alarm rings at or above a multiplier x is {rtp}% ÷ x, so in {edge}% of rounds it rings straight away at ×1.00. Each round is independent: past results do not change the next one.',
  rFairTitle: 'Fairness',
  rFairOnline: 'Every alarm point is fixed before betting opens and can be checked once the round ends. <a href="verify.html" target="_blank" rel="noopener">Verify rounds</a>.',
  rFairOffline: 'In this offline demo the alarm points come from your browser’s random number generator. On the game server every round is provably fair and can be verified.',
  rConnTitle: 'If the connection drops',
  rConn: 'Your bet stays in the round. An auto cashout still applies; otherwise the bet is settled when the alarm rings. If the game server restarts, open bets are refunded. A malfunction voids all pays and plays.',
  rPlayMoney: 'Tinkr is a prototype played with play money only.',

  // operator settings
  opTitle: 'Operator settings',
  opIntro: 'What a casino would set for its market. Changes apply from the next round.',
  opIntroOnline: ' On the game server, they can only be changed from the computer running it.',
  opRtp: 'Return to player',
  opMinBet: 'Minimum bet',
  opMaxBet: 'Maximum bet',
  opMaxWin: 'Maximum win per bet',
  opBots: 'Simulated players',
  opBotsHint: 'Turn off for a real-money build: only real players are shown.',
  opDual: 'Allow a second bet',
  opFixed: 'Fixed by the game: top multiplier {m}, countdown {wait} seconds.',
  opSave: 'Save settings',
  opReset: 'Restore defaults',
  opBad: 'Check the numbers: the maximum bet must be at least the minimum, and the maximum win at least the maximum bet.',

  // server errors, by code
  err_closed: 'Bets are closed until the next countdown.',
  err_already: 'You already have this bet in the round.',
  err_min: 'The minimum bet is {amt}.',
  err_max: 'The maximum bet is {amt}.',
  err_balance: 'Not enough balance.',
  err_nobet: 'No bet to cancel.',
  err_nothing: 'Nothing to cash out.',
  err_late: 'Too late: the alarm already rang.',
  err_finish: 'Finish this round first.',
  err_dual: 'A second bet is not allowed here.',
  err_local: 'Operator settings can only be changed on the computer running the server.',
  err_cfg: 'Those settings are not valid.',

  // verify page
  vTitle: 'Verify a Tinkr round',
  vIntro: 'Every alarm point comes from a secret seed. The server publishes the seed’s hash before betting opens and reveals the seed after the alarm rings. Paste a revealed seed to check it here; the maths runs in your browser.',
  vSeed: 'Server seed (revealed after the round)',
  vHash: 'Hash shown before the round (optional)',
  vSalt: 'Public salt',
  vRtp: 'Return to player for that round (%)',
  vHex: '64 hex characters',
  vButton: 'Verify',
  vMatch: '✓ matches the published hash',
  vNoMatch: '✗ does not match the published hash',
  vAlarm: 'Alarm point',
  vJackpot: '(jackpot; raw {m})',
  vHowTitle: 'How the alarm point is calculated',
  vStep1: 'Hash check: <code>SHA-256(seed)</code> must equal the hash published before the round.',
  vStep2: '<code>h = HMAC-SHA256(key = seed, message = salt)</code>, written as hex.',
  vStep3: '<code>r = first 13 hex digits of h ÷ 2<sup>52</sup></code>, a number from 0 to 1.',
  vStep4: 'With the return to player as a fraction (for example <code>RTP = 0.95</code>): if <code>r &lt; 1 − RTP</code> the alarm rings at ×1.00; otherwise at <code>floor(RTP ÷ (1 − r) × 100) ÷ 100</code>. Anything at {m} or above ends the round as a jackpot at {m}.',
  vChain: 'The seeds form one hash chain fixed in advance: each round’s seed hashes to the previous round’s seed, and the very first one hashes to the published terminating hash. So the server could not have swapped in a different seed after seeing the bets.',
  vRecent: 'Recent rounds',
  vMeta: 'Salt <code>{salt}</code> · terminating hash <code>{terminal}</code> · next round #{id} is locked to <code>{hash}</code>',
  vColRound: 'Round',
  vColAlarm: 'Alarm',
  vColRtp: 'RTP',
  vColSeed: 'Seed',
  vColHash: 'Hash matches',
  vColLink: 'Chain link',
  vColMatch: 'Alarm matches',
  vNa: 'n/a'
}
};
