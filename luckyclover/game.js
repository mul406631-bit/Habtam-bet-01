/* Tolo Birr - Lucky Clover (slot_04): the Lucky Clover design, REAL betting.
   This file decides NOTHING: every spin, the three reel stops, the winning line, the payout and the balance come from the server round
   through window.parent.__lcHost (kdm_luckyclover.js -> /games/slot_04/round/start + /action, engine clover_math.py: 3 reels, 1 payline).
   No local balance, no local paytable, no random result, no fake jackpot, no fake winners. Randomness below is blur filler on the spinning reels only. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const H = (() => { try { return window.parent && window.parent !== window && window.parent.__lcHost; } catch (e) { return null; } })();
if (!H) { document.body.innerHTML = '<p style="color:#fff;padding:24px;font:700 18px Arial">Open Lucky Clover from the Tolo Birr lobby.</p>'; throw new Error('Lucky Clover: no host'); }
const BOOT = H.boot, BETS = BOOT.bets.slice(), TBL = Array.isArray(BOOT.table) ? BOOT.table : null;
const TG = (() => { try { return window.parent.Telegram.WebApp; } catch (e) { return null; } })();
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const rnd = Math.random, md = (a, n) => ((a % n) + n) % n, sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Br';
const tile = n => n >= 100000 ? Math.round(n).toLocaleString('en-US') + ' Br' : fmt(n);
const hap = t => { try { TG && TG.HapticFeedback && TG.HapticFeedback.impactOccurred(t); } catch (e) {} };
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* server symbols -> art (same names): clover, horseshoe, coin, gift, trophy (top). Paytable = the SERVER table (disclosed house edge already applied). */
const NAMES = ['clover', 'horseshoe', 'coin', 'gift', 'trophy'];
const FILLW = [30, 22, 20, 16, 12];                                          /* blur filler weights (visual only) */
const fill = () => { let t = rnd() * FILLW.reduce((a, b) => a + b, 0), i = 0; while ((t -= FILLW[i]) > 0 && i < FILLW.length - 1) i++; return i; };
const three = n => { const r = TBL && TBL.find(x => x.kind === 'three' && x.symbol === n); return r ? Number(r.multiplier) : 0; };
const two = () => { const r = TBL && TBL.find(x => x.kind === 'two_clovers'); return r ? Number(r.multiplier) : 0; };
const capPay = v => (BOOT.maxPayout > 0 ? Math.min(v, BOOT.maxPayout) : v);

const S = { bal: 0, loaded: false, bet: BOOT.defaultBet, snd: store.get('lb_lc_snd') !== '0', turbo: store.get('lb_lc_turbo') === '1', rc: store.get('lb_lc_rc') !== '0',
  busy: false, ready: false, slam: false, antic: false, autoLeft: 0, wag: 0, net: 0, t0: Date.now(), lastRC: Date.now(), hist: [], spinT0: 0, onAllStopped: null,
  sess: 0, target: Math.max(1, BOOT.defaultBet) * 100, lw: [] };
let hl = {}, lucky = 0, G = [[0], [1], [2]];                                 /* G = the grid the reels are heading to / showing (neutral picture at start) */

/* ---------- sound ---------- */
let ac;
const A = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; };
function snd(f, d = .1, t = 'sine', v = .07, f2) {
  if (!S.snd) return; const a = A(); if (!a) return;
  try { const o = a.createOscillator(), g = a.createGain(), n = a.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(a.destination); o.start(); o.stop(n + d); } catch (e) {}
}
const jingle = () => [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => snd(f, .28, 'triangle', .1), i * 100));

/* ---------- small ui helpers ---------- */
let tt0;
function toast(t, cls) { const e = $('#toast'); e.textContent = t; e.className = cls || ''; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); clearTimeout(tt0); tt0 = setTimeout(() => e.classList.remove('show'), 1800); }
const M = $('#modal');
function modal(h) { M.innerHTML = '<div class="box">' + h + '<button class="x">OK</button></div>'; M.classList.add('show'); }
function closeModal() { M.classList.remove('show'); }
M.onclick = e => { if (e.target === M || e.target.classList.contains('x')) closeModal(); };
const mc = document.createElement('canvas').getContext('2d');
function put(el, txt, base, maxw) {                                          /* text that shrinks to fit its plate */
  base = base || Number(el.dataset.fs) || 36; mc.font = '800 ' + base + 'px ' + (getComputedStyle(el).fontFamily || 'Arial'); const w = mc.measureText(txt).width, max = maxw || (el.clientWidth - 6);
  el.style.fontSize = (w > max ? Math.max(12, Math.floor(base * max / w)) : base) + 'px'; el.textContent = txt;
}
function twn(el, a, b, ms = 700) { const t0 = performance.now(); (function s(t) { const k = Math.min(1, (t - t0) / ms); put(el, fmt(a + (b - a) * k)); if (k < 1) requestAnimationFrame(s); })(t0); }
let shown = 0;
function setBal(v) { S.bal = v; twn($('#bal'), shown, v, 600); twn($('#blv'), shown, v, 600); shown = v; }
function fitStage() {
  const vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / 1672, vw / 941) : Math.min(vw / 1672, vh / 941);
  $('#stage').style.transform = 'rotate(' + (por ? 90 : 0) + 'deg) scale(' + k + ')';
  Q = Math.min(2, k * (devicePixelRatio || 1)); cv.width = 1672 * Q; cv.height = 941 * Q; ctx.setTransform(Q, 0, 0, Q, 0, 0);
}

/* ---------- canvas / reels (the design) ---------- */
const cv = $('#c'), ctx = cv.getContext('2d'); let Q = 1;
const COLS = [[497, 733], [747, 983], [997, 1233]], RY = 392, RH = 256, ROWS = 1, CH = RH / ROWS, L = 24;
const ASSETS = { plate: 'assets/plate.jpg', mascot: 'assets/mascot.png', gold: 'assets/title_gold.png', coinA: 'assets/coinA.png', coinB: 'assets/coinB.png', coin: 'assets/coin.png' };
NAMES.forEach(n => { ASSETS[n] = 'assets/' + n + '.png'; });
$('#bgblur').style.backgroundImage = 'url(assets/plate.jpg)';
const IM = {}, reels = COLS.map(() => ({ S: Array.from({ length: L }, fill), pos: 0, v: 0, st: 'idle', t0: 0, stopAt: Infinity }));
const TC = document.createElement('canvas'); TC.width = 815; TC.height = 300; const tc = TC.getContext('2d');
const HS = [[700, 80], [1000, 100], [870, 200], [560, 150], [1180, 200], [190, 235], [150, 205], [1340, 775], [1560, 775], [300, 775], [120, 780], [1250, 520], [1470, 300], [640, 330]];
const P = [], STR = Array.from({ length: 40 }, (_, i) => { const q = HS[i % HS.length]; return { x: q[0] + (rnd() - .5) * 40, y: q[1] + (rnd() - .5) * 40, p: rnd() * 6, s: 5 + rnd() * 9 }; });
const SZ = { clover: [230, 220], horseshoe: [170, 200], coin: [190, 150], gift: [170, 170], trophy: [160, 190] };
function drawSym(s, cx, cy, sc, al) {
  const im = IM[NAMES[s]]; if (!im) return; const u = (cy - (RY + RH / 2)) / (RH / 2), cu = Math.max(.35, 1 - .22 * u * u), z = SZ[NAMES[s]],
    k = Math.min(z[0] / im.width, z[1] / im.height) * sc * cu, w = im.width * k, h = im.height * k * Math.max(.55, 1 - .18 * Math.abs(u));
  ctx.globalAlpha = al * (1 - .25 * Math.min(1, u * u)); ctx.shadowColor = 'rgba(70,40,10,.4)'; ctx.shadowBlur = 10 * Q; ctx.shadowOffsetY = 6 * Q;
  ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); ctx.shadowColor = 'transparent'; ctx.globalAlpha = 1;
}
function drawReels(t) {
  reels.forEach((rl, i) => {
    const [x0, x1] = COLS[i], cx = (x0 + x1) / 2, fl = Math.floor(rl.pos), fr = rl.pos - fl; ctx.save(); ctx.beginPath(); ctx.rect(x0, RY, x1 - x0, RH); ctx.clip();
    for (let r = -1; r <= ROWS; r++) {
      const s = rl.S[md(fl - r, L)], cy = RY + (r + fr) * CH + CH / 2, win = rl.st === 'idle' && hl[i + ',' + r];
      if (win) { const p = .5 + .5 * Math.sin(t * 9); ctx.fillStyle = 'rgba(255,210,60,' + (.18 + .22 * p) + ')'; ctx.beginPath(); ctx.roundRect(x0 + 4, cy - CH / 2 + 3, x1 - x0 - 8, CH - 6, 16); ctx.fill(); ctx.strokeStyle = 'rgba(255,240,140,' + (.6 + .4 * p) + ')'; ctx.lineWidth = 5; ctx.stroke(); }
      if (rl.v > 10) { const o = rl.v * 1.4; drawSym(s, cx, cy - o, 1, .35); drawSym(s, cx, cy + o, 1, .35); drawSym(s, cx, cy, 1, .8); } else drawSym(s, cx, cy, win ? 1.08 + .06 * Math.sin(t * 9) : 1, 1);
    }
    const gs = ctx.createLinearGradient(0, RY, 0, RY + RH); gs.addColorStop(0, 'rgba(70,40,10,.4)'); gs.addColorStop(.22, 'rgba(70,40,10,0)'); gs.addColorStop(.78, 'rgba(70,40,10,0)'); gs.addColorStop(1, 'rgba(70,40,10,.4)'); ctx.fillStyle = gs; ctx.fillRect(x0, RY, x1 - x0, RH);
    const gh = ctx.createLinearGradient(x0, 0, x1, 0); gh.addColorStop(0, 'rgba(70,40,10,.28)'); gh.addColorStop(.15, 'rgba(70,40,10,0)'); gh.addColorStop(.85, 'rgba(70,40,10,0)'); gh.addColorStop(1, 'rgba(70,40,10,.28)'); ctx.fillStyle = gh; ctx.fillRect(x0, RY, x1 - x0, RH);
    ctx.restore();
  });
  if (S.antic && S.busy && reels[2].st !== 'idle') { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (.5 + .5 * Math.sin(t * 16)) + ')'; ctx.lineWidth = 6; ctx.strokeRect(COLS[2][0] + 2, RY + 2, COLS[2][1] - COLS[2][0] - 4, RH - 4); ctx.restore(); }
}
const ease = k => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
function beginStop(rl, i, now) {
  const Tt = Math.ceil(rl.pos) + 14; for (let r = 0; r < ROWS; r++) rl.S[md(Tt - r, L)] = G[i][r];   /* plants the SERVER grid on the strip */
  rl.p0 = rl.pos; rl.T = Tt; rl.ts = now; rl.dur = S.slam ? 450 : S.turbo ? 600 : 1000; rl.st = 'stop';
}
function updReels(now, dt) {
  reels.forEach((rl, i) => {
    if (rl.st === 'wait' && (now >= rl.t0 || S.slam)) { rl.st = 'spin'; rl.v = 0; }
    if (rl.st === 'spin') { rl.v = Math.min(26, rl.v + dt * 90); rl.pos += rl.v * dt; if (S.ready && (now >= rl.stopAt || S.slam)) beginStop(rl, i, now); }
    else if (rl.st === 'stop') {
      const k = Math.min(1, (now - rl.ts) / rl.dur); rl.pos = rl.p0 + (rl.T - rl.p0) * ease(k); rl.v = (1 - k) * 18;
      if (k >= 1) { rl.pos = rl.T; rl.v = 0; rl.st = 'idle'; snd(140, .12, 'sine', .12, 60); hap('light'); vib(8);
        if (reels.every(x => x.st === 'idle')) { const f = S.onAllStopped; S.onAllStopped = null; if (f) f(); } }
    }
  });
}
function startReels() { const now = performance.now(); S.spinT0 = now; S.ready = false; S.slam = false; reels.forEach((rl, i) => { rl.st = 'wait'; rl.t0 = now + i * (S.turbo ? 40 : 110); rl.stopAt = Infinity; }); }
function scheduleStops(fast) {                                               /* the server grid G is known: stop the reels one by one */
  const now = performance.now(), quick = fast || S.turbo, first = Math.max(now, S.spinT0 + (quick ? 500 : 1000)), gap = quick ? 130 : 380;
  S.antic = !fast && !S.turbo && G[0][0] === G[1][0];                        /* two alike so far: the last reel takes a little longer (presentation only) */
  reels.forEach((rl, i) => { rl.stopAt = first + i * gap + (i === 2 && S.antic ? 900 : 0); }); S.ready = true;
}
function runReels(grid) { return new Promise(res => { G = grid; S.onAllStopped = res; scheduleStops(false); }); }
function settleReels() { return new Promise(res => { if (reels.every(r => r.st === 'idle')) return res(); S.onAllStopped = res; S.slam = true; scheduleStops(true); }); }
function toGrid(g) {                                                         /* host grid: 3 reels x [one art name] -> numeric ids */
  if (!Array.isArray(g) || g.length !== 3) throw new Error('bad server grid');
  return g.map(col => { if (!Array.isArray(col) || col.length !== ROWS) throw new Error('bad server grid'); const i = NAMES.indexOf(col[0]); if (i < 0) throw new Error('bad server symbol'); return [i]; });
}

/* ---------- one real round: everything below is drawn from the server result ---------- */
function clearWin() { hl = {}; }
async function celebrate(items, amount, bet) {
  const its = items || []; hl = {}; its.forEach(w => (w.cells || []).forEach(([c, r]) => { hl[c + ',' + r] = 1; }));
  const ratio = amount / bet, big = ratio >= 100 ? 'SUPER WIN' : ratio >= 25 ? 'MEGA WIN' : ratio >= 10 ? 'BIG WIN' : 'WIN';
  const p = $('#winpop'); $('#winpop small').textContent = big; p.classList.remove('show'); void p.offsetWidth; $('#wv').textContent = fmt(amount); p.style.animationDuration = (ratio >= 10 ? 3.2 : 2.2) + 's'; p.classList.add('show');
  burst(865, 520, 'sp', 40); burst(865, 520, 'coin', 30); rain(ratio >= 10 ? 50 : 20); if (ratio >= 25) rain(40); jingle(); hap('heavy'); vib([20, 20, 40]); lucky = 1.6;
  await sleep(ratio >= 10 ? 3300 : S.turbo ? 900 : 2300); hl = {};
}
async function spin() {
  A();
  if (S.busy) { if (S.ready) S.slam = true; return false; }
  if (!S.loaded) { try { const b = await H.balance(); setBal(Number(b.balance) || 0); S.loaded = true; } catch (e) {} }
  if (S.bal < S.bet - 1e-9) { stopAuto(); toast('Not enough balance', 'lose'); vib([40, 40]); ui(); return false; }
  S.busy = true; clearWin(); S.antic = false; $('#winpop').classList.remove('show');
  const bet = S.bet, before = S.bal; let ok = true, payout = 0, accepted = false;
  setBal(before - bet); S.wag += bet; S.net -= bet;
  startReels(); snd(300, .35, 'sawtooth', .05, 900); hap('medium'); lucky = .5; ui();
  try {
    const res = await H.spin(bet);                                           /* the server round: RNG, payout, balance */
    const grid = toGrid(res && res.grid); accepted = true;
    payout = Math.max(0, Number(res.win) || 0);
    await runReels(grid); await sleep(250);
    if (payout > 0) {
      setBal(before - bet + payout); await celebrate(res.wins, payout, bet);
      const sym = NAMES.indexOf(res.wins && res.wins[0] && res.wins[0].symbol); if (sym >= 0) { S.lw.unshift(sym); S.lw.length = Math.min(S.lw.length, 3); }
      S.sess += payout; if (S.sess >= S.target) { toast('🎯 Target reached! Next target: ' + fmt(S.target * 2), 'win'); S.target *= 2; S.sess = 0; jingle(); }
    }
    S.net += payout;
    const nb = Number(res.balance); setBal(isFinite(nb) ? nb : before - bet + payout);
    S.hist.unshift({ bet, win: payout }); S.hist.length = Math.min(S.hist.length, 30);
  } catch (e) {
    ok = false; stopAuto(); await settleReels(); clearWin();
    if (!accepted) { S.wag -= bet; S.net += bet; }
    const m = String((e && e.message) || e); toast(/insufficient/i.test(m) ? 'Not enough balance' : m.slice(0, 80), 'lose'); vib([40, 40]);
    try { const b = await H.balance(); setBal(Number(b.balance) || 0); } catch (_) { setBal(before); }
  }
  S.busy = false; ui();
  if (ok && S.autoLeft > 0) {
    S.autoLeft--;
    if (payout / bet >= 20 || S.bal < S.bet - 1e-9 || S.autoLeft === 0 || document.hidden) { S.autoLeft = 0; ui(); }
    else { await sleep(payout > 0 ? (S.turbo ? 900 : 1500) : (S.turbo ? 250 : 600)); if (S.autoLeft > 0 && !S.busy && !document.hidden) spin(); else { S.autoLeft = 0; ui(); } }
  }
  return ok;
}

/* ---------- ui ---------- */
const bi = () => { let b = 0; BETS.forEach((x, i) => { if (Math.abs(x - S.bet) < Math.abs(BETS[b] - S.bet)) b = i; }); return b; };
function paintTiles() {                                                      /* the two prize plates show the SERVER paytable at the current bet (no fake jackpot) */
  put($('#jpv'), tile(capPay(S.bet * three('trophy'))), 33); put($('#pzv'), tile(capPay(S.bet * three('gift'))), 44); put($('#tgv'), tile(S.target), 40);
}
const locked = () => S.busy || S.autoLeft > 0;
function ui() {
  put($('#bv'), fmt(S.bet), 46); paintTiles();
  ['minus', 'plus', 'max'].forEach(q => $('#' + q).classList.toggle('off', locked()));
}
function stopAuto() { S.autoLeft = 0; if (typeof ui === 'function') ui(); }
function setBet(v) { S.bet = v; snd(400 + v * 3, .06, 'square', .04); hap('light'); ui(); }
$('#spin').onclick = () => { A(); if (S.autoLeft > 0) { stopAuto(); toast('Auto Play stopped'); return; } if (S.busy) { if (S.ready) S.slam = true; return; } spin(); };
$('#minus').onclick = () => { A(); if (locked()) return; setBet(BETS[Math.max(0, bi() - 1)]); };
$('#plus').onclick = () => { A(); if (locked()) return; setBet(BETS[Math.min(BETS.length - 1, bi() + 1)]); };
$('#max').onclick = () => { A(); if (locked()) return; let m = BETS[0]; BETS.forEach(x => { if (x <= S.bal + 1e-9) m = x; }); setBet(m); };
$('#auto').onclick = () => {
  A(); if (S.autoLeft > 0) { stopAuto(); toast('Auto Play stopped'); return; } if (S.busy) return;
  modal('<h2>Auto Play</h2><p>Spins automatically with the current bet (real money). It stops on a big win, when your balance is low, or on any error. At most 25 spins.</p>' + [5, 10, 25].map(n => '<button class="mdl" data-n="' + n + '">' + n + ' spins</button>').join(''));
  document.querySelectorAll('.mdl[data-n]').forEach(b => b.onclick = () => { S.autoLeft = +b.dataset.n; closeModal(); ui(); spin(); });
};
$('#stage').addEventListener('pointerdown', e => { if (S.busy && S.ready && e.target === cv) S.slam = true; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.code === 'Space' && !M.classList.contains('show')) { e.preventDefault(); $('#spin').click(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAuto(); });
function guard() { if (S.busy) { toast('Wait for the spin to finish', 'lose'); return true; } return false; }
function goWallet() { if (guard()) return; stopAuto(); H.openWallet(); }
function goExit(p) { if (guard()) return; stopAuto(); H.exit(p); }
function info() {
  if (!TBL) { modal('<h2>Paytable</h2><p>Paytable is not available right now.</p>'); return; }
  const row = n => '<tr><td><img src="assets/' + n + '.png" alt="' + n + '"></td><td>3× ' + n + ' → <b>' + fmt(capPay(S.bet * three(n))) + '</b></td></tr>';
  const rtp = Number(BOOT.rtp) > 0 && Number(BOOT.rtp) <= 1 ? '<p>Return to player: <b>' + (Math.round(BOOT.rtp * 1000) / 10) + '%</b>.</p>' : '';
  modal('<h2>Paytable</h2><p>3 reels · 1 line. Wins below are for your current bet of <b>' + fmt(S.bet) + '</b>.</p><table>' + ['trophy', 'gift', 'coin', 'horseshoe', 'clover'].map(row).join('') +
    '<tr><td><img src="assets/clover.png" alt="clover"></td><td>Exactly 2 clovers (anywhere on the line) → <b>' + fmt(capPay(S.bet * two())) + '</b></td></tr></table>' + rtp +
    '<p class="note">Every spin is a real round decided by the server and paid to your real wallet. Tap the reels or the Spin button to stop them quickly; Auto Play runs at most 25 spins.</p>');
}
function settings() {
  const mins = Math.floor((Date.now() - S.t0) / 6e4);
  modal('<h2>Menu</h2><button class="mdl ' + (S.snd ? 'on' : '') + '" id="s1">Sound: ' + (S.snd ? 'On' : 'Off') + '</button><button class="mdl ' + (S.turbo ? 'on' : '') + '" id="s2">Turbo spin: ' + (S.turbo ? 'On' : 'Off') + '</button><button class="mdl ' + (S.rc ? 'on' : '') + '" id="s6">Time check every 15 min: ' + (S.rc ? 'On' : 'Off') + '</button>' +
    '<button class="mdl sec" id="s4">Game info / Paytable</button><button class="mdl sec" id="s5">My history</button><button class="mdl sec" id="s7">Wallet</button><button class="mdl sec" id="s8">Back to lobby</button><p class="note">Playing for ' + mins + ' min · wagered ' + fmt(S.wag) + ' · net ' + (S.net >= 0 ? '+' : '') + fmt(S.net) + '</p>');
  $('#s1').onclick = () => { S.snd = !S.snd; store.set('lb_lc_snd', S.snd ? '1' : '0'); settings(); };
  $('#s2').onclick = () => { S.turbo = !S.turbo; store.set('lb_lc_turbo', S.turbo ? '1' : '0'); settings(); };
  $('#s6').onclick = () => { S.rc = !S.rc; store.set('lb_lc_rc', S.rc ? '1' : '0'); settings(); };
  $('#s4').onclick = info;
  $('#s5').onclick = () => modal('<h2>My history</h2>' + (S.hist.length ? '<table><tr><th>Bet</th><th>Win</th></tr>' + S.hist.map(h => '<tr><td>' + fmt(h.bet) + '</td><td class="' + (h.win ? 'win' : 'lose') + '">' + (h.win ? '+' + fmt(h.win) : '-') + '</td></tr>').join('') + '</table>' : '<p>No spins yet.</p>'));
  $('#s7').onclick = () => { closeModal(); goWallet(); }; $('#s8').onclick = () => { closeModal(); goExit('lobby'); };
}
$('#gear').onclick = () => { A(); settings(); };
$('#topup').onclick = () => { A(); goWallet(); };
$('#prof').onclick = () => { A(); goExit('profile'); };
$('#gift').onclick = () => { A(); modal('<h2>🎁 Win Big!</h2><p>Your session target is <b>' + fmt(S.target) + '</b> in total wins. Wins so far toward it: <b>' + fmt(S.sess) + '</b>. When you reach it the target doubles.</p><p class="note">The target is only a goal tracker for this session - it pays no extra bonus. Wins come from the paytable (Menu → Paytable).</p>'); };
setInterval(() => { if (S.rc && !S.busy && Date.now() - S.lastRC > 9e5) { S.lastRC = Date.now(); S.autoLeft = 0; ui();
  modal('<h2>Time check</h2><p>You have been playing for ' + Math.floor((Date.now() - S.t0) / 6e4) + ' minutes.</p><p>Wagered ' + fmt(S.wag) + ' • Net ' + (S.net >= 0 ? '+' : '') + fmt(S.net) + '</p><p>Take a break whenever you like.</p>'); } }, 10000);

/* ---------- fx + main loop (the design's animations) ---------- */
function burst(x, y, t, n) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, s = 2 + rnd() * (t === 'sp' ? 7 : 10); P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (t === 'sp' ? 0 : 7), t, l: 1, r: t === 'coin' ? 9 + rnd() * 7 : 2 + rnd() * 4, ph: rnd() * 6, c: 'hsl(' + [48, 35, 55, 320][i % 4] + ',100%,62%)' }); } }
const rain = n => { for (let i = 0; i < n; i++) P.push({ x: rnd() * 1672, y: -20 - rnd() * 400, vx: (rnd() - .5) * 2, vy: 3 + rnd() * 4, t: 'coin', l: 1, r: 9 + rnd() * 7, ph: rnd() * 6 }); };
function drawFX(dt) {
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.t === 'sp' ? .05 : .3) * dt * 60; p.ph += .2 * dt * 60; p.l -= (p.t === 'sp' ? .025 : .004) * dt * 60;
    if (p.l <= 0 || p.y > 960) { P.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, p.l * 2);
    if (p.t === 'coin') { ctx.fillStyle = '#ffc61f'; ctx.strokeStyle = '#b36a00'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(p.ph)) + .5, p.r, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    else { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.l, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  } ctx.globalAlpha = 1;
}
function drawName() {                                                        /* the real player name on the plate's name field */
  const nm = String(BOOT.playerName || 'Player').slice(0, 18); ctx.save(); let fs = 31; ctx.font = 'bold ' + fs + 'px Roboto,Arial,Helvetica,sans-serif'; const w = ctx.measureText(nm).width;
  if (w > 158) { fs = Math.max(18, Math.floor(31 * 158 / w)); ctx.font = 'bold ' + fs + 'px Roboto,Arial,Helvetica,sans-serif'; }
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,40,.75)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; ctx.textBaseline = 'alphabetic'; ctx.fillText(nm, 222, 62); ctx.restore();
}
let last = performance.now(), T0 = last;
const COINS = [['coinA', 467, 326, 0], ['coinB', 1336, 296, 2], ['coin', 1242, 728, 4]];
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - T0) / 1000; ctx.clearRect(0, 0, 1672, 941);
  ctx.drawImage(IM.plate, 0, 0, 1672, 941); drawName(); if (lucky > 0) lucky = Math.max(0, lucky - dt); const spinning = reels.some(r => r.st !== 'idle');
  // rainbow shimmer
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 36; k++) { const u = k / 35, x = (1 - u) * (1 - u) * 1262 + 2 * u * (1 - u) * 1450 + u * u * 1650, y = (1 - u) * (1 - u) * 262 + 2 * u * (1 - u) * 40 + u * u * 272, a = Math.max(0, Math.sin((u - t * .12) * Math.PI * 4)) * .16, g = ctx.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(1, '#fff0'); ctx.fillStyle = g; ctx.fillRect(x - 26, y - 26, 52, 52); } ctx.restore();
  // leprechaun: alpha cut-out on his own pixels; breathes, cheers when a real win is paid, lucky clover glints
  if (IM.mascot) { const pop = lucky > 0 ? Math.abs(Math.sin((1.6 - lucky) * 6)) * .03 * Math.min(1, lucky * 1.5) : 0;
    ctx.save(); ctx.translate(270, 440); ctx.rotate(Math.sin(t * 1.3) * .006 + (lucky > 0 ? Math.sin(t * 11) * .012 : 0)); const ms = 1 + Math.sin(t * 1.8) * .005 + pop; ctx.scale(ms, ms * (1 + Math.sin(t * 1.8) * .004)); ctx.drawImage(IM.mascot, 75 - 270, 125 - 440, 395, 320); ctx.restore(); }
  ctx.globalCompositeOperation = 'lighter'; { const g = ctx.createRadialGradient(190, 235, 0, 190, 235, 60); g.addColorStop(0, 'rgba(255,255,200,' + (.25 + .2 * Math.sin(t * 3)) + ')'); g.addColorStop(1, '#ffff8000'); ctx.fillStyle = g; ctx.fillRect(120, 165, 140, 140); } ctx.globalCompositeOperation = 'source-over';
  // flying gold coins
  COINS.forEach(([k, x, y, ph]) => { const im = IM[k]; if (!im) return; const cy = y + Math.sin(t * 1.3 + ph) * 8, sx = Math.cos(t * 2.2 + ph), w = im.width, h = im.height; ctx.save(); ctx.translate(x, cy); ctx.rotate(Math.sin(t * .8 + ph) * .25); ctx.scale(Math.max(.18, Math.abs(sx)), 1); ctx.drawImage(im, -w / 2, -h / 2, w, h);
    if (Math.abs(sx) < .35) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,170,.6)'; ctx.fillRect(-w / 2, -h / 2, w, h); } ctx.restore(); });
  // title shine only on the golden letters and horseshoe
  if (IM.gold) { tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, 815, 300); const bx = ((t * 300) % 1500) - 300, gr = tc.createLinearGradient(bx, 0, bx + 130, 90); gr.addColorStop(0, '#fff0'); gr.addColorStop(.5, '#ffffffcc'); gr.addColorStop(1, '#fff0'); tc.fillStyle = gr; tc.fillRect(0, 0, 815, 300);
    tc.globalCompositeOperation = 'destination-in'; tc.drawImage(IM.gold, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(TC, 465, 10); ctx.globalCompositeOperation = 'source-over'; }
  updReels(now, dt); drawReels(t);
  // last wins: the symbols of your latest real winning spins
  S.lw.forEach((s, i) => { const im = IM[NAMES[s]]; if (!im) return; const k = Math.min(70 / im.width, 70 / im.height), w = im.width * k, h = im.height * k; ctx.drawImage(im, 1385 + i * 93 - w / 2, 698 - h / 2, w, h); });
  // SPIN glow / busy dim, Auto Play glow
  ctx.globalCompositeOperation = 'lighter'; { const g = ctx.createRadialGradient(870, 800, 40, 870, 800, 330); g.addColorStop(0, 'rgba(120,255,90,' + (S.busy ? .04 : .12 + .08 * Math.sin(t * 3)) + ')'); g.addColorStop(1, '#5aff3a00'); ctx.fillStyle = g; ctx.fillRect(480, 680, 780, 240); }
  if (S.autoLeft > 0) { ctx.strokeStyle = 'rgba(255,170,40,' + (.5 + .4 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(26, 676, 274, 88, 26); ctx.stroke(); }
  // glints run around the reel frame
  const per = 2 * (818 + 302), n = Object.keys(hl).length ? 4 : (spinning ? 3 : 1);
  for (let q = 0; q < n; q++) { let d = ((t * (spinning ? 420 : 260) + q * per / n) % per), x, y; if (d < 818) { x = 462 + d; y = 368; } else if (d < 1120) { x = 1280; y = 368 + (d - 818); } else if (d < 1938) { x = 1280 - (d - 1120); y = 670; } else { x = 462; y = 670 - (d - 1938); }
    const g = ctx.createRadialGradient(x, y, 0, x, y, 34); g.addColorStop(0, 'rgba(255,245,190,.9)'); g.addColorStop(1, '#ffd04000'); ctx.fillStyle = g; ctx.fillRect(x - 34, y - 34, 68, 68); }
  ctx.strokeStyle = '#fff'; STR.forEach(s => { const a = Math.max(0, Math.sin(t * 2.2 + s.p)); if (a < .05) return; ctx.globalAlpha = a * .9; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x - s.s, s.y); ctx.lineTo(s.x + s.s, s.y); ctx.moveTo(s.x, s.y - s.s); ctx.lineTo(s.x, s.y + s.s); ctx.stroke(); });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (S.busy) { ctx.fillStyle = 'rgba(0,40,0,.28)'; ctx.beginPath(); ctx.roundRect(594, 718, 552, 164, 80); ctx.fill(); }
  if (S.autoLeft > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,140,20,.95)'; ctx.beginPath(); ctx.roundRect(98, 642, 130, 40, 20); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 26px "Trebuchet MS",Arial'; ctx.textAlign = 'center'; ctx.fillText('AUTO ' + S.autoLeft, 163, 671); ctx.restore(); }
  drawFX(dt); requestAnimationFrame(loop);
}

/* ---------- start ---------- */
addEventListener('resize', fitStage);
window.__lcView = () => reels.map(r => NAMES[r.S[md(Math.round(r.pos), L)]]);   /* read-only QA view of what the reels show; it controls nothing */
Promise.all(Object.entries(ASSETS).map(([k, u]) => new Promise(r => { const i = new Image(); i.onload = () => { IM[k] = i; r(); }; i.onerror = r; i.src = u; }))).then(() => {
  const ids = [0, 1, 2, 3, 4].sort(() => rnd() - .5).slice(0, 3);            /* neutral first picture: three different symbols, never a line */
  G = ids.map(i => [i]); reels.forEach((rl, i) => { rl.S[md(0, L)] = G[i][0]; });
  fitStage(); ui(); requestAnimationFrame(loop);
});
H.balance().then(b => { setBal(Number(b.balance) || 0); S.loaded = true; ui(); }).catch(() => {});
})();
