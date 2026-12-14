/* Boom (Tolo Birr) - the Boom Game demo design on REAL rounds.
   Everything that touches money or decides an outcome lives on the server (live_engine_v1.py, game key "boomcrash", reached through adapter.js):
   the shared round clock, the hidden crash point, bet acceptance, auto cash-out, cash-out price, settlement and the wallet.
   This file only draws what the server said and sends the player's clicks. There is no local balance, no bots and no random crash point.
   Math.random() below is used ONLY for particles / stars / skyline drawing. */
(() => {'use strict';
const $ = s => document.querySelector(s), RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const A = window.BoomAdapter, CFG = () => window.BOOM_CONFIG || {};
const CUR = (CFG().currency || 'ETB');
const fmt = n => Number(n || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const f2 = x => Math.floor(x * 100 + 1e-9) / 100;
const S = {bal: 0, bet: CFG().defaultBet || 10, stake: 0, phase: 'wait', t: 0, m: 1, crash: 1, wait: 0, endsAt: 0, startedAt: 0, k: Math.log(100) / 35,
  placed: false, cashed: false, cashX: 0, queued: false, busy: false, autoPlay: false, autoOn: false, autoAt: CFG().defaultAuto || 2, autoSent: null,
  sound: true, tab: 'all', shake: 0, flash: 0, dirty: true, scroll: 0, online: 0, ready: false};
let recent = [], mine = [], P = [], rings = [], rx = 60, ry = 100, hum = 0, T = 0;
const host = window.parent && window.parent !== window ? window.parent : null;
const tg = host && host.Telegram && host.Telegram.WebApp;
const hap = t => { try { tg && tg.HapticFeedback ? tg.HapticFeedback.notificationOccurred(t) : navigator.vibrate && navigator.vibrate(t === 'success' ? [20, 30, 20] : 60) } catch (e) {} };

/* ---------- avatars (decoration only) ---------- */
function av(i) { const sk = ['#f1c9a5', '#c68642', '#8d5524', '#e0ac69', '#a9744f'][i % 5], hr = ['#2b1a12', '#111', '#4a2a14', '#1c1c1c', '#6b3a1d'][(i * 3) % 5], bg = ['#ffd1e8', '#bde0ff', '#d9c2ff', '#c6f7d0', '#ffe3a8'][i % 5];
  return `<svg viewBox="0 0 40 40"><rect width="40" height="40" fill="${bg}"/><path d="M6 40c0-9 7-12 14-12s14 3 14 12z" fill="#5b4bd6"/><circle cx="20" cy="18" r="9" fill="${sk}"/><path d="M11 17c0-9 18-9 18 0-4-4-14-4-18 0z" fill="${hr}"/><circle cx="16.5" cy="18.5" r="1.1" fill="#222"/><circle cx="23.5" cy="18.5" r="1.1" fill="#222"/><path d="M16 22.5q4 3 8 0" stroke="#222" fill="none" stroke-width="1.2"/></svg>` }
const hashI = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) };
$('#meav').innerHTML = av(7);

/* ---------- audio ---------- */
let ac; const AC = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
document.addEventListener('pointerdown', () => { try { AC().resume() } catch (e) {} }, {once: true});
function tone(f, d, type, v, fe) { try { toneRaw(f, d, type, v, fe) } catch (e) {} }
function toneRaw(f, d, type, v, fe) { const a = AC(), o = a.createOscillator(), g = a.createGain(), n = a.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f, n); if (fe) o.frequency.exponentialRampToValueAtTime(fe, n + d); g.gain.setValueAtTime(v || .08, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(a.destination); o.start(); o.stop(n + d) }
function sfx(k) { if (!S.sound) return; try {
  if (k === 'go') tone(250, .5, 'sawtooth', .05, 900);
  else if (k === 'cash') [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, .2, 'triangle', .08), i * 70));
  else if (k === 'bet') tone(520, .1, 'square', .04);
  else if (k === 'boom') { const a = AC(), n = a.sampleRate * .7, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = .5; s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start(); tone(120, .6, 'sine', .18, 30) }
} catch (e) {} }

/* ---------- bets list (real data only) ---------- */
const pill = r => r.st === 'win' ? `<span class="pill win">Cashed Out<b>${Number(r.x).toFixed(2)}x</b></span>` : r.st === 'lose' ? '<span class="pill lose">Crashed</span>' : r.st === 'q' ? '<span class="pill q">Queued</span>' : '<span class="pill play">Playing…</span>';
function renderBets() {
  let rows;
  if (S.tab === 'all') {
    const me = S.placed ? [{n: 'You', b: S.stake, i: 7, me: 1, st: S.cashed ? 'win' : S.phase === 'crash' ? 'lose' : 'play', x: S.cashX}] : S.queued ? [{n: 'You', b: S.bet, i: 7, me: 1, st: 'q'}] : [];
    rows = me.concat(recent.map(r => ({n: r.n, b: null, i: hashI(r.n), st: 'win', x: r.x})));
  } else rows = mine.map(h => Object.assign({i: 7, me: 1}, h));
  $('#list').innerHTML = rows.length ? rows.map(r => `<li${r.me ? ' class="me"' : ''}><i class="av">${av(r.i)}</i><div><b>${r.n}</b><small>${r.b == null ? 'Winner' : 'Bet: ' + fmt(r.b)}</small></div>${pill(r)}</li>`).join('') : '<li class="empty">No bets yet</li>';
  $('#onl').textContent = S.online ? '· ' + S.online : '';
}

/* ---------- UI ---------- */
function ui() {
  $('#bal').textContent = fmt(S.bal); let c = 'wait', t, s; const cu = ' ' + CUR;
  if (!S.ready) { t = 'Connecting…'; s = ''; c = 'dis' }
  else if (S.phase === 'wait') { if (S.placed) { t = 'Cancel Bet'; s = fmt(S.stake) + cu; c = 'cancel' } else if (S.queued) { t = 'Cancel Next Bet'; s = fmt(S.bet) + cu; c = 'cancel' } else { t = 'Place Bet'; s = fmt(S.bet) + cu } }
  else if (S.phase === 'fly' && S.placed) { if (S.cashed) { t = 'Cashed Out'; s = '+' + fmt(S.stake * S.cashX) + cu; c = 'dis' } else { t = 'Cash Out'; s = fmt(S.stake * S.m) + cu; c = 'out' } }
  else { t = S.queued ? 'Cancel Next Bet' : 'Bet Next Round'; s = fmt(S.bet) + cu; if (S.queued) c = 'cancel' }
  $('#main').className = 'main ' + c; $('#bt').textContent = t; $('#bs').textContent = s;
  if (document.activeElement !== $('#bet')) $('#bet').value = fmt(S.bet);
  $('#ap').classList.toggle('on', S.autoPlay); $('#apt').textContent = S.autoPlay ? 'Stop Auto' : 'Auto Play';
  $('#acs').classList.toggle('on', S.autoOn); $('#acl').textContent = 'Auto Cashout ' + S.autoAt.toFixed(2) + 'x';
  document.querySelector('.ac').classList.toggle('lock', !!(S.placed && S.autoSent !== undefined)) }
let tt; function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 1900) }
const errMsg = e => { const m = String((e && e.message) || e || ''); return /insufficient/i.test(m) ? 'Not enough balance' : /locked|crashed|closed/i.test(m) ? m : m.length > 60 ? 'Something went wrong, try again' : m || 'Something went wrong' };
function setBet(v) { const c = CFG(); v = Math.round(v * 100) / 100; S.bet = Math.max(c.minBet || 1, Math.min(c.maxBet || 10000, v)); ui() }
const step_ = () => S.bet >= 1000 ? 100 : S.bet >= 100 ? 50 : S.bet >= 20 ? 10 : S.bet >= 5 ? 5 : 1;
$('#minus').onclick = () => setBet(S.bet - step_()); $('#plus').onclick = () => setBet(S.bet + step_());
$('#bet').onchange = e => setBet(parseFloat(String(e.target.value).replace(/,/g, '')) || (CFG().minBet || 1));
$('#bet').onfocus = e => e.target.select();

async function place() {
  if (S.busy) return; S.busy = true;
  try {
    const c = CFG(); if (S.bet < (c.minBet || 1)) throw new Error('Minimum bet is ' + fmt(c.minBet));
    const r = await A.placeBet(S.bet, S.autoOn ? S.autoAt : null);
    S.bal = r.balance;
    if (r.status === 'placed') { S.placed = true; S.stake = S.bet; S.cashed = false; S.autoSent = S.autoOn ? S.autoAt : null; sfx('bet') } else { S.queued = true }
  } catch (e) { S.autoPlay = false; toast(errMsg(e)) }
  S.busy = false; S.dirty = true; ui() }
async function cancel() {
  if (S.busy) return; S.busy = true;
  try { const r = await A.cancelBet(); S.bal = r.balance; if (S.queued) S.queued = false; else { S.placed = false; S.stake = 0 } S.autoPlay = false }
  catch (e) { toast(errMsg(e)) }
  S.busy = false; S.dirty = true; ui() }
async function cashOut() {
  if (S.busy || !S.placed || S.cashed || S.phase !== 'fly') return; S.busy = true;
  try { await A.cashOut() /* the 'cashed' event updates the screen */ } catch (e) { toast(errMsg(e)) }
  S.busy = false; ui() }
function mainBtn() {
  if (!S.ready) return;
  if (S.phase === 'fly' && S.placed && !S.cashed) return cashOut();
  if (S.placed && S.phase === 'wait') return cancel();
  if (S.queued) return cancel();
  if (S.phase === 'fly' && S.placed && S.cashed) return;
  return place() }
$('#main').onclick = mainBtn;
$('#clear').onclick = () => { S.bet = CFG().minBet || 1; S.autoPlay = false; ui() };
$('#ap').onclick = () => { S.autoPlay = !S.autoPlay; ui(); if (S.autoPlay) autoNext() };
$('#acs').onclick = () => { if (S.placed) return toast('Auto cashout is locked for this bet'); S.autoOn = !S.autoOn; ui() };
$('#acl').onclick = () => { if (S.placed) return toast('Auto cashout is locked for this bet'); const v = CFG().autoOptions || [1.5, 2, 3, 5, 10]; S.autoAt = v[(v.indexOf(S.autoAt) + 1) % v.length]; ui() };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { S.tab = b.dataset.t; document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); S.dirty = true });
$('#snd').onclick = () => { S.sound = !S.sound; $('#sndi').textContent = S.sound ? '🎧' : '🔇'; $('#sndt').textContent = S.sound ? 'Sound' : 'Muted' };
$('#add').onclick = () => { try { A.openWallet() } catch (e) {} };
function modal(t, h) { $('#mt').textContent = t; $('#mb').innerHTML = h; $('#modal').hidden = false }
$('#mx').onclick = () => $('#modal').hidden = true; $('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').hidden = true };
const openPage = p => { try { host && host.__bmHost && host.__bmHost.exit(p) } catch (e) {} };
$('#rank').onclick = () => openPage('leaderboard');
$('#bonus').onclick = () => openPage('invite');
$('#menu').onclick = () => { modal('Menu', '<p>Place a bet while the next round is open, then tap Cash Out before the bomb blows. The multiplier keeps growing until it crashes; if it crashes before you cash out the bet is lost. Auto Cashout is set when you place the bet and is paid by the server.</p><p style="margin-top:8px">Every round is the same for all players. The crash point is fixed by the server before the round and is never sent to your phone before it happens.</p><button class="go" id="fs">Fullscreen</button> <button class="go" id="ex">Exit to lobby</button>');
  $('#fs').onclick = () => { try { tg && tg.requestFullscreen ? tg.requestFullscreen() : document.documentElement.requestFullscreen() } catch (e) {} };
  $('#ex').onclick = () => openPage('lobby') };

/* ---------- server events (adapter.js) ---------- */
let lastWaitRound = 0;
function autoNext() { if (S.autoPlay && S.ready && !S.placed && !S.queued && !S.busy) place() }
function onWaiting(d) {
  S.phase = 'wait'; S.endsAt = d.endsAt; S.wait = Math.max(0, (d.endsAt - Date.now()) / 1000); S.t = 0; S.m = 1; S.cashed = false;
  if (d.roundId !== lastWaitRound) { S.placed = false; S.stake = 0; S.autoSent = undefined }
  lastWaitRound = d.roundId; S.dirty = true; ui(); autoNext() }
function onFlying(d) { S.phase = 'fly'; S.startedAt = d.startedAt; S.k = d.k || S.k; S.t = Math.max(0, (Date.now() - S.startedAt) / 1000); S.m = 1; S.dirty = true; ui(); sfx('go') }
function onCrashed(d) {
  if (S.phase === 'crash') return;
  S.phase = 'crash'; S.m = Number(d.multiplier) || S.m; S.crash = S.m; explode(rx, ry); sfx('boom'); hap('error'); S.dirty = true; ui() }
function bind() {
  A.on('phase', d => { if (d.phase === 'waiting') onWaiting(d); else if (d.phase === 'flying') onFlying(d); else onCrashed(d) });
  A.on('bet', d => { S.placed = true; S.queued = false; S.stake = d.amount; S.bal = d.balance; S.autoSent = d.auto || null; S.dirty = true; ui() });
  A.on('balance', d => { S.bal = d.balance; ui() });
  A.on('online', d => { if (S.online !== d.count) { S.online = d.count; S.dirty = true } });
  A.on('recent', d => { recent.unshift({n: d.name, x: d.mult}); recent.length = Math.min(recent.length, 20); S.dirty = true });
  A.on('cashed', d => { S.cashed = true; S.placed = true; S.cashX = d.multiplier; S.bal = d.balance; mine.unshift({n: 'You', b: d.amount, st: 'win', x: d.multiplier}); mine.length = Math.min(mine.length, 30);
    toast('+' + fmt(d.win - d.amount) + ' ' + CUR); coins(rx, ry); sfx('cash'); hap('success'); S.dirty = true; ui() });
  A.on('lost', d => { mine.unshift({n: 'You', b: d.amount, st: 'lose', x: d.multiplier}); mine.length = Math.min(mine.length, 30); S.dirty = true });
  A.getState().then(st => {
    S.ready = true; S.bal = st.balance; S.online = st.online || 0;
    if (st.phase === 'flying') onFlying({startedAt: st.startedAt, k: st.k}); else { onWaiting({roundId: st.roundId, endsAt: st.endsAt}) }
    ui() }) }

/* ---------- drawing ---------- */
const cv = $('#cv'), g = cv.getContext('2d'); let W = 300, H = 200, stars = [], clouds = [], layers = [];
for (let i = 0; i < 70; i++) stars.push({x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .5, f: 1 + Math.random() * 3, p: Math.random() * 6});
for (let i = 0; i < 7; i++) clouds.push({x: Math.random() * 1.4, y: .25 + Math.random() * .5, r: .14 + Math.random() * .16, v: .004 + Math.random() * .008, c: ['rgba(120,60,220,', 'rgba(200,70,200,', 'rgba(70,60,200,'][i % 3]});
function city(h, col, sp) { const c = document.createElement('canvas'); c.width = Math.ceil(W * 1.6); c.height = Math.ceil(h); const x = c.getContext('2d'), wc = ['#ffd36b', '#ff8bd8', '#7be7ff']; let px = 0;
  while (px < c.width - 40) { const bw = 16 + Math.random() * 32, bh = h * (.3 + Math.random() * .7); x.fillStyle = col; x.fillRect(px, h - bh, bw, bh);
    for (let wy = h - bh + 6; wy < h - 6; wy += 9) for (let wx = px + 4; wx < px + bw - 4; wx += 7) if (Math.random() < .35) { x.fillStyle = wc[Math.random() * 3 | 0]; x.globalAlpha = .5 + Math.random() * .5; x.fillRect(wx, wy, 3, 4) }
    x.globalAlpha = 1; px += bw + 2 + Math.random() * 6 }
  return {img: c, sp} }
function resize() { const d = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect(); W = r.width || 300; H = r.height || 200; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  layers = [city(H * .34, '#1b0b57', 1), city(H * .22, '#10063a', 2.2)] }
new ResizeObserver(resize).observe(cv); addEventListener('resize', resize);

function drawBomb(c, face, tm) {
  c.strokeStyle = '#7a5530'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, -32); c.quadraticCurveTo(14, -52, 32, -48); c.stroke();
  const fl = 1 + Math.sin(tm * 30) * .3; c.fillStyle = '#ff9a1a'; c.beginPath(); c.arc(33, -48, 9 * fl, 0, 6.3); c.fill(); c.fillStyle = '#fff2a0'; c.beginPath(); c.arc(33, -48, 4, 0, 6.3); c.fill();
  c.fillStyle = '#4a4a5c'; c.beginPath(); c.roundRect(2, -42, 16, 12, 3); c.fill();
  const gr = c.createRadialGradient(-2, -14, 4, 10, 2, 42); gr.addColorStop(0, '#6c6c8c'); gr.addColorStop(.35, '#1c1b2b'); gr.addColorStop(1, '#000');
  c.fillStyle = gr; c.beginPath(); c.arc(10, 0, 34, 0, 6.3); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-4, -18, 10, 5, -.7, 0, 6.3); c.fill();
  if (!face) return;
  c.fillStyle = '#0a0a12'; c.strokeStyle = '#ffc21a'; c.lineWidth = 4;
  [[4, -4], [28, -6]].forEach(p => { c.beginPath(); c.ellipse(p[0], p[1], 11, 8, -.1, 0, 6.3); c.fill(); c.stroke() });
  c.beginPath(); c.moveTo(14, -5); c.lineTo(18, -6); c.stroke();
  c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(-2, 10); c.quadraticCurveTo(16, 36, 36, 8); c.quadraticCurveTo(16, 17, -2, 10); c.fill(); c.stroke();
  c.strokeStyle = '#111'; c.lineWidth = 8; c.beginPath(); c.moveTo(30, -22); c.lineTo(42, -30); c.stroke();
  c.fillStyle = '#fff'; c.strokeStyle = '#9a9ab0'; c.lineWidth = 2; c.beginPath(); c.arc(46, -33, 10, 0, 6.3); c.fill(); c.stroke() }
function drawRocket(x, y, a, s, tm) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  g.fillStyle = '#d8262f'; [1, -1].forEach(k => { g.beginPath(); g.moveTo(-26, k * 14); g.lineTo(-62, k * 44); g.lineTo(-58, k * 8); g.closePath(); g.fill() });
  g.fillStyle = '#333'; g.fillRect(-74, -9, 10, 18);
  const bg = g.createLinearGradient(0, -14, 0, 14); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#b9b9d0'); g.fillStyle = bg; g.beginPath(); g.roundRect(-68, -14, 52, 28, 10); g.fill();
  g.fillStyle = '#d8262f'; g.fillRect(-52, -14, 9, 28);
  drawBomb(g, true, tm); g.restore() }
(function logo() { const c = $('#logo').getContext('2d'); c.translate(40, 66); c.scale(1.05, 1.05); drawBomb(c, false, .3) })();

function fire(x, y, a, n) { for (let i = 0; i < n; i++) { const sp = 140 + Math.random() * 200, d = a + Math.PI + (Math.random() - .5) * .55, l = .35 + Math.random() * .35; P.push({x, y, vx: Math.cos(d) * sp, vy: Math.sin(d) * sp, l, ml: l, s: 5 + Math.random() * 7, h: 25 + Math.random() * 30, t: 'f'}) } }
function explode(x, y) { S.flash = 1; S.shake = 1; rings.push({x, y, r: 10, l: 1});
  for (let i = 0; i < 160; i++) { const a = Math.random() * 6.3, sp = 60 + Math.pow(Math.random(), 2) * 520, l = .6 + Math.random() * .9; P.push({x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l, ml: l, s: 3 + Math.random() * 9, h: 10 + Math.random() * 45, t: 'f', g: 160}) }
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.3, sp = 20 + Math.random() * 90; P.push({x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, l: 1.6, ml: 1.6, s: 16 + Math.random() * 26, t: 's'}) } }
function coins(x, y) { for (let i = 0; i < 26; i++) { const l = 1 + Math.random() * .6; P.push({x, y, vx: (Math.random() - .5) * 420, vy: -250 - Math.random() * 400, l, ml: l, s: 6 + Math.random() * 4, t: 'c', g: 900}) } }
const setT = (el, v) => { if (el.textContent !== v) el.textContent = v };

function draw(dt) {
  g.save(); if (S.shake > 0) { if (!RM) g.translate((Math.random() - .5) * 14 * S.shake, (Math.random() - .5) * 14 * S.shake); S.shake = Math.max(0, S.shake - dt * 2.2) }
  let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#090336'); gr.addColorStop(.55, '#2a0c6b'); gr.addColorStop(1, '#701f98'); g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
  const spd = S.phase === 'fly' ? 1 + S.m * .35 : S.phase === 'wait' ? .6 : .1; S.scroll += dt * spd * 18;
  g.fillStyle = '#fff'; stars.forEach(s => { g.globalAlpha = .35 + .65 * Math.abs(Math.sin(T * .001 * s.f + s.p)); g.fillRect(s.x * W, s.y * H * .7, s.r, s.r) }); g.globalAlpha = 1;
  clouds.forEach(c => { c.x -= dt * c.v * spd; if (c.x < -.3) c.x = 1.3; const x = c.x * W, y = c.y * H, r = c.r * W, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c.c + '.45)'); q.addColorStop(1, c.c + '0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) });
  layers.forEach(L => { const o = (S.scroll * L.sp) % L.img.width, y = H - L.img.height - 2; g.drawImage(L.img, -o, y); g.drawImage(L.img, L.img.width - o, y) });

  const Lx = 14, Rx = W * .8, B = H - 26, Tp = H * .2, tMax = Math.max(8, S.t * 1.15), mMax = Math.max(5, S.m * 1.18);
  const X = t => Lx + t / tMax * (Rx - Lx), Y = m => B - (m - 1) / (mMax - 1) * (B - Tp);
  let lv = [1, 2, 3, 4, 5]; if (mMax > 5.5) { const st = [2, 5, 10, 20, 50, 100].find(k => mMax / k <= 5) || 100; lv = [1]; for (let v = st; v <= mMax; v += st) lv.push(v) }
  g.font = '700 13px "BD",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lv.forEach(l => { const y = Y(l); g.strokeStyle = 'rgba(160,120,255,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    g.fillStyle = 'rgba(30,14,90,.85)'; g.strokeStyle = '#5d38d6'; g.beginPath(); g.roundRect(W - 58, y - 12, 52, 24, 8); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillText(l.toFixed(2) + 'x', W - 32, y + 1) });
  g.strokeStyle = '#ff8a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, B); g.lineTo(W - 62, B); g.stroke();

  let a = -.35;
  if (S.phase === 'wait') { rx = Lx + 90 * Math.max(.6, Math.min(1.1, W / 620)); ry = B - 36 + Math.sin(T * .004) * 4; a = -.25 }
  else { const pts = [], N = 48, tt = S.phase === 'crash' ? Math.log(Math.max(1.0001, S.m)) / S.k : S.t; for (let i = 0; i <= N; i++) { const t = tt * i / N; pts.push([X(t), Y(Math.exp(S.k * t))]) }
    const e = pts[N], p0 = pts[Math.max(0, N - 5)]; rx = e[0]; ry = e[1]; a = Math.max(-1.1, Math.min(.1, Math.atan2(e[1] - p0[1], e[0] - p0[0]) || -.3));
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,110,0,.25)'; g.lineWidth = 14; g.stroke(); g.strokeStyle = 'rgba(255,170,30,.75)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#fff3b0'; g.lineWidth = 2.5; g.stroke();
    g.lineTo(e[0], B); g.lineTo(pts[0][0], B); g.closePath(); const f = g.createLinearGradient(0, Tp, 0, B); f.addColorStop(0, 'rgba(255,150,40,.22)'); f.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = f; g.fill() }
  const sc = Math.max(.6, Math.min(1.1, W / 620));
  if (S.phase !== 'crash') { const fx = rx + Math.cos(a) * -74 * sc, fy = ry + Math.sin(a) * -74 * sc; fire(fx, fy, a, S.phase === 'fly' ? (RM ? 1 : 4) : 1); if (Math.random() < .5) P.push({x: fx, y: fy, vx: Math.cos(a + 3.14) * 320, vy: Math.sin(a + 3.14) * 320 + (Math.random() - .5) * 160, l: .5, ml: .5, s: 1.6, h: 50, t: 'f', g: 300}); drawRocket(rx, ry, a, sc, T * .001) }

  if (P.length > 700) P.splice(0, P.length - 700);
  P = P.filter(p => (p.l -= dt) > 0);
  P.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; const k = p.l / p.ml;
    if (p.t === 'f') { g.globalCompositeOperation = 'lighter'; g.fillStyle = `hsla(${p.h * k + 5},100%,${45 + k * 25}%,${k * .8})`; g.beginPath(); g.arc(p.x, p.y, p.s * (.3 + k), 0, 6.3); g.fill() }
    else if (p.t === 's') { g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(70,35,120,${k * .35})`; g.beginPath(); g.arc(p.x, p.y, p.s * (2 - k), 0, 6.3); g.fill() }
    else { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ffcc1a'; g.strokeStyle = '#b87400'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(p.x, p.y, p.s * Math.abs(Math.cos(p.l * 10)) + 1, p.s, 0, 0, 6.3); g.fill(); g.stroke() } });
  g.globalCompositeOperation = 'source-over';
  rings = rings.filter(r => (r.l -= dt * 1.4) > 0); rings.forEach(r => { r.r += dt * W * 1.1; g.strokeStyle = `rgba(255,200,120,${r.l})`; g.lineWidth = 8 * r.l; g.beginPath(); g.arc(r.x, r.y, r.r, 0, 6.3); g.stroke() });
  if (S.flash > 0) { g.fillStyle = `rgba(255,220,150,${S.flash * .55})`; g.fillRect(-20, -20, W + 40, H + 40); S.flash -= dt * 2.5 }
  g.restore();

  const mu = $('#mult'), sb = $('#sub');
  if (!S.ready) { mu.className = 'small'; setT(mu, 'Connecting…'); setT(sb, ''); sb.className = '' }
  else if (S.phase === 'wait') { mu.className = 'small'; setT(mu, 'Next round in ' + Math.ceil(S.wait) + 's'); setT(sb, S.placed ? 'Bet placed' : S.queued ? 'Bet queued for next round' : 'Place your bet'); sb.className = '' }
  else if (S.phase === 'fly') { mu.className = ''; setT(mu, S.m.toFixed(2) + 'x'); setT(sb, ''); sb.className = '' }
  else { mu.className = 'crash'; setT(mu, S.m.toFixed(2) + 'x'); setT(sb, 'CRASHED!'); sb.className = 'crash' } }

function step(dt) {
  if (S.phase === 'wait') S.wait = Math.max(0, (S.endsAt - Date.now()) / 1000);
  else if (S.phase === 'fly') {
    S.t = Math.max(0, (Date.now() - S.startedAt) / 1000); S.m = Math.min(100, Math.max(1, f2(Math.exp(S.k * S.t))));   // display only: the server prices every cash-out
    if (S.placed && !S.cashed) setT($('#bs'), fmt(S.stake * S.m) + ' ' + CUR);
    hum += dt; if (hum > .22) { hum = 0; if (S.sound) try { tone(90 + S.m * 45, .25, 'sawtooth', .012) } catch (e) {} } }
  if (S.dirty) { renderBets(); S.dirty = false } }

let last = performance.now();
function frame(now) { T = now; const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); draw(dt); requestAnimationFrame(frame) }
resize(); ui(); renderBets(); bind(); requestAnimationFrame(frame);
})();
