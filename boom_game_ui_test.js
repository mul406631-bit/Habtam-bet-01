// Drives boom_game/game.js (the real file) in a stubbed DOM with a scripted BoomAdapter: checks that every button goes through the
// adapter (server) and that the screen follows server events. No browser here, so this checks logic, not pixels.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const code = fs.readFileSync(__dirname + '/boom_game/game.js', 'utf8');
const noop = () => {};
const deep = () => new Proxy(function () {}, { get: (t, k) => k === 'addColorStop' ? noop : k === Symbol.toPrimitive ? () => 0 : deep(), apply: () => deep(), set: () => true });
const els = {};
const mkEl = sel => ({ sel, textContent: '', innerHTML: '', value: '', className: '', hidden: false, dataset: {}, style: {}, onclick: null, onchange: null, onfocus: null,
  classList: { _s: new Set(), add(c) { this._s.add(c) }, remove(c) { this._s.delete(c) }, toggle(c, on) { (on === undefined ? !this._s.has(c) : on) ? this._s.add(c) : this._s.delete(c) }, contains(c) { return this._s.has(c) } },
  getContext: () => deep(), getBoundingClientRect: () => ({ width: 360, height: 220 }), querySelector: () => mkEl('x') });
const q = sel => els[sel] || (els[sel] = mkEl(sel));
const raf = []; let tNow = 1000;
const calls = [], ev = {};
let nextPlace = { status: 'placed', balance: 990 }, failPlace = null;
const adapter = {
  on: (e, f) => (ev[e] = ev[e] || []).push(f),
  getState: () => Promise.resolve({ balance: 1000, history: [], phase: 'waiting', roundId: 5, endsAt: Date.now() + 9000, total: 15000, online: 3 }),
  placeBet: async (a, auto) => { calls.push(['place', a, auto]); if (failPlace) throw new Error(failPlace); return nextPlace; },
  cancelBet: async () => { calls.push(['cancel']); return { balance: 1000 }; },
  cashOut: async () => { calls.push(['cashout']); }, openWallet: () => calls.push(['wallet'])
};
const emit = (e, d) => (ev[e] || []).forEach(f => f(d));
const host = { __bmHost: { exit: p => calls.push(['exit', p]) }, Telegram: null };
const sb = { document: { querySelector: q, querySelectorAll: () => [], addEventListener: noop, createElement: () => mkEl('c') && Object.assign(mkEl('c'), { getContext: () => deep(), width: 0, height: 0 }), documentElement: {}, activeElement: null },
  matchMedia: () => ({ matches: false }), devicePixelRatio: 1, addEventListener: noop, ResizeObserver: class { observe() {} }, performance: { now: () => tNow },
  requestAnimationFrame: f => raf.push(f), navigator: {}, Date, Math, console, setTimeout, clearTimeout, AudioContext: undefined, Promise, JSON,
  Telegram: undefined };
sb.window = sb; sb.parent = host; sb.BoomAdapter = adapter; sb.BOOM_CONFIG = { currency: 'ETB', minBet: 1, maxBet: 10000, defaultBet: 10, defaultAuto: 2, autoOptions: [1.5, 2, 3] };
vm.runInNewContext(code, sb);
const pump = n => { for (let i = 0; i < n; i++) { tNow += 16; const f = raf.splice(0); f.forEach(fn => fn(tNow)); } };
const tick = () => new Promise(r => setTimeout(r, 5));
const main = () => q('#main'), bt = () => q('#bt').textContent, bal = () => q('#bal').textContent;
(async () => {
  pump(2); assert.strictEqual(bt(), 'Connecting…', 'before the server answers nothing can be bet'); await tick(); pump(2);
  assert.strictEqual(bt(), 'Place Bet'); assert.strictEqual(bal(), '1,000.00', 'balance comes from the server');
  // place a bet: goes through the adapter, no local balance change
  main().onclick(); await tick(); pump(2);
  assert.deepStrictEqual(calls.shift(), ['place', 10, null]); assert.strictEqual(bt(), 'Cancel Bet'); assert.strictEqual(bal(), '990.00');
  // cancel
  main().onclick(); await tick(); pump(1); assert.deepStrictEqual(calls.shift(), ['cancel']); assert.strictEqual(bt(), 'Place Bet'); assert.strictEqual(bal(), '1,000.00');
  // auto cash-out target is sent with the bet only when the switch is on
  q('#acs').onclick(); main().onclick(); await tick(); assert.deepStrictEqual(calls.shift(), ['place', 10, 2]);
  // flight
  emit('bet', { amount: 10, auto: 2, balance: 990 }); emit('phase', { phase: 'flying', roundId: 5, startedAt: Date.now() - 3000, k: Math.log(100) / 35 }); pump(3);
  assert.strictEqual(bt(), 'Cash Out'); assert.ok(/^\d+\.\d\dx$/.test(q('#mult').textContent), q('#mult').textContent);
  main().onclick(); await tick(); assert.deepStrictEqual(calls.shift(), ['cashout'], 'cash-out is a server call');
  emit('cashed', { amount: 10, multiplier: 1.5, win: 15, balance: 1005, auto: false }); pump(2);
  assert.strictEqual(bt(), 'Cashed Out'); assert.strictEqual(bal(), '1,005.00'); assert.ok(q('#toast').textContent.startsWith('+5.00'));
  // crash
  emit('phase', { phase: 'crashed', roundId: 5, multiplier: 2.31 }); pump(3);
  assert.strictEqual(q('#sub').textContent, 'CRASHED!'); assert.strictEqual(q('#mult').textContent, '2.31x'); assert.strictEqual(bt(), 'Bet Next Round');
  // a bet during the crash / gap is only queued; it can be withdrawn
  nextPlace = { status: 'queued', balance: 1005 }; main().onclick(); await tick(); pump(1);
  assert.deepStrictEqual(calls.shift(), ['place', 10, 2]); assert.strictEqual(bt(), 'Cancel Next Bet');
  main().onclick(); await tick(); pump(1); assert.deepStrictEqual(calls.shift(), ['cancel']); assert.strictEqual(bt(), 'Bet Next Round');
  // next round opens: a finished round's bet does not carry over
  emit('phase', { phase: 'waiting', roundId: 6, endsAt: Date.now() + 15000, total: 15000 }); pump(2);
  assert.strictEqual(bt(), 'Place Bet'); assert.ok(/^Next round in \d+s$/.test(q('#mult').textContent));
  // server refusal (not enough money): toast, no phantom bet
  failPlace = 'insufficient balance'; main().onclick(); await tick(); pump(1);
  assert.strictEqual(q('#toast').textContent, 'Not enough balance'); assert.strictEqual(bt(), 'Place Bet'); calls.length = 0;
  // lost bet shows in My Bets, real winners in All Bets
  emit('recent', { name: '***42', mult: 3.2 }); emit('online', { count: 7 }); emit('lost', { amount: 10, multiplier: 1.2 }); pump(2);
  assert.ok(q('#list').innerHTML.includes('***42') && q('#list').innerHTML.includes('3.20x')); assert.ok(q('#onl').textContent.includes('7'));
  q('#add').onclick(); assert.deepStrictEqual(calls.shift(), ['wallet']); q('#rank').onclick(); assert.deepStrictEqual(calls.shift(), ['exit', 'leaderboard']);
  console.log('BOOM_UI_TEST=PASS');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
