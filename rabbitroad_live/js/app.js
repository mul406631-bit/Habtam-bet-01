/* Rabbit Road — frontend only. Every outcome comes from window.RabbitAdapter. */
(function () {
  'use strict';
  const C = window.RABBIT_CONFIG, A = window.RabbitAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const H = 470; let W = 836, S = 1, DPR = 1, OX = 0, rotated = false;
  const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t, pick = a => a[Math.random() * a.length | 0];
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tg = (function () { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } })(), M = C.mults, HOST = A.host || null;
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const K = 'rabbitroad.';
  const st = { balance: C.startBalance, bet: Math.max(C.minBet, parseFloat(sget(K + 'bet', C.defaultBet)) || C.defaultBet), auto: parseFloat(sget(K + 'auto', C.defaultAuto)), haptic: sget(K + 'haptic', '1') !== '0', jp: 25000 };
  if (isNaN(st.auto)) st.auto = C.defaultAuto;
  const G = { state: 'idle', step: 0, paused: false, nextAt: 0, hop: null, cashQ: false, t0: 0, endAt: 0, shake: 0, flash: 0, flashC: '255,255,255', win: 0, carT: 1 };
  let shownBal = st.balance, camX = 0, camY = 0, lastT = performance.now(), particles = [], cars = [], flakes = [], dips = {};

  /* ---------- sprites ---------- */
  const IMG = {};['bunny', 'cabin', 'snowman', 'chest', 'coin', 'lantern', 'treeR', 'treeL'].forEach(n => { const i = new Image(); let tries = 0; i.onerror = () => { if (tries++ < 6) setTimeout(() => { i.src = 'assets/img/' + n + '.png?r=' + tries; }, 600 * tries); }; i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, w) {                                    // device-resolution mip copy -> crisp, no shimmer
    const im = IMG[name]; if (!im.complete || !im.naturalWidth) return null; const px = Math.max(8, Math.ceil(w * S * DPR / 8) * 8), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, cw = im.naturalWidth, ch = im.naturalHeight;
    while (cw / 2 >= px) { const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh; }
    return (cache[key] = src);
  }
  const soft = c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.45, 'rgba(' + c + ',.5)'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k; };
  const FS = ['255,250,200', '255,215,90', '255,150,40'].map(soft), WH = soft('255,255,255');
  const emit = o => { if (particles.length < 600) particles.push(o); };
  const asp = n => IMG[n].naturalHeight / IMG[n].naturalWidth;

  /* ---------- world layout (design px, y down) ---------- */
  const DX = 100, DY = 26, PY0 = 322, TH = Math.atan(DY / DX);
  const stepPos = i => [300 + i * DX, PY0 - i * DY];
  const roadC = wx => PY0 - (wx - 300) * DY / DX;
  const camTarget = k => [Math.max(0, k - 1) * DX, Math.max(0, k - 1) * DY];
  const toS = (wx, wy) => [wx - camX + OX, wy + camY];
  const CW = { suv: 118, plow: 132, truck: 112 };

  let bg = null, clouds = [];
  function fit() {
    const vw = innerWidth, vh = innerHeight; rotated = vh > vw * 1.05; const aw = rotated ? vh : vw, ah = rotated ? vw : vh;
    S = Math.min(ah / H, aw / 836); W = Math.min(Math.round(aw / S), 1100); OX = (W - 836) / 2;
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    if (rotated) stage.style.transform = 'translate(' + (vw - (vw - H * S) / 2) + 'px,' + ((vh - W * S) / 2) + 'px) rotate(90deg) scale(' + S + ')'; else stage.style.transform = 'translate(' + ((vw - W * S) / 2) + 'px,' + ((vh - H * S) / 2) + 'px) scale(' + S + ')';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const g = bg.getContext('2d'); g.scale(S * DPR, S * DPR);
    const sky = g.createLinearGradient(0, 0, 0, 250); sky.addColorStop(0, '#5f9ae8'); sky.addColorStop(.5, '#a9cdf8'); sky.addColorStop(1, '#e6f1ff'); g.fillStyle = sky; g.fillRect(0, 0, W, 260);
    const sun = g.createRadialGradient(W * .8, 100, 0, W * .8, 100, 240); sun.addColorStop(0, 'rgba(255,245,210,.6)'); sun.addColorStop(1, 'rgba(255,245,210,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, 260);
    [['#c4d8f2', '#e4eefb', 205, 70, .006, 1], ['#a9c3e8', '#d6e5f8', 225, 48, .009, 3]].forEach(([c1, c2, y, a, f, ph]) => { const lg = g.createLinearGradient(0, y - a, 0, y + 30); lg.addColorStop(0, c2); lg.addColorStop(1, c1); g.fillStyle = lg; g.beginPath(); g.moveTo(0, 260); for (let x = 0; x <= W; x += 6) { const v = Math.abs(Math.sin(x * f + ph)) * .7 + Math.abs(Math.sin(x * f * 2.3 + ph * 2)) * .3; g.lineTo(x, y - v * a); } g.lineTo(W, 260); g.fill(); });
    const gr = g.createLinearGradient(0, 228, 0, H); gr.addColorStop(0, '#f6faff'); gr.addColorStop(.5, '#dce9f9'); gr.addColorStop(1, '#bcd0ec'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= W; x += 10) g.lineTo(x, 232 + Math.sin(x * .011) * 5 + Math.sin(x * .031) * 2); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    clouds = Array.from({ length: 5 }, () => ({ x: rnd(0, W), y: rnd(40, 130), s: rnd(.8, 1.4), v: rnd(2, 5), spr: mkCloud() }));
    flakes = Array.from({ length: 110 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(.8, 2.6), v: 0, ph: rnd(0, 6.3) })); flakes.forEach(f => { f.v = 24 + f.r * 14; });
  }
  function mkCloud() { const c = document.createElement('canvas'); c.width = 160; c.height = 60; const g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 25 + i * 14 + rnd(-4, 4), r = 14 + Math.sin(i / 8 * Math.PI) * 10, y = 36 - r * .3; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.7, 'rgba(240,246,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return c; }

  /* ---------- rabbit state ---------- */
  const hen = { x: 300, y: PY0, sx: 1, sy: 1, rot: 0, a: 1, vis: true, vx: 0, vy: 0, spin: 0 };
  const BW = 84;
  function enter() { G.state = 'enter'; G.t0 = performance.now(); hen.a = 1; hen.vis = true; hen.vx = hen.vy = hen.spin = 0; dips = {}; }
  function puff(x, y, n, sp) { for (let i = 0; i < n; i++) emit({ k: 'w', x: x + rnd(-24, 24), y: y + rnd(-4, 4), vx: rnd(-sp, sp), vy: rnd(-sp * .5, -6), life: rnd(.4, .85), age: 0, r: rnd(7, 15) }); for (let i = 0; i < n; i++) emit({ k: 'h', x: x + rnd(-14, 14), y: y - 4, vx: rnd(-sp, sp), vy: rnd(-sp * 1.4, -sp * .4), life: rnd(.4, .8), age: 0, r: rnd(1.4, 3) }); }

  /* ---------- vehicles ---------- */
  function spawnAmbient(first) {
    const dir = Math.random() < .5 ? -1 : 1, wl = camX - OX, x = first ? wl + rnd(80, W - 80) : (dir < 0 ? wl + W + 130 : wl - 130);
    cars.push({ k: 'amb', n: pick(['suv', 'plow', 'truck']), x, mv: dir, v: rnd(55, 105), lane: -16, ph: rnd(0, 6) });
  }
  function spawnKill(i, tArr) {
    const mv = Math.random() < .5 ? -1 : 1, p = stepPos(i); cars.push({ k: 'kill', n: pick(['suv', 'plow', 'truck']), tx: p[0], mv, v: 600, tArr, lane: 36, ph: 0 }); G.kill = cars[cars.length - 1];
    setTimeout(() => { if (G.state === 'hop') Sfx.honk(); }, 160);
  }
  const carX = (c, now) => c.k === 'kill' ? c.tx + c.mv * c.v * (now - c.tArr) / 1000 : c.x;

  /* ---------- update ---------- */
  function update(dt, now) {
    const t = now / 1000, [tx, ty] = camTarget(G.step); camX += (tx - camX) * Math.min(1, dt * 3.2); camY += (ty - camY) * Math.min(1, dt * 3.2);
    G.shake = Math.max(0, G.shake - dt * 2.4); G.flash = Math.max(0, G.flash - dt * 2.2);
    for (const k in dips) { dips[k] = Math.max(0, dips[k] - dt * 3.5); if (!dips[k]) delete dips[k]; }
    const base = stepPos(G.step);
    if (G.state === 'enter') {
      const u = Math.min(1, (now - G.t0) / 700), e = u * u; hen.x = base[0]; hen.y = lerp(base[1] - 260, base[1], e); hen.sx = 1; hen.sy = 1; hen.rot = (1 - u) * 14;
      if (u >= 1) { G.state = 'idle'; Sfx.land(); puff(hen.x, hen.y, 8, 90); dips[G.step] = 1; hen.sy = .8; hen.sx = 1.15; }
    } else if (G.state === 'hop') {
      const h = G.hop, u = Math.min(1, (now - h.t0) / 620), a = stepPos(h.from), b = stepPos(h.from + 1), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
      hen.x = lerp(a[0], b[0], u); hen.y = lerp(a[1], b[1], u) - Math.sin(Math.PI * u) * 62; hen.rot = lerp(-12, 12, e); const sq = u < .12 ? .84 + u * 1.3 : 1 + .1 * Math.sin(Math.PI * u); hen.sy = sq; hen.sx = 2 - sq - .06;
      if (u >= 1) landed();
    } else if (G.state === 'dead') {
      const u = (now - G.t0) / 1000; hen.vy += 1250 * dt; hen.x += hen.vx * dt; hen.y += hen.vy * dt; hen.rot += hen.spin * dt; hen.sx = hen.sy = 1;
      if (hen.y > G.gy && hen.vy > 0) { hen.y = G.gy; hen.vy *= -.32; hen.vx *= .55; hen.spin *= .5; if (Math.abs(hen.vy) > 60) { puff(hen.x, hen.y, 7, 110); Sfx.land(); } else hen.vy = 0; }
      if (u > 1.1) hen.a = Math.max(0, 1 - (u - 1.1) * 1.4);
      if (now > G.endAt) reset();
    } else if (G.state === 'won') {
      hen.x = base[0]; hen.y = base[1] - Math.abs(Math.sin((now - G.t0) / 190)) * 26; hen.rot = Math.sin((now - G.t0) / 190) * 8; hen.sy = 1; hen.sx = 1;
      if (now > G.endAt) reset();
    } else {   // idle / wait : breathing bob, ears of the sprite sway via rotation
      const bob = Math.abs(Math.sin(t * 3.2)); hen.x = base[0]; hen.y = base[1] - bob * 5; hen.rot = Math.sin(t * 1.8) * 3 - 3; hen.sy = lerp(hen.sy, 1 - (1 - bob) * .035, .3); hen.sx = lerp(hen.sx, 1, .3);
    }
    // traffic
    G.carT -= dt; const amb = cars.filter(c => c.k === 'amb').length; if (G.carT <= 0 && amb < 3) { spawnAmbient(false); G.carT = rnd(1.8, 4); }
    const wl = camX - OX;
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.k === 'amb') { c.x += c.mv * c.v * dt; if (c.x < wl - 320 || c.x > wl + W + 320) cars.splice(i, 1); else if (Math.random() < dt * 5) emit({ k: 'w', x: c.x - c.mv * 58, y: roadC(c.x) + c.lane + camY - 20 - camY, vx: -c.mv * 14, vy: -14, life: .9, age: 0, r: 6 }); } else if (now > c.tArr + 2500) { cars.splice(i, 1); if (G.kill === c) G.kill = null; } }
    for (const f of flakes) { f.y += f.v * dt; f.x += Math.sin(t * .9 + f.ph) * 12 * dt - 8 * dt; if (f.y > H + 4) { f.y = -4; f.x = rnd(0, W); } if (f.x < -4) f.x = W + 4; }
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } if (p.k === 'c' || p.k === 'h') p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'c') p.rot += p.vr * dt; }
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 160) c.x = -170; }
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; $('balance').textContent = fmt(shownBal); }
  }

  /* ---------- game flow ---------- */
  function startHop() {
    G.state = 'pending'; A.step().then(res => {
      const t0 = performance.now(); G.hop = { t0, from: G.step, res }; G.state = 'hop'; Sfx.hop(); buzz(15); const p = stepPos(G.step); puff(p[0], p[1], 6, 80); dips[G.step] = .8;
      if (!res.safe) spawnKill(G.step + 1, t0 + 620);
    }).catch(e => { if (e && e.message === 'closed') { toast('This round is no longer active', true); G.hop = null; G.step = 0; hudKey = ''; reset(); return; } toast((e && e.message) || 'Connection problem', true); G.state = 'wait'; G.nextAt = performance.now() + 800; });
  }
  function landed() {
    const h = G.hop, res = h.res, to = stepPos(h.from + 1);
    if (res.safe) {
      G.step = res.step; hen.x = to[0]; hen.y = to[1]; hen.sy = .8; hen.sx = 1.14; Sfx.land(); puff(to[0], to[1], 10, 100); dips[res.step] = 1; G.shake = .2; buzz(20);
      if (res.cashed) return finishWin(res.cashed, res.final ? 'JACKPOT' : 'AUTO');
      G.state = 'wait'; G.nextAt = 0; status('Jump again or <b class="g">Cash Out</b>'); updateHud(); if (G.cashQ) { G.cashQ = false; doCash(); }
    } else {
      const mv = G.kill ? G.kill.mv : -1; G.step = h.from + 1; G.dpos = [to[0], to[1]]; G.gy = to[1] + 30; G.state = 'dead'; G.t0 = performance.now(); G.endAt = G.t0 + 2600;
      hen.vx = mv * 330; hen.vy = -430; hen.spin = mv * 620; G.shake = 1; G.flash = .8; G.flashC = '255,255,255'; Sfx.crash(); buzz(90);
      for (let i = 0; i < 18; i++) emit({ k: 'f', x: to[0] + rnd(-14, 14), y: to[1] - 30 + rnd(-18, 18), vx: rnd(-160, 160), vy: rnd(-200, 80), life: rnd(.25, .5), age: 0, r: rnd(8, 16) });
      puff(to[0], to[1] - 8, 16, 190);
      pop('-' + fmt(res.bet) + ' ETB', 'Hit by a car!', true); status('Crashed! <b class="r">-' + fmt(res.bet) + '</b>'); logRound(); updateHud();
    }
  }
  function finishWin(c, why) {
    G.win = c.win; G.state = 'won'; G.t0 = performance.now(); G.endAt = G.t0 + (why === 'JACKPOT' ? 4200 : 2600); G.flash = .5; G.flashC = '255,225,110'; Sfx.cash(); if (why === 'JACKPOT') Sfx.win(); buzz(40);
    const b = stepPos(G.step); for (let i = 0; i < (why === 'JACKPOT' ? 60 : 32); i++) emit({ k: 'c', x: b[0] + rnd(-15, 15), y: b[1] - 50, vx: rnd(-190, 190), vy: rnd(-420, -160), life: rnd(1.1, 1.9), age: 0, r: rnd(9, 14), rot: rnd(0, 6), vr: rnd(-9, 9) });
    for (let i = 0; i < 10; i++) setTimeout(() => Sfx.coin(i), i * 70);
    pop('+' + fmt(c.win) + ' ETB', (why === 'JACKPOT' ? 'MAX WIN! ' : why === 'AUTO' ? 'Auto Stop · ' : '') + c.multiplier.toFixed(2) + 'x'); status('Cashed out <b class="g">' + c.multiplier.toFixed(2) + 'x</b> · +' + fmt(c.win)); logRound(); updateHud();
  }
  function reset() { G.step = 0; G.paused = false; G.cashQ = false; G.hop = null; enter(); status(''); updateHud(); }
  async function doCash() {
    if (G.state === 'hop' || G.state === 'pending') { G.cashQ = true; return; } if (G.state !== 'wait' || G.step < 1) return;
    try { const c = await A.cashOut(); finishWin(c, ''); } catch (e) { Sfx.error(); toast((e && e.message) || 'Cash out failed', true); }
  }
  async function doPlay() {
    Sfx.unlock(); if (G.state !== 'idle') return;
    if (st.bet > st.balance) { Sfx.error(); toast('Not enough balance — tap your wallet to deposit', true); return; }
    try { await A.placeBet(st.bet, st.auto); } catch (e) { Sfx.error(); toast(e.message === 'insufficient' ? 'Not enough balance' : (e.message || 'Bet failed'), true); return; }
    Sfx.bet(); buzz(20); G.step = 0; G.paused = false; G.state = 'wait'; G.nextAt = performance.now() + 700; $('pop').innerHTML = ''; status('Tap <b>JUMP</b> to hop to the next pad'); updateHud();
  }
  $('cashBtn').onclick = () => { if (G.state === 'idle') doPlay(); else doCash(); };
  function jump() { if (G.state !== 'wait') return; Sfx.unlock(); Sfx.click(); startHop(); status(''); }
  $('stopBtn').onclick = jump; cv.addEventListener('pointerdown', () => { if (G.state === 'wait') jump(); }); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); jump(); } });

  /* ---------- drawing ---------- */
  function spr(name, x, y, w, h) { const s = pre(name, w); if (s) ctx.drawImage(s, x, y, w, h); }
  function tile(k, per, fn) { const o = OX - camX * k; for (let n = Math.floor((-o - 300) / per); n <= Math.ceil((W - o + 100) / per); n++) fn(n * per + o); }
  function drawScenery() {
    const kY = k => camY * k;
    tile(.18, 760, o => { for (const [wx, w, dy] of [[40, 40, 0], [150, 30, 4], [300, 46, -2], [470, 34, 3], [620, 42, 0]]) spr('treeR', wx + o, 246 + dy + kY(.18) - w * 1.5, w, w * asp('treeR')); });
    tile(.32, 1300, o => { spr('cabin', 560 + o, 264 + kY(.32) - 150 * asp('cabin'), 150, 150 * asp('cabin')); spr('snowman', 780 + o, 268 + kY(.32) - 64 * asp('snowman'), 64, 64 * asp('snowman')); spr('treeL', 450 + o, 266 + kY(.32) - 80 * asp('treeL'), 80, 80 * asp('treeL')); spr('treeR', 905 + o, 268 + kY(.32) - 92 * asp('treeR'), 92, 92 * asp('treeR')); spr('treeR', 1010 + o, 264 + kY(.32) - 62 * asp('treeR'), 62, 62 * asp('treeR')); });
  }
  function bankPath(off, amp, ph) { ctx.beginPath(); const wl = camX - OX; let first = true; for (let sx = -40; sx <= W + 40; sx += 20) { const wx = sx + wl, y = roadC(wx) + off + camY + Math.sin(wx * .035 + ph) * amp; first ? ctx.moveTo(sx, y) : ctx.lineTo(sx, y); first = false; } }
  function drawRoad() {
    const wl = camX - OX, yc = sx => roadC(sx + wl) + camY, A0 = -70, A1 = 54;
    // snow banks (back)
    ctx.fillStyle = '#eef5ff'; bankPath(A0 - 6, 3, 1); for (let sx = W + 40; sx >= -40; sx -= 20) ctx.lineTo(sx, yc(sx) + A0 + 6); ctx.fill();
    // asphalt / icy road
    const g = ctx.createLinearGradient(0, 160, 0, H); g.addColorStop(0, '#9fb4d2'); g.addColorStop(1, '#6f86ad'); ctx.fillStyle = g; ctx.beginPath(); for (let sx = -40; sx <= W + 40; sx += 20) sx < 0 ? ctx.moveTo(sx, yc(sx) + A0) : ctx.lineTo(sx, yc(sx) + A0); for (let sx = W + 40; sx >= -40; sx -= 20) ctx.lineTo(sx, yc(sx) + A1); ctx.fill();
    // tire tracks + dashed centre line
    ctx.strokeStyle = 'rgba(40,60,100,.22)'; ctx.lineWidth = 5; for (const off of [-20, 30]) { ctx.beginPath(); for (let sx = -40; sx <= W + 40; sx += 20) sx < 0 ? ctx.moveTo(sx, yc(sx) + off) : ctx.lineTo(sx, yc(sx) + off); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.setLineDash([22, 26]); ctx.lineDashOffset = -((OX - camX) % 48); ctx.beginPath(); for (let sx = -40; sx <= W + 40; sx += 20) sx < 0 ? ctx.moveTo(sx, yc(sx) + 6) : ctx.lineTo(sx, yc(sx) + 6); ctx.stroke(); ctx.setLineDash([]);
    // front bank
    ctx.fillStyle = '#f4f9ff'; bankPath(A1 - 2, 4, 3); for (let sx = W + 40; sx >= -40; sx -= 20) ctx.lineTo(sx, yc(sx) + A1 + 40); ctx.fill();
    ctx.strokeStyle = 'rgba(170,200,240,.8)'; ctx.lineWidth = 2; bankPath(A1 - 2, 4, 3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; bankPath(A0 - 4, 3, 1); ctx.stroke();
    // lanterns + pines along the far edge
    const start = Math.floor((wl - 150) / 150), end = Math.ceil((wl + W + 150) / 150), glows = [];
    for (let n = start; n <= end; n++) { const wx = n * 150, sx = wx - wl, by = roadC(wx) + A0 - 4 + camY; if (n % 2 === 0) { const w = 38, h = w * asp('lantern'); spr('lantern', sx - w / 2, by - h, w, h); glows.push([sx - w * .12, by - h * .55]); } else { const w = 74 + (n * 7 % 3) * 8, h = w * asp('treeR'); spr('treeR', sx - w / 2, by - h + 8, w, h); } }
    ctx.globalCompositeOperation = 'lighter'; for (const [x, y] of glows) { const r = 44 + Math.sin(performance.now() / 400 + x) * 3, gg = ctx.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, 'rgba(255,190,80,.5)'); gg.addColorStop(1, 'rgba(255,150,40,0)'); ctx.fillStyle = gg; ctx.fillRect(x - r, y - r, r * 2, r * 2); } ctx.globalCompositeOperation = 'source-over';
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const PAL = { suv: ['#ff6a55', '#d8261c', '#7e0e0a'], truck: ['#ffb54a', '#ee7d18', '#9a4608'], plow: ['#ffe866', '#f2bb12', '#a67506'] }, BASE = { suv: 120, truck: 124, plow: 138 }, WX = { suv: [-36, 37], truck: [-38, 40], plow: [-33, 40] };
  function vgrad(g, y0, y1, p) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, p[0]); gr.addColorStop(.45, p[1]); gr.addColorStop(1, p[2]); return gr; }
  function wheel(g, x, ang) {
    g.fillStyle = '#10141c'; g.beginPath(); g.arc(x, -11, 11.5, 0, 7); g.fill(); g.fillStyle = '#2a303c'; g.beginPath(); g.arc(x, -11, 9.6, 0, 7); g.fill();
    g.save(); g.translate(x, -11); g.rotate(ang); const rg = g.createRadialGradient(0, 0, 1, 0, 0, 7); rg.addColorStop(0, '#f2f5fa'); rg.addColorStop(1, '#8a94a6'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.strokeStyle = '#4a5262'; g.lineWidth = 1.6; for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.moveTo(1.5, 0); g.lineTo(6.5, 0); g.stroke(); } g.fillStyle = '#c8d0dc'; g.beginPath(); g.arc(0, 0, 1.8, 0, 7); g.fill(); g.restore();
  }
  function vehicle(g, type, odo, now, c) {
    const P = PAL[type], ang = -odo / 11.5, bob = c.k === 'amb' ? Math.sin(now / 1000 * 11 + c.ph) * .6 : 0, glass = (() => { const gr = g.createLinearGradient(0, -54, 0, -34); gr.addColorStop(0, '#d6ecff'); gr.addColorStop(1, '#4a78b0'); return gr; })();
    g.fillStyle = '#0a0d14'; for (const x of WX[type]) { g.beginPath(); g.arc(x, -11, 14, Math.PI, 0); g.fill(); }
    g.save(); g.translate(0, bob);
    if (type === 'suv') {
      g.fillStyle = vgrad(g, -34, -8, P); rr(g, -58, -34, 116, 25, 8); g.fill();
      g.beginPath(); g.moveTo(-32, -34); g.lineTo(-23, -55); g.lineTo(29, -55); g.lineTo(42, -34); g.closePath(); g.fillStyle = vgrad(g, -55, -34, P); g.fill();
      g.fillStyle = glass; g.beginPath(); g.moveTo(-27, -37); g.lineTo(-20, -51); g.lineTo(-2, -51); g.lineTo(-2, -37); g.closePath(); g.fill(); g.beginPath(); g.moveTo(2, -37); g.lineTo(2, -51); g.lineTo(27, -51); g.lineTo(36, -37); g.closePath(); g.fill();
      g.fillStyle = '#e9f2ff'; rr(g, -22, -58, 50, 4, 2); g.fill(); g.fillStyle = '#26303c'; g.fillRect(-18, -59.5, 42, 2);
    } else {
      g.fillStyle = vgrad(g, -34, -8, P); rr(g, -60, -33, 120, 24, 6); g.fill();
      g.beginPath(); g.moveTo(-44, -33); g.lineTo(-33, -56); g.lineTo(-4, -56); g.lineTo(3, -33); g.closePath(); g.fillStyle = vgrad(g, -56, -33, P); g.fill();
      g.fillStyle = glass; g.beginPath(); g.moveTo(-39, -36); g.lineTo(-31, -52); g.lineTo(-7, -52); g.lineTo(-2, -36); g.closePath(); g.fill();
      g.fillStyle = '#e9f2ff'; rr(g, -33, -59, 26, 4, 2); g.fill();
      g.fillStyle = type === 'plow' ? '#6d4a08' : '#5b2c06'; rr(g, 6, -44, 54, 11, 3); g.fill(); g.fillStyle = '#f4f9ff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(14 + i * 9, -44, 5, Math.PI, 0); g.fill(); }
      if (type === 'plow') {
        const bl = g.createLinearGradient(-76, 0, -56, 0); bl.addColorStop(0, '#ffd23a'); bl.addColorStop(1, '#c58a08'); g.fillStyle = bl; g.beginPath(); g.moveTo(-78, -42); g.lineTo(-60, -34); g.lineTo(-56, -8); g.lineTo(-76, -6); g.closePath(); g.fill(); g.strokeStyle = '#6a4806'; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = 'rgba(70,40,0,.55)'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-76 + i * 0, -36 + i * 10); g.lineTo(-58, -30 + i * 8); g.stroke(); }
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-70, -43, 9, 3.5, 0, 0, 7); g.fill();
        const on = Math.sin(now / 130) > 0; g.fillStyle = on ? '#ffb000' : '#a35a00'; rr(g, -26, -63, 12, 6, 3); g.fill(); if (on) { g.globalCompositeOperation = 'lighter'; const gg = g.createRadialGradient(-20, -60, 0, -20, -60, 26); gg.addColorStop(0, 'rgba(255,170,0,.7)'); gg.addColorStop(1, 'rgba(255,140,0,0)'); g.fillStyle = gg; g.fillRect(-46, -86, 52, 52); g.globalCompositeOperation = 'source-over'; }
      }
    }
    const fx = type === 'plow' ? -57 : -58;
    g.fillStyle = '#2a303c'; rr(g, fx - 3, -17, 9, 8, 2); g.fill(); rr(g, 51, -17, 9, 8, 2); g.fill();
    g.fillStyle = '#fff4c0'; g.beginPath(); g.ellipse(fx + 3, -26, 4.5, 3.4, 0, 0, 7); g.fill(); g.fillStyle = '#ff2a1a'; rr(g, 55, -30, 5, 7, 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-2, -33); g.lineTo(-2, -12); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, -50, -31, 98, 3, 1.5); g.fill();
    g.restore();
    for (const x of WX[type]) wheel(g, x, ang);
    g.globalCompositeOperation = 'lighter'; const bm = g.createLinearGradient(fx, 0, fx - 110, 0); bm.addColorStop(0, 'rgba(255,240,170,.38)'); bm.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = bm; g.beginPath(); g.moveTo(fx, -28); g.lineTo(fx - 110, -42); g.lineTo(fx - 110, -4); g.lineTo(fx, -22); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  function drawCar(c, now) {
    const wx = carX(c, now), sx = wx - camX + OX; if (sx < -160 || sx > W + 160) return; const w = CW[c.n], sc = w / BASE[c.n], sy = roadC(wx) + c.lane + camY;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-TH * .6); ctx.fillStyle = 'rgba(10,30,70,.3)'; ctx.beginPath(); ctx.ellipse(0, -1, w * .5, 7, 0, 0, 7); ctx.fill(); if (c.mv > 0) ctx.scale(-1, 1); ctx.scale(sc, sc); vehicle(ctx, c.n, c.mv * wx, now, c); ctx.restore();
  }
  const lab = m => 'x' + parseFloat(m.toFixed(2));
  function drawPad(cx, cy, label, kind, t, i) {
    const w = 92, h = 34, th = 9, dip = (dips[i] || 0) * 4; cy += dip; ctx.save(); ctx.fillStyle = 'rgba(10,30,80,.28)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + th + 4, w * .52, h * .5, 0, 0, 7); ctx.fill();
    if (kind === 'next') { ctx.globalCompositeOperation = 'lighter'; const r = 70 + Math.sin(t * 5) * 6, gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); gg.addColorStop(0, 'rgba(255,215,90,.55)'); gg.addColorStop(1, 'rgba(255,190,40,0)'); ctx.fillStyle = gg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; }
    ctx.fillStyle = '#9c5a0a'; ctx.beginPath(); ctx.ellipse(cx, cy + th, w / 2, h / 2, 0, 0, 7); ctx.fill(); ctx.fillRect(cx - w / 2, cy, w, th);
    const sg = ctx.createLinearGradient(0, cy, 0, cy + th + h / 2); sg.addColorStop(0, '#e0a020'); sg.addColorStop(1, '#8a4c08'); ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(cx, cy + th, w / 2 - .5, h / 2 - .5, 0, 0, Math.PI); ctx.lineTo(cx - w / 2 + .5, cy); ctx.lineTo(cx + w / 2 - .5, cy); ctx.fill();
    const tg2 = ctx.createRadialGradient(cx - 10, cy - 6, 2, cx, cy, w / 2); tg2.addColorStop(0, '#fff3a8'); tg2.addColorStop(.5, '#ffcb3a'); tg2.addColorStop(1, '#e08e12'); ctx.fillStyle = tg2; ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff6c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, w / 2 - 4, h / 2 - 3, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = '#a8640a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7); ctx.stroke();
    if (kind === 'done') { ctx.fillStyle = 'rgba(90,255,130,.28)'; ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff'; for (const [dx, dy, r] of [[-38, -9, 6], [-28, -13, 5], [30, -12, 5], [38, -6, 6], [-44, -2, 4]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy * .8, r, 0, 7); ctx.fill(); }
    if (label) { ctx.font = '900 21px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#8a4a00'; ctx.strokeText(label, cx, cy + 1); ctx.fillStyle = '#fff'; ctx.fillText(label, cx, cy + 1); }
    ctx.restore();
  }
  function draw(now) {
    const t = now / 1000; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    const sk = G.shake * 4 * S * DPR; ctx.setTransform(S * DPR, 0, 0, S * DPR, sk ? rnd(-sk, sk) : 0, sk ? rnd(-sk, sk) : 0);
    for (const c of clouds) ctx.drawImage(c.spr, c.x - 80, c.y, 160 * c.s, 60 * c.s);
    drawScenery(); drawRoad();
    for (const c of cars) if (c.k === 'amb') drawCar(c, now);
    // pads far -> near
    const wl = camX - OX;
    for (let i = M.length; i >= 0; i--) {
      const [wx, wy] = stepPos(i), [sx, sy] = toS(wx, wy); if (sx < -90 || sx > W + 90) continue;
      const kind = i === 0 ? 'idle' : i <= G.step ? 'done' : (i === G.step + 1 && G.state !== 'idle' && G.state !== 'enter' && G.state !== 'dead' && G.state !== 'won' ? 'next' : 'idle');
      drawPad(sx, sy, i === 0 ? '' : lab(M[i - 1]), kind, t, i);
      if (i === M.length) { const cw = 84, cs = pre('chest', cw), ch = cw * asp('chest'); ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(sx + 50, sy - 24, 0, sx + 50, sy - 24, 80); gg.addColorStop(0, 'rgba(255,220,90,' + (.4 + .15 * Math.sin(t * 4)) + ')'); gg.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = gg; ctx.fillRect(sx - 40, sy - 110, 180, 170); ctx.globalCompositeOperation = 'source-over'; if (cs) ctx.drawImage(cs, sx + 8, sy - ch + 16, cw, ch); }
    }
    ctx.globalCompositeOperation = 'source-over';
    // rabbit
    if (hen.vis && hen.a > 0) {
      const [hx, hy] = toS(hen.x, hen.y), s = pre('bunny', BW), h = BW * asp('bunny');
      if (s) {
        ctx.save(); ctx.globalAlpha = hen.a;
        if (G.state !== 'dead') { const gy = (G.state === 'hop' ? toS(0, lerp(stepPos(G.hop.from)[1], stepPos(G.hop.from + 1)[1], Math.min(1, (now - G.hop.t0) / 620)))[1] : hy), air = Math.max(0, gy - hy), hxs = hx; ctx.fillStyle = 'rgba(10,30,80,' + (.3 - Math.min(.2, air / 300)) + ')'; ctx.beginPath(); ctx.ellipse(hxs, gy + 2, 28 - air * .1, 7, 0, 0, 7); ctx.fill(); }
        ctx.translate(hx, hy); ctx.rotate(hen.rot * Math.PI / 180); ctx.scale(hen.sx, hen.sy); ctx.drawImage(s, -BW * .5, -h * .88, BW, h); ctx.restore(); ctx.globalAlpha = 1;
      }
    }
    for (const c of cars) if (c.k === 'kill') drawCar(c, now);
    // particles
    for (const p of particles) {
      const u = p.age / p.life;
      if (p.k === 'w') { ctx.globalAlpha = (1 - u) * .8; const r = p.r * (1 + u * 1.2); ctx.drawImage(WH, p.x - r + 0 - camX + OX, p.y - r + camY, r * 2, r * 2); }
      else if (p.k === 'h') { ctx.globalAlpha = 1 - u; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - camX + OX, p.y + camY, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) if (p.k === 'f') { const u = p.age / p.life, sp = FS[u < .3 ? 0 : u < .65 ? 1 : 2], r = p.r * (1.4 - u * .6); ctx.globalAlpha = (1 - u) * .85; ctx.drawImage(sp, p.x - r - camX + OX, p.y - r + camY, r * 2, r * 2); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const p of particles) if (p.k === 'c') { const u = p.age / p.life, cs = pre('coin', p.r * 2); if (cs) { ctx.save(); ctx.translate(p.x - camX + OX, p.y + camY); ctx.rotate(p.rot * .3); ctx.scale(1, Math.abs(Math.cos(p.rot)) * .8 + .2); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.drawImage(cs, -p.r, -p.r * asp('coin'), p.r * 2, p.r * 2 * asp('coin')); ctx.restore(); } }
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
    for (const f of flakes) { ctx.globalAlpha = .55 + f.r * .15; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (G.flash > 0) { ctx.fillStyle = 'rgba(' + G.flashC + ',' + (G.flash * .45).toFixed(3) + ')'; ctx.fillRect(-20, -20, W + 40, H + 40); }
  }

  /* ---------- HUD ---------- */
  let hudKey = '';
  function updateHud() {
    const live = (G.state === 'wait' || G.state === 'hop' || G.state === 'pending') && G.step >= 1, run = G.state === 'wait' || G.state === 'hop' || G.state === 'pending';
    const cb = $('cashBtn'), t = $('cashT'), s = $('cashS');
    if (G.state === 'idle' || G.state === 'enter') { t.textContent = 'Play'; s.textContent = 'Bet ' + fmt(st.bet) + ' ETB'; cb.classList.remove('dis', 'live'); if (G.state === 'enter') cb.classList.add('dis'); }
    else if (run) { t.textContent = 'Cash Out'; if (G.step >= 1) { const m = M[G.step - 1]; s.textContent = m.toFixed(2) + 'x → ' + fmt(st.betLocked * m) + ' ETB'; } else s.textContent = 'Tap Jump to start'; cb.classList.toggle('dis', !live); cb.classList.toggle('live', live); }
    else { t.textContent = G.state === 'won' ? 'Won!' : 'Hit'; s.textContent = G.state === 'won' ? '+' + fmt(G.win) + ' ETB' : '-' + fmt(st.betLocked) + ' ETB'; cb.classList.add('dis'); cb.classList.remove('live'); }
    const sb = $('stopBtn'); sb.classList.toggle('dis', G.state !== 'wait'); sb.classList.remove('go'); sb.classList.add('jump'); $('stopT').textContent = 'Jump';
    $('betPanel').classList.toggle('lock', run || G.state === 'dead' || G.state === 'won');
    const nx = M[Math.min(M.length - 1, G.step)]; $('nextM').textContent = nx.toFixed(2) + 'x';
    $('autoVal').textContent = st.auto ? st.auto.toFixed(2) + 'x' : 'Off'; $('betVal').textContent = fmt(st.bet);
    $('jpVal').textContent = fmt(st.bet * M[M.length - 1]); $('lvlMax').textContent = 'x' + (M[M.length - 1] >= 100 ? M[M.length - 1].toFixed(0) : M[M.length - 1].toFixed(1));
    document.querySelectorAll('#lvl [data-lv]').forEach(b => b.classList.toggle('on', b.dataset.lv === A.getLevel())); $('lvl').classList.toggle('lock', G.state !== 'idle');
  }
  const statusEl = $('status');
  function status(html) { if (!html) statusEl.classList.remove('on'); else { statusEl.innerHTML = html; statusEl.classList.add('on'); } }
  function pop(t, sm, lose) { const p = $('pop'); p.innerHTML = ''; const d = document.createElement('div'); if (lose) d.className = 'l'; d.innerHTML = t + (sm ? '<small>' + sm + '</small>' : ''); p.appendChild(d); }
  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 50 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function logRound() { /* history is stored by the adapter */ }

  /* bet controls */
  const clampBet = v => Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100));
  function setBet(v) { st.bet = clampBet(v); sset(K + 'bet', st.bet); updateHud(); }
  function stepBet(d) { const L = C.ladder; let i; if (d > 0) { i = L.findIndex(x => x > st.bet); if (i < 0) i = L.length - 1; } else { i = L.length - 1 - L.slice().reverse().findIndex(x => x < st.bet); if (i >= L.length) i = 0; } setBet(L[i]); }
  $('betMinus').onclick = () => { Sfx.click(); stepBet(-1); }; $('betPlus').onclick = () => { Sfx.click(); stepBet(1); }; $('betBox').onclick = () => { Sfx.click(); openBetModal(); };
  // lock the bet amount of the running round for the cash-out label
  const _pb = A.placeBet.bind(A); A.placeBet = async (a, b) => { const r = await _pb(a, b); st.betLocked = a; return r; }; st.betLocked = st.bet;

  /* ---------- recent wins (REAL: /wins/recent) ---------- */
  const prows = $('prows'); let WINS = [];
  const avOf = n => { let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0; return h % 8; };
  function renderWins() {
    prows.innerHTML = '';
    if (!WINS.length) { prows.innerHTML = '<div class="empty">No wins yet</div>'; return; }
    WINS.slice(0, 14).forEach((w, i) => { const d = document.createElement('div'); d.className = 'pr' + (i === 0 ? ' top' : ''); d.style.transform = 'translateY(' + (i * 27.2 + 3) + 'px)';
      d.innerHTML = '<span class="n">' + (i + 1) + '</span><img alt="" src="assets/img/av' + avOf(w.name) + '.png"><span class="nm"></span><b></b>';
      d.querySelector('.nm').textContent = w.name; d.querySelector('b').textContent = w.mult ? w.mult.toFixed(2) + 'x' : fmt(w.win); prows.appendChild(d); });
  }
  async function loadWins() { try { WINS = await A.getRecentWins(); } catch (e) { WINS = []; } renderWins(); }
  $('more').onclick = () => { Sfx.click(); const on = $('players').classList.toggle('more'); $('more').innerHTML = (on ? 'Show Less <u>&#9652;</u>' : 'Show More <u>&#9662;</u>'); };
  $('phead').onclick = () => { Sfx.click(); openRanking(); };

  /* ---------- modals / drawer / nav ---------- */
  const scrim = $('scrim'), drawer = $('drawer'), root = $('modalRoot');
  function setNav(n) { document.querySelectorAll('#nav [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === n)); }
  function closeDrawer() { drawer.classList.remove('on'); if (!root.children.length) scrim.classList.remove('on'); }
  function closeModal() { const m = root.firstChild; if (!m) return; m.classList.remove('on'); setTimeout(() => m.remove(), 230); scrim.classList.remove('on'); setNav('home'); }
  scrim.onclick = () => { closeDrawer(); closeModal(); };
  function modal(title, html, bind, nav) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<button class="x" aria-label="Close">✕</button><h2>' + title + '</h2>' + html; root.appendChild(m); scrim.classList.add('on'); drawer.classList.remove('on'); setNav(nav || 'home'); requestAnimationFrame(() => m.classList.add('on')); m.querySelector('.x').onclick = () => { Sfx.click(); closeModal(); }; if (bind) bind(m); return m; }
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); $('autoTag').textContent = st.auto ? st.auto.toFixed(2) + 'x' : 'Off'; }
  const openMenu = () => { refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); };
  $('menu').onclick = () => { Sfx.click(); openMenu(); };
  const inRound = () => G.state === 'wait' || G.state === 'hop' || G.state === 'pending';
  function exitTo(page) { if (inRound()) { toast('Cash out or finish the round first', true); return false; } if (HOST && HOST.exit) HOST.exit(page || 'lobby'); else toast('Open the lobby from the main app', true); return true; }
  function openDeposit() { if (inRound()) { toast('Cash out or finish the round first', true); return; } if (HOST && HOST.openWallet) HOST.openWallet(); else toast('Open the wallet from the main app', true); }
  $('wallet').onclick = () => { Sfx.click(); openDeposit(); };
  function openProfile() { const h = A.getHistory(), w = h.filter(x => x.win > 0).length; modal('My Profile', '<div style="text-align:center"><img src="assets/img/me.png" style="width:70px;height:70px;border-radius:50%;border:3px solid #2e75ff"></div><div class="big">' + fmt(st.balance) + ' ETB</div><div class="hrow"><span>Rounds (this session)</span><span>' + h.length + '</span></div><div class="hrow"><span>Cash-outs</span><span class="win">' + w + '</span></div><div class="hrow"><span>Crashed</span><span class="lose">' + (h.length - w) + '</span></div>'); }
  $('avatar').onclick = () => { Sfx.click(); openProfile(); };
  function openHistory() { const h = A.getHistory().slice().reverse(); modal('Round History', '<div class="body">' + (h.length ? h.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmt(b.bet) + ' ETB</small></span><span>' + (b.mult ? b.mult.toFixed(2) + 'x' : 'Hit @' + b.step) + '</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmt(b.bet)) + '</span></div>').join('') : '<p style="text-align:center">No rounds yet.</p>') + '</div>'); }
  async function openRanking() { let L = []; try { L = await A.getLeaderboard(); } catch (e) {} modal('Recent Wins', '<div class="body">' + L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + r.name + '</span><span>' + (r.mult ? r.mult.toFixed(2) + 'x' : '') + '</span><span class="win">' + fmt(r.win) + '</span></div>').join('') + (L.length ? '' : '<p style="text-align:center">No wins yet.</p>') + '</div>', null, 'ranking'); }
  function openRules() { modal('How to Play', '<div class="body"><p>1. Set your bet and press <b>Play</b>.</p><p>2. The bunny hops from golden pad to golden pad across the snowy road. Each safe pad raises the multiplier: ' + M.map(m => m.toFixed(2) + 'x').join(' → ') + '.</p><p>3. Press <b>Cash Out</b> any time you stand on a pad to take bet × multiplier.</p><p>4. If a car hits the bunny, the bet is lost. <b>Auto Stop</b> cashes out for you at the chosen multiplier. <b>Jump</b> (or tap the scene / press Space) hops to the next pad \u2014 you decide when. The <b>Risk</b> level (Easy / Medium / Hard) sets how likely each pad is safe: harder levels pay more. Every hop is decided by the server.</p></div>'); }
  function openAuto() { modal('Auto Stop', '<div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (st.auto === x ? ' sel' : '') + '" data-x="' + x + '">' + (x ? x.toFixed(2) + 'x' : 'Off') + '</button>').join('') + '</div>', m => { m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); st.auto = +b.dataset.x; sset(K + 'auto', st.auto); updateHud(); toast(st.auto ? 'Auto Stop at ' + st.auto.toFixed(2) + 'x' : 'Auto Stop off'); closeModal(); }); }); }
  function openBetModal() { if (G.state !== 'idle') { toast('Bet is locked during the round', true); return; } modal('Your Bet', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><div class="grid">' + [10, 50, 100, 500, 1000, 5000].map(v => '<button class="cc" data-v="' + v + '">' + v + '</button>').join('') + '</div><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { i.value = b.dataset.v; }); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
  $('autoBtn').onclick = () => { Sfx.click(); if (G.state !== 'idle') { toast('Auto Stop changes apply to the next round', true); } openAuto(); };
  $('jackpot').onclick = () => { Sfx.click(); modal('Max Win', '<div class="big">' + fmt(st.bet * M[M.length - 1]) + ' ETB</div><div class="body"><p style="text-align:center">Reach the treasure chest (<b>' + M[M.length - 1].toFixed(2) + 'x</b>) with a bet of ' + fmt(st.bet) + ' ETB on <b>' + A.getLevel() + '</b> risk.</p></div>'); };
  $('logo').onclick = () => { Sfx.click(); openRules(); }; $('brand').onclick = () => { Sfx.click(); exitTo('lobby'); };
  document.querySelectorAll('#nav [data-nav]').forEach(b => b.onclick = () => { Sfx.click(); closeDrawer(); const n = b.dataset.nav; if (n === 'home') { closeModal(); setNav('home'); exitTo('lobby'); } else if (n === 'games') exitTo('lobby'); else if (n === 'ranking') openRanking(); });
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset(K + 'haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'auto') openAuto(); else if (a === 'history') openHistory(); else if (a === 'ranking') openRanking(); else if (a === 'rules') openRules();
    else if (a === 'fullscreen') { closeDrawer(); fullscreen(); } else if (a === 'lobby') { closeDrawer(); exitTo('lobby'); }
  });
  A.on('balance', d => { st.balance = d.balance; });
  document.querySelectorAll('#lvl [data-lv]').forEach(b => b.onclick = () => { if (G.state !== 'idle') { toast('Risk can be changed between rounds', true); return; } Sfx.click(); A.setLevel(b.dataset.lv); hudKey = ''; updateHud(); });

  /* ---------- boot ---------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; try { update(dt, now); draw(now); } catch (e) { console.error(e); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } const k = G.state + G.step + G.paused; if (k !== hudKey) { hudKey = k; updateHud(); } requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); tg.setHeaderColor && tg.setHeaderColor('#071448'); tg.setBackgroundColor && tg.setBackgroundColor('#04103a'); } catch (e) {} }
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { for (const k in cache) delete cache[k]; fit(); }, 120); }); fit();
    const s = await A.getState(); st.balance = s.balance; shownBal = s.balance; $('balance').textContent = fmt(shownBal);
    loadWins(); setInterval(loadWins, 25000); A.on('settled', () => setTimeout(loadWins, 600));
    if (s.active && s.step >= 0) {
      st.betLocked = s.bet; st.bet = s.bet; A.setAuto(st.auto); G.step = s.step; G.state = 'wait'; G.paused = false; const b0 = stepPos(G.step); hen.x = b0[0]; hen.y = b0[1]; const ct = camTarget(G.step); camX = ct[0]; camY = ct[1];
      status('Round resumed - <b>Jump</b> or <b class="g">Cash Out</b>'); updateHud();
    } else { enter(); updateHud(); } document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true }); requestAnimationFrame(loop);
  }
  boot(); window.__RR = { st, G, hen, A };
})();
