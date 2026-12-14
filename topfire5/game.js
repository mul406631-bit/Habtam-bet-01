/* Tolo Birr - Top Fire 5 (slot_08): animated stage, REAL betting.
   This file decides NOTHING: every spin (base spin + each free spin), the reel stops, the winning lines, the payout and the balance come from the
   server round through window.parent.__tfHost (kdm_topfire5.js -> /games/slot_08/round/start + /action).
   No local balance, no local paytable, no random result, no fake jackpot, no fake winners. Randomness below is blur filler on the spinning reels only. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const H = (() => { try { return window.parent && window.parent !== window && window.parent.__tfHost; } catch (e) { return null; } })();
if (!H) { document.body.innerHTML = '<p style="color:#fff;padding:24px;font:700 18px Arial">Open Top Fire 5 from the Tolo Birr lobby.</p>'; throw new Error('Top Fire 5: no host'); }
const BOOT = H.boot, T = BOOT.table || null, LINES = BOOT.lines, BETS = BOOT.bets.slice();
const TG = (() => { try { return window.parent.Telegram.WebApp; } catch (e) { return null; } })();
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const rnd = Math.random, md = (a, n) => ((a % n) + n) % n, sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Br';
const tile = n => n >= 100000 ? Math.round(n).toLocaleString('en-US') + ' Br' : fmt(n);
const hap = t => { try { TG && TG.HapticFeedback && TG.HapticFeedback.impactOccurred(t); } catch (e) {} };
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

/* server symbols -> art: a cherry, b bell, c bar, d diamond, e seven (top), W crown (wild, reels 2-4), S coins (scatter, 3+ = free spins) */
const NAMES = ['cherry', 'bell', 'bar', 'diamond', 'seven', 'crown', 'coins'], WILD = 5, SCAT = 6;
const SRC = n => 'assets/' + n + '.png';
const FILLW = [24, 22, 18, 14, 12, 6, 5];                              /* blur filler weights (visual only) */
const fill = () => { let t = rnd() * FILLW.reduce((a, b) => a + b, 0), i = 0; while ((t -= FILLW[i]) > 0 && i < FILLW.length - 1) i++; return i; };
const pay = (s, n) => T && T.pay && T.pay[s] ? Number(T.pay[s][n]) / 10 : 0;   /* server table is x LINE bet; 10 lines -> x total bet */
const sumOf = ws => (ws || []).reduce((a, w) => a + Number(w.amount || 0), 0);

const S = { bal: 0, loaded: false, bet: BOOT.defaultBet, snd: store.get('lb_tf5_snd') !== '0', turbo: store.get('lb_tf5_turbo') === '1', rc: store.get('lb_tf5_rc') !== '0',
  phase: 'idle', busy: false, ready: false, slam: false, antic: false, autoLeft: 0, wag: 0, net: 0, t0: Date.now(), lastRC: Date.now(), winT: 0, winLines: [], hist: [], spinT0: 0, onAllStopped: null };
let hl = {}, henJ = 0, G = [[0, 1, 2], [3, 4, 0], [1, 2, 3], [4, 0, 1], [2, 3, 4]];   /* G = grid the reels are heading to / showing (neutral picture at start) */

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
function put(el, txt, base) {                                           /* text that shrinks to fit its plate */
  base = base || Number(el.dataset.fs) || 36; mc.font = '800 ' + base + 'px "Trebuchet MS",Arial'; const w = mc.measureText(txt).width, max = el.clientWidth - 10;
  el.style.fontSize = (w > max ? Math.max(14, Math.floor(base * max / w)) : base) + 'px'; el.textContent = txt;
}
function twn(el, a, b, ms = 700, base) { const t0 = performance.now(); (function s(t) { const k = Math.min(1, (t - t0) / ms); put(el, fmt(a + (b - a) * k), base); if (k < 1) requestAnimationFrame(s); })(t0); }
let shown = 0;
function setBal(v) { S.bal = v; twn($('#bal'), shown, v, 600, 46); twn($('#blv'), shown, v, 600, 36); shown = v; }
function fitStage() {
  const vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / 1672, vw / 941) : Math.min(vw / 1672, vh / 941);
  $('#stage').style.transform = 'rotate(' + (por ? 90 : 0) + 'deg) scale(' + k + ')';
  Q = Math.min(2, k * (devicePixelRatio || 1)); cv.width = 1672 * Q; cv.height = 941 * Q; ctx.setTransform(Q, 0, 0, Q, 0, 0);
}

/* ---------- canvas / reels (the design) ---------- */
const cv = $('#c'), ctx = cv.getContext('2d'); let Q = 1;
const COLS = [[345, 530], [540, 725], [735, 913], [923, 1100], [1112, 1295]], RY = 445, RH = 325, CH = RH / 3, L = 24;
const ASSETS = { plate: 'assets/plate.jpg', woman: 'assets/woman.png', gold: 'assets/title_gold.png', gold2: 'assets/title_gold2.png' };
NAMES.forEach(n => { ASSETS[n] = SRC(n); });
$('#bgblur').style.backgroundImage = 'url(assets/plate.jpg)';
const IM = {}, reels = COLS.map(() => ({ S: Array.from({ length: L }, fill), pos: 0, v: 0, st: 'idle', t0: 0, stopAt: Infinity }));
const TC = document.createElement('canvas'); TC.width = 640; TC.height = 330; const tc = TC.getContext('2d');
const HS = [[140, 650], [220, 680], [60, 720], [1500, 770], [1590, 780], [1640, 740], [700, 260], [1100, 230], [800, 330], [950, 300], [1180, 380], [300, 40], [90, 60], [1380, 560], [1415, 700]];
const P = [], STR = Array.from({ length: 40 }, (_, i) => { const q = HS[i % HS.length]; return { x: q[0] + (rnd() - .5) * 40, y: q[1] + (rnd() - .5) * 40, p: rnd() * 6, s: 5 + rnd() * 9 }; });
const LC = ['#ffe14a', '#ff6a6a', '#6ad5ff', '#7dffa0', '#ff9aff', '#ffa84a', '#a8a0ff', '#ffffff', '#ff8a5a', '#5affd5'];
function drawSym(s, cx, cy, sc, al) {
  const im = IM[NAMES[s]]; if (!im) return;
  const u = (cy - (RY + RH / 2)) / (RH / 2), cu = Math.max(.35, 1 - .22 * u * u), k = Math.min(150 / im.width, 108 / im.height) * sc * cu, w = im.width * k, h = im.height * k * Math.max(.55, 1 - .18 * Math.abs(u));
  ctx.globalAlpha = al * (1 - .25 * Math.min(1, u * u)); ctx.shadowColor = 'rgba(20,20,34,.4)'; ctx.shadowBlur = 10 * Q; ctx.shadowOffsetY = 6 * Q; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); ctx.shadowColor = 'transparent'; ctx.globalAlpha = 1;
}
function drawReels(t) {
  const cur = S.phase === 'win' && S.winLines.length ? S.winLines[Math.floor(S.winT / 1) % S.winLines.length] : null;
  reels.forEach((rl, i) => {
    const [x0, x1] = COLS[i], cx = (x0 + x1) / 2, fl = Math.floor(rl.pos), fr = rl.pos - fl; ctx.save(); ctx.beginPath(); ctx.rect(x0, RY, x1 - x0, RH); ctx.clip();
    for (let r = -1; r <= 3; r++) {
      const s = rl.S[md(fl - r, L)], cy = RY + (r + fr) * CH + CH / 2, win = rl.st === 'idle' && hl[i + ',' + r];
      if (win) { const p = .5 + .5 * Math.sin(t * 9); ctx.fillStyle = 'rgba(255,210,60,' + (.18 + .22 * p) + ')'; ctx.beginPath(); ctx.roundRect(x0 + 4, cy - CH / 2 + 3, x1 - x0 - 8, CH - 6, 16); ctx.fill(); ctx.strokeStyle = 'rgba(255,240,140,' + (.6 + .4 * p) + ')'; ctx.lineWidth = 5; ctx.stroke(); }
      if (rl.v > 10) { const o = rl.v * 1.4; drawSym(s, cx, cy - o, 1, .35); drawSym(s, cx, cy + o, 1, .35); drawSym(s, cx, cy, 1, .8); } else drawSym(s, cx, cy, win ? 1.08 + .06 * Math.sin(t * 9) : 1, 1);
    }
    const gs = ctx.createLinearGradient(0, RY, 0, RY + RH); gs.addColorStop(0, 'rgba(20,20,34,.4)'); gs.addColorStop(.22, 'rgba(20,20,34,0)'); gs.addColorStop(.78, 'rgba(20,20,34,0)'); gs.addColorStop(1, 'rgba(20,20,34,.4)'); ctx.fillStyle = gs; ctx.fillRect(x0, RY, x1 - x0, RH);
    const gh = ctx.createLinearGradient(x0, 0, x1, 0); gh.addColorStop(0, 'rgba(20,20,34,.28)'); gh.addColorStop(.15, 'rgba(20,20,34,0)'); gh.addColorStop(.85, 'rgba(20,20,34,0)'); gh.addColorStop(1, 'rgba(20,20,34,.28)'); ctx.fillStyle = gh; ctx.fillRect(x0, RY, x1 - x0, RH);
    ctx.restore();
  });
  if (cur && LINES[cur.li]) {                                            /* the payline being paid, drawn across the reels */
    ctx.save(); ctx.strokeStyle = LC[cur.li % LC.length]; ctx.lineWidth = 6; ctx.shadowColor = LC[cur.li % LC.length]; ctx.shadowBlur = 14; ctx.lineJoin = 'round'; ctx.beginPath();
    LINES[cur.li].forEach((row, ci) => { const x = (COLS[ci][0] + COLS[ci][1]) / 2, y = RY + (row + .5) * CH; ci ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.restore();
  }
  if (S.antic && S.phase === 'spin' && reels[4].st !== 'idle') { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (.5 + .5 * Math.sin(t * 16)) + ')'; ctx.lineWidth = 6; ctx.strokeRect(COLS[4][0] + 2, RY + 2, COLS[4][1] - COLS[4][0] - 4, RH - 4); ctx.restore(); }
}
const ease = k => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
function beginStop(rl, i, now) {
  const Tt = Math.ceil(rl.pos) + 14; for (let r = 0; r < 3; r++) rl.S[md(Tt - r, L)] = G[i][r];   /* plants the SERVER grid on the strip */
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
function scheduleStops(fast) {                                           /* the server grid G is known: stop the reels one by one */
  const now = performance.now(), quick = fast || S.turbo, first = Math.max(now, S.spinT0 + (quick ? 500 : 1000)), gap = quick ? 130 : 380;
  let sc = 0; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) if (G[c][r] === SCAT) sc++;
  S.antic = !fast && sc >= 2;
  reels.forEach((rl, i) => { rl.stopAt = first + i * gap + (i === 4 && S.antic ? 900 : 0); }); S.ready = true;
}
function runReels(grid, fast) { return new Promise(res => { G = grid; S.onAllStopped = res; scheduleStops(fast); }); }
function settleReels() { return new Promise(res => { if (reels.every(r => r.st === 'idle')) return res(); S.onAllStopped = res; S.slam = true; scheduleStops(true); }); }
function toGrid(g) {                                                     /* host grid: 5 reels x [top,mid,bottom] art names -> numeric ids */
  if (!Array.isArray(g) || g.length !== 5) throw new Error('bad server grid');
  return g.map(col => { if (!Array.isArray(col) || col.length !== 3) throw new Error('bad server grid'); return col.map(n => { const i = NAMES.indexOf(n); if (i < 0) throw new Error('bad server symbol'); return i; }); });
}

/* ---------- one real round: everything below is drawn from the server result ---------- */
function clearWin() { hl = {}; S.winLines = []; }
async function celebrate(items, amount, bet, label) {
  const its = items || []; S.phase = 'win'; S.winT = 0; hl = {};
  S.winLines = its.filter(w => w.line >= 0 && w.tag !== 'scatter').map(w => ({ li: w.line, n: w.count }));
  its.forEach(w => (w.cells || []).forEach(([c, r]) => { hl[c + ',' + r] = 1; }));
  const ratio = amount / bet, big = ratio >= 50 ? 'SUPER WIN' : ratio >= 25 ? 'MEGA WIN' : ratio >= 10 ? 'BIG WIN' : (label || 'WIN');
  const p = $('#winpop'); $('#winpop small').textContent = big; p.classList.remove('show', 'fsi'); void p.offsetWidth; $('#wv').textContent = fmt(amount); p.style.animationDuration = (ratio >= 10 ? 3.2 : 2.2) + 's'; p.classList.add('show');
  burst(840, 610, 'sp', 40); burst(840, 610, 'coin', 30); rain(ratio >= 10 ? 50 : 20); jingle(); hap('heavy'); vib([20, 20, 40]); henJ = 1.6;
  if (ratio >= 20) { const j = $('#j' + (1 + (rnd() * 4 | 0))); j.classList.add('hit'); setTimeout(() => j.classList.remove('hit'), 2200); }
  await sleep(Math.max(ratio >= 10 ? 3300 : S.turbo ? 900 : 1700, S.winLines.length > 2 ? Math.min(3000, S.winLines.length * 800) : 0)); hl = {}; S.winLines = [];
}
function drawFS(k) { put($('#fs'), String(k), 44); }
async function fsIntro(n) {
  const p = $('#winpop'); $('#winpop small').textContent = 'FREE SPINS'; $('#wv').textContent = n + ' × ' + (T ? T.fs_mult : 2); p.classList.remove('show'); p.classList.add('fsi'); void p.offsetWidth; p.style.animationDuration = '2.2s'; p.classList.add('show');
  for (let i = 0; i < 3; i++) setTimeout(() => { burst(840, 610, 'sp', 40); burst(840, 610, 'coin', 30); rain(20); }, i * 240); jingle(); hap('heavy'); vib([40, 30, 40, 30, 150]); henJ = 1.6; await sleep(2300);
}
async function spin() {
  A();
  if (S.busy) { if (S.ready) S.slam = true; return false; }
  if (!S.loaded) { try { const b = await H.balance(); setBal(Number(b.balance) || 0); S.loaded = true; } catch (e) {} }
  if (S.bal < S.bet - 1e-9) { stopAuto(); toast('Not enough balance', 'lose'); vib([40, 40]); ui(); return false; }
  S.busy = true; S.phase = 'spin'; clearWin(); S.antic = false; $('#winpop').classList.remove('show');
  const bet = S.bet, before = S.bal; let ok = true, payout = 0, accepted = false;
  setBal(before - bet); S.wag += bet; S.net -= bet;
  startReels(); snd(300, .35, 'sawtooth', .05, 900); hap('medium'); henJ = .5; ui();
  try {
    const res = await H.spin(bet);                                       /* the server round: RNG, payout, balance */
    const grid = toGrid(res && res.grid); accepted = true;
    const cap = Math.max(0, Number(res.win) || 0); let run = 0;
    await runReels(grid, false); await sleep(250);
    const baseSum = Math.min(cap, sumOf(res.wins));
    if (baseSum > 0) { run = baseSum; setBal(before - bet + run); await celebrate(res.wins, baseSum, bet); }
    else if (res.scatters === 2) { toast('So close! One more coin!', 'lose'); vib(10); }
    if (res.freeSpins && res.freeSpins.length) {
      const n = res.freeSpins.length; clearWin(); drawFS(n); await fsIntro(n);
      for (let i = 0; i < n; i++) {
        const f = res.freeSpins[i]; clearWin(); S.phase = 'spin'; drawFS(n - i); toast('FREE SPIN ' + (i + 1) + ' / ' + n, 'win');
        startReels(); await runReels(toGrid(f.grid), true); drawFS(n - i - 1);
        const fw = Math.max(0, Math.min(Number(f.win) || 0, cap - run));
        if (fw > 0) { run += fw; setBal(before - bet + run); await celebrate(f.wins, fw, bet); } else await sleep(380);
      }
      drawFS(0); await sleep(300);
      if (cap > 0) await celebrate([], cap, bet, 'FREE SPINS TOTAL');
    }
    payout = cap; S.net += payout; S.phase = 'idle';
    const nb = Number(res.balance); setBal(isFinite(nb) ? nb : before - bet + payout);
    S.hist.unshift({ bet, win: payout }); S.hist.length = Math.min(S.hist.length, 30);
    if (payout > 0) loadWinners();
  } catch (e) {
    ok = false; stopAuto(); await settleReels(); drawFS(0); clearWin(); S.phase = 'idle';
    if (!accepted) { S.wag -= bet; S.net += bet; }
    const m = String((e && e.message) || e); toast(/insufficient/i.test(m) ? 'Not enough balance' : m.slice(0, 80), 'lose'); vib([40, 40]);
    try { const b = await H.balance(); setBal(Number(b.balance) || 0); } catch (_) { setBal(before); }
  }
  S.busy = false; S.phase = 'idle'; ui();
  if (ok && S.autoLeft > 0) {
    S.autoLeft--;
    if (payout / bet >= 20 || S.bal < S.bet - 1e-9 || S.autoLeft === 0 || document.hidden) { S.autoLeft = 0; ui(); }
    else { await sleep(payout > 0 ? (S.turbo ? 900 : 1500) : (S.turbo ? 250 : 600)); if (S.autoLeft > 0 && !S.busy && !document.hidden) spin(); else { S.autoLeft = 0; ui(); } }
  }
  return ok;
}

/* ---------- ui ---------- */
const bi = () => { let b = 0; BETS.forEach((x, i) => { if (Math.abs(x - S.bet) < Math.abs(BETS[b] - S.bet)) b = i; }); return b; };
function paintTiles() {                                                  /* the plates show the SERVER paytable at the current bet (no fake jackpots) */
  if (!T) return; const b = S.bet;
  put($('#j1'), tile(b * pay('e', 5))); put($('#j2'), tile(b * pay('d', 5))); put($('#j3'), tile(b * Number(T.scatter['5']))); put($('#j4'), T.free_spins + ' · ×' + T.fs_mult);
}
function ui() {
  $('#bv').textContent = fmt(S.bet); paintTiles();
  const sp = $('#spin'), running = S.busy || S.autoLeft > 0; sp.classList.toggle('busy', S.busy);
  sp.innerHTML = S.autoLeft > 0 ? '<i>■</i> Stop · ' + S.autoLeft : S.busy ? '<i>■</i> Stop' : '<i>▶</i> Spin';
  ['minus', 'plus', 'max'].forEach(q => { $('#' + q).style.opacity = running ? .5 : 1; }); $('#auto').classList.toggle('on', S.autoLeft > 0);
}
function stopAuto() { S.autoLeft = 0; ui(); }
const locked = () => S.busy || S.autoLeft > 0;
function setBet(v) { S.bet = v; snd(400 + v * 3, .06, 'square', .04); hap('light'); ui(); }
$('#spin').onclick = () => { A(); if (S.autoLeft > 0) { stopAuto(); return; } if (S.busy) { if (S.ready) S.slam = true; return; } spin(); };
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
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAuto(); });
function guard() { if (S.busy) { toast('Wait for the spin to finish', 'lose'); return true; } return false; }
function goWallet() { if (guard()) return; stopAuto(); H.openWallet(); }
function goExit(p) { if (guard()) return; stopAuto(); H.exit(p); }
function info() {
  if (!T) { modal('<h2>Game Info</h2><p>Paytable is not available right now.</p>'); return; }
  const row = (n, k) => '<tr><td><img src="' + SRC(n) + '" alt="' + n + '"></td><td>' + [3, 4, 5].map(c => c + '× ' + fmt(S.bet * pay(k, c))).join(' • ') + '</td></tr>';
  modal('<h2>Paytable</h2><p>5 reels · 10 lines. Match 3, 4 or 5 symbols from the left on a payline. Wins below are for your current bet of <b>' + fmt(S.bet) + '</b>.</p><table>' + row('seven', 'e') + row('diamond', 'd') + row('bar', 'c') + row('bell', 'b') + row('cherry', 'a') +
    '<tr><td><img src="' + SRC('crown') + '" alt="crown"></td><td>WILD · reels 2-4 · substitutes for every symbol except the coin</td></tr>' +
    '<tr><td><img src="' + SRC('coins') + '" alt="coins"></td><td>SCATTER · anywhere · ' + [3, 4, 5].map(c => c + '× ' + fmt(S.bet * Number(T.scatter[c]))).join(' • ') + '</td></tr></table>' +
    '<p>3 or more coins anywhere = <b>' + T.free_spins + ' FREE SPINS</b>, every line win ×' + T.fs_mult + '. Free spins cost nothing extra.</p><p class="note">Every spin is a real round decided by the server and paid to your real wallet. Tap the reels or Stop to stop them quickly; Auto Play runs at most 25 spins.</p>');
}
function settings() {
  const mins = Math.floor((Date.now() - S.t0) / 6e4);
  modal('<h2>Menu</h2><button class="mdl ' + (S.snd ? 'on' : '') + '" id="s1">Sound: ' + (S.snd ? 'On' : 'Off') + '</button><button class="mdl ' + (S.turbo ? 'on' : '') + '" id="s2">Turbo spin: ' + (S.turbo ? 'On' : 'Off') + '</button><button class="mdl ' + (S.rc ? 'on' : '') + '" id="s6">Time check every 15 min: ' + (S.rc ? 'On' : 'Off') + '</button>' +
    '<button class="mdl sec" id="s4">Game info / Paytable</button><button class="mdl sec" id="s5">My history</button><button class="mdl sec" id="s7">Wallet</button><button class="mdl sec" id="s8">Back to lobby</button><p class="note">Playing for ' + mins + ' min · wagered ' + fmt(S.wag) + ' · net ' + (S.net >= 0 ? '+' : '') + fmt(S.net) + '</p>');
  $('#s1').onclick = () => { S.snd = !S.snd; store.set('lb_tf5_snd', S.snd ? '1' : '0'); $('#sic').textContent = S.snd ? '🔊' : '🔇'; settings(); };
  $('#s2').onclick = () => { S.turbo = !S.turbo; store.set('lb_tf5_turbo', S.turbo ? '1' : '0'); settings(); };
  $('#s6').onclick = () => { S.rc = !S.rc; store.set('lb_tf5_rc', S.rc ? '1' : '0'); settings(); };
  $('#s4').onclick = info;
  $('#s5').onclick = () => modal('<h2>My history</h2>' + (S.hist.length ? '<table><tr><th>Bet</th><th>Win</th></tr>' + S.hist.map(h => '<tr><td>' + fmt(h.bet) + '</td><td class="' + (h.win ? 'win' : 'lose') + '">' + (h.win ? '+' + fmt(h.win) : '-') + '</td></tr>').join('') + '</table>' : '<p>No spins yet.</p>'));
  $('#s7').onclick = () => { closeModal(); goWallet(); }; $('#s8').onclick = () => { closeModal(); goExit('lobby'); };
}
$('#menu').onclick = () => { A(); settings(); };
$('#topup').onclick = () => { A(); goWallet(); };
$('#exit').onclick = () => { A(); goExit('lobby'); };
$('#rank').onclick = () => { A(); goExit('leaderboard'); };
$('#bon').onclick = () => { A(); modal('<h2>🎁 Bonuses</h2><p>🪙 3 or more coins anywhere start ' + (T ? T.free_spins : 8) + ' FREE SPINS with every line win ×' + (T ? T.fs_mult : 2) + '. Coins also pay on their own.</p><p>🎁 Daily rewards and invites are in the app menu.</p>'); };
$('#snd').onclick = () => { S.snd = !S.snd; store.set('lb_tf5_snd', S.snd ? '1' : '0'); $('#sic').textContent = S.snd ? '🔊' : '🔇'; toast(S.snd ? 'Sound ON' : 'Sound OFF'); };
setInterval(() => { if (S.rc && !S.busy && Date.now() - S.lastRC > 9e5) { S.lastRC = Date.now(); S.autoLeft = 0; ui();
  modal('<h2>Time check</h2><p>You have been playing for ' + Math.floor((Date.now() - S.t0) / 6e4) + ' minutes.</p><p>Wagered ' + fmt(S.wag) + ' • Net ' + (S.net >= 0 ? '+' : '') + fmt(S.net) + '</p><p>Take a break whenever you like.</p>'); } }, 10000);

/* ---------- recent winners: the real server list ---------- */
const AV = ['🧑🏽', '👨🏾', '🧑🏾', '👨🏽', '👩🏾'];
async function loadWinners() {
  let w = []; try { w = await H.recent(); } catch (e) {}
  const ul = $('#wl'); ul.innerHTML = '';
  if (!w.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No big wins yet'; ul.appendChild(li); return; }
  w.slice(0, 3).forEach((x, i) => {
    const li = document.createElement('li'), av = document.createElement('span'), wt = document.createElement('div'), nm = document.createElement('b'), am = document.createElement('em'), wb = document.createElement('span');
    av.className = 'av'; av.textContent = AV[i % AV.length]; wt.className = 'wt'; nm.textContent = String(x.name || 'Player').replace(/[<>&"']/g, '').slice(0, 12); am.textContent = (Number(x.amount) >= 10 ? Math.round(Number(x.amount)).toLocaleString('en-US') : Number(x.amount || 0).toFixed(2)) + ' Br'; wb.className = 'wb'; wb.textContent = 'Win';
    wt.appendChild(nm); wt.appendChild(am); li.appendChild(av); li.appendChild(wt); li.appendChild(wb); ul.appendChild(li);
  });
}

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
let last = performance.now(), T0 = last;
function flame(x, y, w, h, ph, t) {
  const s = Math.sin(t * 7 + ph), k = 1 + .22 * s; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.bezierCurveTo(x - w * .6, y - h * .4, x - w * .1 + s * w * .2, y - h * .7, x + s * w * .25, y - h * k); ctx.bezierCurveTo(x + w * .15 + s * w * .2, y - h * .6, x + w * .6, y - h * .4, x + w / 2, y); ctx.closePath();
  const q = ctx.createLinearGradient(0, y, 0, y - h); q.addColorStop(0, '#fff3a0'); q.addColorStop(.35, '#ff9a1a'); q.addColorStop(1, '#ff2a0000'); ctx.fillStyle = q; ctx.fill();
}
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - T0) / 1000; S.winT += dt; ctx.clearRect(0, 0, 1672, 941);
  if (IM.plate) ctx.drawImage(IM.plate, 0, 0, 1672, 941); if (henJ > 0) henJ = Math.max(0, henJ - dt); const spinning = reels.some(r => r.st !== 'idle');
  // hostess: soft-edged overlay on her own pixels; only a tiny breath so nothing looks pasted; cheers on a win
  const pop = henJ > 0 ? Math.abs(Math.sin((1.6 - henJ) * 6)) * .02 * Math.min(1, henJ * 1.5) : 0;
  if (IM.woman) { ctx.save(); ctx.translate(495, 410); ctx.rotate(Math.sin(t * .9) * .002 + (henJ > 0 ? Math.sin(t * 10) * .004 : 0)); const gsc = 1 + Math.sin(t * 1.6) * .003 + pop; ctx.scale(gsc, gsc); ctx.drawImage(IM.woman, -205, -360, 410, 360); ctx.restore(); }
  // title shine only on the golden letters (two masks) + flickering fire on the big title
  const shine = (m, x, y, w, h) => { if (!m) return; tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, 640, 330); const bx = ((t * 300) % 1500) - 300, gr = tc.createLinearGradient(bx, 0, bx + 130, 90); gr.addColorStop(0, '#fff0'); gr.addColorStop(.5, '#ffffffcc'); gr.addColorStop(1, '#fff0'); tc.fillStyle = gr; tc.fillRect(0, 0, w, h); tc.globalCompositeOperation = 'destination-in'; tc.drawImage(m, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(TC, 0, 0, w, h, x, y, w, h); ctx.globalCompositeOperation = 'source-over'; };
  shine(IM.gold, 640, 90, 600, 320); shine(IM.gold2, 10, 0, 440, 160);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .5; [[720, 200, 60, 110], [800, 170, 70, 120], [900, 150, 80, 130], [1000, 170, 70, 120], [1080, 200, 60, 110]].forEach(([x, y, w, h], i) => flame(x, y, w, h, i * 1.7, t)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  updReels(now, dt); drawReels(t);
  // marquee bulbs chase around the reel frame
  ctx.globalCompositeOperation = 'lighter'; let bi2 = 0; const winning = Object.keys(hl).length > 0;
  const bulb = (x, y) => { const a = .1 + .5 * Math.max(0, Math.sin(t * (spinning ? 10 : 5) - bi2 * .55)) + (winning ? .25 * Math.sin(t * 12 + bi2) : 0); bi2++; const g = ctx.createRadialGradient(x, y, 0, x, y, 16); g.addColorStop(0, 'rgba(255,245,170,' + Math.max(0, a) + ')'); g.addColorStop(1, '#fff0'); ctx.fillStyle = g; ctx.fillRect(x - 16, y - 16, 32, 32); };
  for (let x = 345; x <= 1300; x += 36) bulb(x, 415); for (let y = 445; y <= 760; y += 34) bulb(1322, y); for (let x = 1300; x >= 345; x -= 36) bulb(x, 783); for (let y = 760; y >= 445; y -= 34) bulb(318, y);
  ctx.strokeStyle = '#fff'; STR.forEach(s => { const a = Math.max(0, Math.sin(t * 2.2 + s.p)); if (a < .05) return; ctx.globalAlpha = a * .9; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x - s.s, s.y); ctx.lineTo(s.x + s.s, s.y); ctx.moveTo(s.x, s.y - s.s); ctx.lineTo(s.x, s.y + s.s); ctx.stroke(); }); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  drawFX(dt); requestAnimationFrame(loop);
}

/* ---------- start ---------- */
addEventListener('resize', fitStage);
window.__tfView = () => reels.map(r => [0, 1, 2].map(k => NAMES[r.S[md(Math.round(r.pos) - k, L)]]));   /* read-only QA view of what the reels show; it controls nothing */
$('#sic').textContent = S.snd ? '🔊' : '🔇';
Promise.all(Object.entries(ASSETS).map(([k, u]) => new Promise(r => { const i = new Image(); i.onload = () => { IM[k] = i; r(); }; i.onerror = r; i.src = u; }))).then(() => {
  const g = toGrid(G.map(c => c.map(n => NAMES[n])));                    /* neutral first picture */
  reels.forEach((rl, i) => { for (let r = 0; r < 3; r++) rl.S[md(-r, L)] = g[i][r]; });
  fitStage(); ui(); loadWinners(); requestAnimationFrame(loop);
});
H.balance().then(b => { setBal(Number(b.balance) || 0); S.loaded = true; ui(); }).catch(() => {});
})();
