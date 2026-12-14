// Runs boom_game/adapter.js against a simulated server (parent.apiFetch): every call must go to /live/boomcrash/*, bets are only sent while betting is open,
// a closed round queues the bet for the next one, and an auto cash-out is shown only after the SERVER multiplier reached the target.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const code = fs.readFileSync(__dirname + '/boom_game/adapter.js', 'utf8');
const paths = []; let st, balance = 100, mineBet = null;
const base = () => ({ ok: true, game: 'boomcrash', draw_no: 7, phase: 'BETTING', seconds_left: 10, server_time: Date.now() / 1000, flight_start: Date.now() / 1000 + 10, k: 0.13, bet_sec: 15, round_sec: 60,
  multiplier: null, crash: null, last: [1.2, 3.4], players: 2, my: mineBet ? { A: mineBet } : {}, top: [], min_stake: 1, max_stake: 10000, enabled: true });
st = base();
const parent = { apiFetch: async (p, o) => { paths.push((o && o.method || 'GET') + ' ' + p);
    if (p === '/profile') return { balance };
    if (p.endsWith('/crash-state')) return st;
    if (p.endsWith('/crash-bet')) { if (st.phase !== 'BETTING') { const e = new Error('closed'); throw e; } balance -= o.json.stake; mineBet = { round_no: st.draw_no, stake: o.json.stake, auto: o.json.auto || null, status: 'PENDING' }; st.my = { A: mineBet }; return { ok: true }; }
    if (p.endsWith('/crash-cancel')) { balance += mineBet.stake; mineBet = null; st.my = {}; return { ok: true }; }
    if (p.endsWith('/cashout')) { balance += 15; return { ok: true, multiplier: 1.5, payout: 15 }; }
    throw new Error('unexpected ' + p); }, refreshBalance() {}, __bmHost: {} };
const sb = { window: null, document: { hidden: false }, addEventListener() {}, frameElement: null, console, setInterval, clearInterval, Date, Math, Promise, Number, Error, String, JSON };
sb.window = sb; sb.parent = parent; sb.BOOM_CONFIG = { bets: [1, 10, 100], minBet: 1, maxBet: 10000, defaultBet: 10 };
vm.runInNewContext(code, sb);
const A = sb.BoomAdapter, got = {}; ['phase', 'bet', 'cashed', 'lost', 'balance', 'online'].forEach(e => A.on(e, d => (got[e] = got[e] || []).push(d)));
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s0 = await A.getState(); assert.strictEqual(s0.balance, 100); assert.strictEqual(s0.phase, 'waiting'); assert.strictEqual(s0.online, 2);
  let r = await A.placeBet(10, 2); assert.strictEqual(r.status, 'placed'); assert.strictEqual(r.balance, 90);
  assert.ok(paths.includes('POST /live/boomcrash/crash-bet'), paths.join('|'));
  await wait(450); r = await A.cancelBet(); assert.strictEqual(r.balance, 100); assert.ok(paths.includes('POST /live/boomcrash/crash-cancel'));
  await assert.rejects(A.placeBet(500, null), /insufficient/);                                       // never sends a bet the wallet cannot cover
  st = Object.assign(base(), { phase: 'FLYING', seconds_left: 20, multiplier: 1.2, elapsed: 20 });  // betting closed: queued, nothing sent
  await wait(450); const before = paths.filter(p => p.includes('crash-bet')).length;
  r = await A.placeBet(10, null); assert.strictEqual(r.status, 'queued'); assert.strictEqual(paths.filter(p => p.includes('crash-bet')).length, before, 'no stake taken while closed');
  st = Object.assign(base(), { draw_no: 8, phase: 'BETTING', seconds_left: 12 }); await wait(900);       // next round opens: the queued bet goes out
  assert.strictEqual(paths.filter(p => p.includes('crash-bet')).length, before + 1, 'queued bet sent when betting opened'); assert.ok(got.bet && got.bet.length >= 1);
  st = Object.assign(base(), { draw_no: 8, phase: 'FLYING', seconds_left: 20, multiplier: 1.6 }); mineBet = { round_no: 8, stake: 10, auto: 1.5, status: 'PENDING' }; st.my = { A: mineBet };
  await wait(500); assert.ok(got.cashed && got.cashed[0].auto === true && got.cashed[0].multiplier === 1.5, 'auto win shown once the server multiplier passed the target');
  r = await A.cashOut(); assert.strictEqual(r.multiplier, 1.5); assert.ok(paths.includes('POST /live/boomcrash/cashout'));
  assert.ok(paths.every(p => !/\/live\/(crash|jet|aviator)\//.test(p)), 'only boomcrash endpoints');
  console.log('BOOM_ADAPTER_TEST=PASS'); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
