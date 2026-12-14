/* Chicken Road (Tolo Birr) -- presentation only. EVERY outcome comes from window.ChickenAdapter -> real server round engine (key "chicken"). */
(function () {
  'use strict';
  const C = window.CHICKEN_CONFIG, A = window.ChickenAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const H = 470; let W = 836, S = 1, DPR = 1, OX = 0, rotated = false;
  const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tg = (function () { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } })(), M = C.mults, HOST = A.host || null;
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const K = 'chickenroad.';
  const st = { balance: C.startBalance, bet: Math.max(C.minBet, parseFloat(sget(K + 'bet', C.defaultBet)) || C.defaultBet), auto: parseFloat(sget(K + 'auto', C.defaultAuto)), haptic: sget(K + 'haptic', '1') !== '0', jp: 25000 };
  if (isNaN(st.auto)) st.auto = C.defaultAuto;
  const G = { state: 'idle', step: 0, paused: false, nextAt: 0, hop: null, cashQ: false, t0: 0, endAt: 0, sink: 0, sinkIdx: -1, shake: 0, flash: 0, flashC: '255,80,20', win: 0 };
  let shownBal = st.balance, camX = 0, camY = 0, lastT = performance.now(), particles = [];

  /* ---------- sprites ---------- */
  const IMG = {};['hen', 'pil1', 'pil2', 'pil3', 'pil4', 'pil5', 'barn', 'windmill', 'treeL', 'coin2', 'chest'].forEach(n => { const i = new Image(); let tries = 0; i.onerror = () => { if (tries++ < 6) setTimeout(() => { i.src = 'assets/img/' + n + '.png?r=' + tries; }, 600 * tries); }; i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, w) {                                    // device-resolution mip copy -> crisp, no shimmer
    const im = IMG[name]; if (!im.complete || !im.naturalWidth) return null; const px = Math.max(8, Math.ceil(w * S * DPR / 8) * 8), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, cw = im.naturalWidth, ch = im.naturalHeight;
    while (cw / 2 >= px) { const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh; }
    return (cache[key] = src);
  }
  function burnt(w) {
    const key = 'burnt|' + w + '|' + S; if (cache[key]) return cache[key]; const s = pre('hen', w); if (!s) return null;
    const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(25,8,0,.72)'; g.fillRect(0, 0, c.width, c.height); const lg = g.createLinearGradient(0, c.height * .4, 0, c.height); lg.addColorStop(0, 'rgba(255,90,10,0)'); lg.addColorStop(1, 'rgba(255,90,10,.6)'); g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height);
    return (cache[key] = c);
  }
  const FS = ['255,240,170', '255,185,50', '255,100,15', '170,20,5'].map(c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.45, 'rgba(' + c + ',.5)'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k; });
  const SMOKE = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(40,30,30,.5)'); r.addColorStop(1, 'rgba(40,30,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k; })();
  const emit = o => { if (particles.length < 700) particles.push(o); };

  /* ---------- world layout (design px, y down) ---------- */
  const DX = 100, DY = 26, PV = [['pil1', .2, 92], ['pil2', .17, 90], ['pil3', .16, 92], ['pil4', .15, 90]];
  const stepPos = i => [300 + i * DX, 336 - i * DY];
  const camTarget = k => [Math.max(0, k - 1) * DX, Math.max(0, k - 1) * DY * .55];
  const lavaTop = () => 296 + camY * .25;
  const toS = (wx, wy) => [wx - camX + OX, wy + camY];

  let bg = null, clouds = [];
  function fit() {
    const vw = innerWidth, vh = innerHeight; rotated = vh > vw * 1.05; const aw = rotated ? vh : vw, ah = rotated ? vw : vh;
    S = Math.min(ah / H, aw / 836); W = Math.min(Math.round(aw / S), 1100); OX = (W - 836) / 2;
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    if (rotated) stage.style.transform = 'translate(' + (vw - (vw - H * S) / 2) + 'px,' + ((vh - W * S) / 2) + 'px) rotate(90deg) scale(' + S + ')'; else stage.style.transform = 'translate(' + ((vw - W * S) / 2) + 'px,' + ((vh - H * S) / 2) + 'px) scale(' + S + ')';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const g = bg.getContext('2d'); g.scale(S * DPR, S * DPR);
    const sky = g.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, '#3a8cf0'); sky.addColorStop(.55, '#7cc4ff'); sky.addColorStop(1, '#cfeaff'); g.fillStyle = sky; g.fillRect(0, 0, W, 320);
    const sun = g.createRadialGradient(W * .78, 120, 0, W * .78, 120, 260); sun.addColorStop(0, 'rgba(255,240,190,.55)'); sun.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, 320);
    [['#7fb8c8', 175, .0035, 28], ['#6aa83a', 190, .006, 22]].forEach(([col, y, f, a], j) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 330); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * f + j * 2) * a + Math.sin(x * f * 2.7) * a * .4); g.lineTo(W, 330); g.fill(); });
    clouds = Array.from({ length: 6 }, (_, i) => ({ x: rnd(0, W), y: rnd(60, 150), s: rnd(.7, 1.3), v: rnd(2, 6), spr: mkCloud() }));
  }
  function mkCloud() { const c = document.createElement('canvas'); c.width = 160; c.height = 60; const g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 25 + i * 14 + rnd(-4, 4), r = 14 + Math.sin(i / 8 * Math.PI) * 10, y = 36 - r * .3; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.7, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return c; }

  /* ---------- chicken state ---------- */
  const hen = { x: 232, y: 338, sx: 1, sy: 1, rot: 0, a: 1, vis: true, burnt: false, wob: 0 };
  const HW = 100;
  function enter() { G.state = 'enter'; G.t0 = performance.now(); hen.burnt = false; hen.a = 1; hen.vis = true; G.sink = 0; G.sinkIdx = -1; }

  /* ---------- update ---------- */
  function update(dt, now) {
    const t = now / 1000, [tx, ty] = camTarget(G.step); camX += (tx - camX) * Math.min(1, dt * 3.2); camY += (ty - camY) * Math.min(1, dt * 3.2);
    G.shake = Math.max(0, G.shake - dt * 2.4); G.flash = Math.max(0, G.flash - dt * 2.2);
    const base = stepPos(G.step);
    if (G.state === 'enter') {
      const u = Math.min(1, (now - G.t0) / 700), e = u * u; hen.x = base[0]; hen.y = lerp(base[1] - 260, base[1], e); hen.sx = 1; hen.sy = 1; hen.rot = (1 - u) * 14;
      if (u >= 1) { G.state = 'idle'; Sfx.land(); landDust(hen.x, hen.y); hen.sy = .8; hen.sx = 1.15; }
    } else if (G.state === 'hop') {
      const h = G.hop, u = Math.min(1, (now - h.t0) / 620), a = stepPos(h.from), b = stepPos(h.from + 1);
      hen.x = lerp(a[0], b[0], u); hen.y = lerp(a[1], b[1], u) - Math.sin(Math.PI * u) * 52; hen.rot = lerp(-9, 11, u); hen.sy = 1 + .12 * Math.sin(Math.PI * u); hen.sx = 1 - .06 * Math.sin(Math.PI * u);
      if (u >= 1) landed();
    } else if (G.state === 'dead') {
      const u = (now - G.t0) / 1000; G.sink = Math.max(0, u - .55) * 70;
      if (u < .55) { hen.x = G.dpos[0] + Math.sin(u * 70) * 3; hen.y = G.dpos[1]; hen.rot = Math.sin(u * 40) * 8; }
      else { hen.y = G.dpos[1] + (u - .55) * (u - .55) * 160; hen.a = Math.max(0, 1 - (u - .55) * 1.3); hen.rot += dt * 120; }
      if (u > .55 && !G.splashed) { G.splashed = true; for (let i = 0; i < 26; i++) emit({ k: 's', x: hen.x, y: hen.y, vx: rnd(-130, 130), vy: rnd(-260, -90), life: rnd(.6, 1.1), age: 0, r: rnd(2, 4.5) }); Sfx.burn(); }
      if (u < .55 && Math.random() < .8) emit({ k: 'f', x: hen.x + rnd(-26, 26), y: hen.y - rnd(0, 70), vx: rnd(-20, 20), vy: rnd(-120, -40), life: rnd(.4, .8), age: 0, r: rnd(9, 15) });
      if (now > G.endAt) { reset(); }
    } else if (G.state === 'won') {
      hen.x = base[0]; hen.y = base[1] - Math.abs(Math.sin((now - G.t0) / 190)) * 22; hen.rot = Math.sin((now - G.t0) / 190) * 6; hen.sy = 1; hen.sx = 1;
      if (now > G.endAt) reset();
    } else {   // idle / wait
      const bob = Math.abs(Math.sin(t * 3.4)); hen.x = base[0]; hen.y = base[1] - bob * 7; hen.rot = Math.sin(t * 1.7) * 3; hen.sy = lerp(hen.sy, 1 - (1 - bob) * .04, .3); hen.sx = lerp(hen.sx, 1, .3);
    }
    // lava ambience
    if (Math.random() < dt * 14) { const x = rnd(0, W), y = rnd(lavaTop() + 20, H - 80); emit({ k: 'b', x, y, vx: 0, vy: 0, life: rnd(.5, .9), age: 0, r: rnd(3, 8) }); }
    if (Math.random() < dt * 22) emit({ k: 'e', x: rnd(0, W), y: rnd(lavaTop(), H - 90), vx: rnd(-10, 14), vy: rnd(-40, -90), life: rnd(1.2, 2.4), age: 0, r: rnd(.8, 2) });
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } if (p.k === 's' || p.k === 'c') p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'c') p.rot += p.vr * dt; }
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 160) c.x = -170; }
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; $('balance').textContent = fmt(shownBal); }
  }
  function landDust(x, y) { const [sx, sy] = [x, y]; for (let i = 0; i < 10; i++) emit({ k: 'f', x: sx + rnd(-30, 30), y: sy - 4, vx: rnd(-90, 90), vy: rnd(-70, -10), life: rnd(.25, .5), age: 0, r: rnd(4, 8) }); }

  /* ---------- game flow ---------- */
  function startHop(now) {
    G.state = 'pending'; A.step().then(res => {
      G.hop = { t0: performance.now(), from: G.step, res }; G.state = 'hop'; Sfx.hop(); buzz(15);
    }).catch(e => { if (e && e.message === 'closed') { toast('This round is no longer active', true); G.hop = null; G.step = 0; hudKey = ''; reset(); return; } toast((e && e.message) || 'Connection problem', true); G.state = 'wait'; G.nextAt = performance.now() + 800; });
  }
  function landed() {
    const h = G.hop, res = h.res, to = stepPos(h.from + 1);
    if (res.safe) {
      G.step = res.step; hen.x = to[0]; hen.y = to[1]; hen.sy = .82; hen.sx = 1.14; Sfx.land(); landDust(to[0], to[1]); G.shake = .25; buzz(20);
      if (res.cashed) return finishWin(res.cashed, res.final ? 'JACKPOT' : 'AUTO');
      G.state = 'wait'; G.nextAt = 0; status('Jump again or <b class="g">Cash Out</b>'); updateHud(); if (G.cashQ) { G.cashQ = false; doCash(); }
    } else {
      G.step = h.from + 1; G.dpos = [to[0], to[1]]; G.sinkIdx = h.from + 1; G.state = 'dead'; G.t0 = performance.now(); G.endAt = G.t0 + 2600; G.splashed = false; hen.burnt = true; G.shake = 1; G.flash = .9; G.flashC = '255,70,10'; buzz(90);
      for (let i = 0; i < 40; i++) emit({ k: 'f', x: to[0] + rnd(-30, 30), y: to[1], vx: rnd(-80, 80), vy: rnd(-300, -100), life: rnd(.5, 1), age: 0, r: rnd(9, 18) });
      for (let i = 0; i < 10; i++) emit({ k: 'k', x: to[0] + rnd(-20, 20), y: to[1] - 30, vx: rnd(-20, 20), vy: rnd(-70, -30), life: rnd(1, 1.8), age: 0, r: rnd(12, 24) });
      pop('-' + fmt(res.bet) + ' ETB', 'The stone erupted!', true); status('Burnt! <b class="r">-' + fmt(res.bet) + '</b>'); logRound(); G.camBack = false; updateHud();
    }
  }
  function finishWin(c, why) {
    G.win = c.win; G.state = 'won'; G.t0 = performance.now(); G.endAt = G.t0 + (why === 'JACKPOT' ? 4200 : 2600); G.flash = .5; G.flashC = '255,220,90'; Sfx.cash(); if (why === 'JACKPOT') Sfx.win(); buzz(40);
    const b = stepPos(G.step); for (let i = 0; i < (why === 'JACKPOT' ? 60 : 32); i++) emit({ k: 'c', x: b[0] + rnd(-15, 15), y: b[1] - 50, vx: rnd(-190, 190), vy: rnd(-420, -160), life: rnd(1.1, 1.9), age: 0, r: rnd(9, 14), rot: rnd(0, 6), vr: rnd(-9, 9) });
    for (let i = 0; i < 10; i++) setTimeout(() => Sfx.coin(i), i * 70);
    pop('+' + fmt(c.win) + ' ETB', (why === 'JACKPOT' ? 'JACKPOT! ' : why === 'AUTO' ? 'Auto Stop · ' : '') + c.multiplier.toFixed(2) + 'x'); status('Cashed out <b class="g">' + c.multiplier.toFixed(2) + 'x</b> · +' + fmt(c.win)); logRound(); updateHud();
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
    Sfx.bet(); buzz(20); G.step = 0; G.paused = false; G.state = 'wait'; G.nextAt = performance.now() + 700; $('pop').innerHTML = ''; status('Tap <b>JUMP</b> to hop to the next stone'); updateHud();
  }
  $('cashBtn').onclick = () => { if (G.state === 'idle') doPlay(); else doCash(); };
  function jump() { if (G.state !== 'wait') return; Sfx.unlock(); Sfx.click(); startHop(); status(''); }
  $('stopBtn').onclick = jump; cv.addEventListener('pointerdown', () => { if (G.state === 'wait') jump(); }); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); jump(); } });

  /* ---------- drawing ---------- */
  function spr(name, x, y, w, h, alpha) { const s = pre(name, w); if (!s) return; if (alpha != null) ctx.globalAlpha = alpha; ctx.drawImage(s, x, y, w, h); ctx.globalAlpha = 1; }
  const asp = n => IMG[n].naturalHeight / IMG[n].naturalWidth;
  function drawPillar(name, cx, top, w, sy, needBottom, glow) {
    const im = IMG[name]; if (!im.naturalWidth) return; const h = w * asp(name), s = pre(name, w); if (!s) return; const x = cx - w / 2, y = top - h * sy, bottom = y + h;
    if (needBottom > bottom + 4) {   // stretch lower half down into the lava
      const sh = s.height, half = sh * .5, topH = h * .5, extra = needBottom - bottom; ctx.drawImage(s, 0, 0, s.width, half, x, y, w, topH); ctx.drawImage(s, 0, half, s.width, sh - half, x, y + topH, w, h - topH + extra);
    } else ctx.drawImage(s, x, y, w, h);
    if (glow) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(cx, top, 0, cx, top, 90); g.addColorStop(0, 'rgba(255,120,30,' + glow + ')'); g.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 90, top - 90, 180, 180); ctx.globalCompositeOperation = 'source-over'; }
  }
  function drawLava(t) {
    const top = lavaTop(), g = ctx.createLinearGradient(0, top, 0, H); g.addColorStop(0, '#ffa028'); g.addColorStop(.25, '#ff6410'); g.addColorStop(.7, '#d82a08'); g.addColorStop(1, '#7a1004'); ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
    for (let j = 0; j < 7; j++) { const x = ((j * 211 - camX * .6 + t * 6) % (W + 300) + W + 300) % (W + 300) - 150, y = top + 30 + (j * 37 % 90), r = 90; const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(110,22,0,.5)'); rg.addColorStop(1, 'rgba(110,22,0,0)'); ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; const rows = 22;
    for (let j = 0; j < rows; j++) { const f = j / rows, y0 = top + 4 + f * f * (H - top), amp = 2 + f * 5, ph = j * 1.9, sp = .9 + (j % 3) * .35; ctx.strokeStyle = 'rgba(255,' + (200 + (j % 4) * 12) + ',70,' + (.2 + f * .25) + ')'; ctx.lineWidth = 1.2 + f * 3; ctx.beginPath(); for (let x = -10; x <= W + 10; x += 24) { const yy = y0 + Math.sin((x + camX * 1.1) * .018 + t * sp + ph) * amp + Math.sin((x + camX) * .047 - t * .7 + j) * amp * .5; x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); }
    const hg = ctx.createLinearGradient(0, top - 26, 0, top + 20); hg.addColorStop(0, 'rgba(255,150,40,0)'); hg.addColorStop(1, 'rgba(255,170,50,.45)'); ctx.fillStyle = hg; ctx.fillRect(0, top - 26, W, 46);
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawScenery(t) {
    const top = lavaTop();
    // grass slope + fence + trees + barn + windmill (parallax)
    const gg = ctx.createLinearGradient(0, 200, 0, top + 4); gg.addColorStop(0, '#6cb83a'); gg.addColorStop(1, '#3f8a22'); ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(0, 214); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, 208 + Math.sin(x * .007 + camX * .001) * 12 - x * .02); ctx.lineTo(W, top + 6); ctx.lineTo(0, top + 6); ctx.fill();
    const px = k => OX - camX * k;
    const per = 900, tile = (k, fn) => { const o = OX - camX * k; for (let n = Math.floor((-o - 400) / per); n <= Math.ceil((W - o + 100) / per); n++) fn(n * per + o); };
    tile(.25, o => { for (const [wx, wy, w] of [[150, 112, 44], [350, 128, 30], [650, 118, 38], [735, 128, 30], [520, 140, 28]]) spr('treeL', wx + o, wy, w, w * asp('treeL')); });
    tile(.3, o => { spr('barn', 473 + o, 128, 112, 112 * asp('barn')); spr('windmill', 575 + o, 100, 70, 70 * asp('windmill')); });
    tile(.45, o => { for (const wx of [60, 260, 470, 690]) spr('treeL', wx + o, 150 + (wx % 3) * 6, 24, 24 * asp('treeL')); });
    ctx.fillStyle = '#8c5a2c'; const fo = px(.5) % 26, fy = 214;
    for (let fx = -30 + fo; fx < W + 30; fx += 26) { ctx.fillRect(fx, fy - 4 - (fx * .03 % 4), 5, 30); } ctx.fillRect(0, fy + 4, W, 3.5); ctx.fillRect(0, fy + 16, W, 3.5); ctx.fillStyle = '#b9824a'; ctx.fillRect(0, fy + 4, W, 1.4); ctx.fillRect(0, fy + 16, W, 1.4);
  }
  function tag(cx, cy, text, kind, t, i) {
    const w = 64, h = 30, x = cx - w / 2, y = cy - h / 2 + Math.sin(t * 2.2 + i) * 2.5; ctx.save(); ctx.shadowColor = kind === 'next' ? 'rgba(255,210,60,.9)' : 'rgba(0,0,30,.5)'; ctx.shadowBlur = kind === 'next' ? 10 : 6; ctx.shadowOffsetY = 3;
    const g = ctx.createLinearGradient(0, y, 0, y + h); if (kind === 'done') { g.addColorStop(0, '#46d85a'); g.addColorStop(1, '#16801e'); } else if (kind === 'next') { g.addColorStop(0, '#5a3aa8'); g.addColorStop(1, '#2a1a68'); } else { g.addColorStop(0, '#3a2c70'); g.addColorStop(1, '#1a1240'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + 7, y); ctx.lineTo(x + w - 5, y); ctx.quadraticCurveTo(x + w, y, x + w, y + 5); ctx.lineTo(x + w + 8, y + h / 2); ctx.lineTo(x + w, y + h - 5); ctx.quadraticCurveTo(x + w, y + h, x + w - 5, y + h); ctx.lineTo(x + 7, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - 7); ctx.lineTo(x, y + 7); ctx.quadraticCurveTo(x, y, x + 7, y); ctx.fill(); ctx.restore();
    ctx.strokeStyle = kind === 'done' ? '#b6ff9a' : kind === 'next' ? '#ffd23a' : '#8a7ae0'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '800 17px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, y + h / 2 + 1);
  }
  function draw(now) {
    const t = now / 1000; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    const sk = G.shake * 4 * S * DPR; ctx.setTransform(S * DPR, 0, 0, S * DPR, sk ? rnd(-sk, sk) : 0, sk ? rnd(-sk, sk) : 0);
    for (const c of clouds) ctx.drawImage(c.spr, c.x - 80, c.y, 160 * c.s, 60 * c.s);
    drawScenery(t); drawLava(t);
    // embers/bubbles under pillars
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) if (p.k === 'b') { const u = p.age / p.life, r = p.r * (.4 + u); ctx.strokeStyle = 'rgba(255,230,120,' + (1 - u) * .9 + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    // pillars far -> near
    const lt = lavaTop() + 36;
    for (let i = M.length; i >= 0; i--) {
      const [wx, wy] = stepPos(i), [sx, sy0] = toS(wx, wy); if (sx < -130 || sx > W + 130) continue;
      const dead = G.sinkIdx === i && G.state === 'dead', sink = dead ? G.sink : 0, jit = dead && G.sink === 0 ? rnd(-1.5, 1.5) : 0, sy = sy0 + sink;
      const glow = dead ? .8 : (i === G.step + 1 && G.state !== 'idle' ? .12 : 0);
      if (i === 0) drawPillar('pil5', sx + jit, sy, 130, .3, lt + 10, 0); else { const [n, f, w] = PV[(i - 1) % 4]; drawPillar(n, sx + jit, sy, w, f, lt + 8, glow); }
      if (i === M.length) { const cw = 74, cs = pre('chest', cw); if (cs) { ctx.drawImage(cs, sx - 30, sy - cw * asp('chest') + 14, cw, cw * asp('chest')); } ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(sx, sy - 30, 0, sx, sy - 30, 70); gg.addColorStop(0, 'rgba(255,220,90,' + (.35 + .15 * Math.sin(t * 4)) + ')'); gg.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = gg; ctx.fillRect(sx - 70, sy - 100, 140, 140); ctx.globalCompositeOperation = 'source-over'; }
    }
    // multiplier tags
    for (let i = 1; i <= M.length; i++) { const [wx, wy] = stepPos(i), [sx, sy] = toS(wx, wy); if (sx < -60 || sx > W + 60) continue; if (G.sinkIdx === i && G.state === 'dead') continue; tag(sx - 18, sy - 62, M[i - 1].toFixed(2) + 'x', i <= G.step ? 'done' : (i === G.step + 1 && G.state !== 'idle' ? 'next' : 'idle'), t, i); }
    // chicken
    if (hen.vis && hen.a > 0) {
      const [hx, hy] = toS(hen.x, hen.y), s = hen.burnt ? burnt(HW) : pre('hen', HW); const h = HW * asp('hen');
      if (s) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(hen.rot * Math.PI / 180); ctx.scale(hen.sx, hen.sy); ctx.globalAlpha = hen.a; ctx.fillStyle = 'rgba(0,0,0,.25)'; if (G.state !== 'dead') { ctx.save(); ctx.scale(1, .25); ctx.beginPath(); ctx.arc(0, 4, 30, 0, 7); ctx.fill(); ctx.restore(); } ctx.drawImage(s, -HW * .42, -h * .9, HW, h); ctx.restore(); ctx.globalAlpha = 1; }
    }
    // particles
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const u = p.age / p.life;
      if (p.k === 'f') { const sp = FS[u < .1 ? 0 : u < .35 ? 1 : u < .7 ? 2 : 3], r = p.r * (1.5 - u * .8); ctx.globalAlpha = Math.min(1, (1 - u) * 1.2) * .65; ctx.drawImage(sp, p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.k === 'e') { ctx.globalAlpha = 1 - u; ctx.fillStyle = '#ffc040'; ctx.beginPath(); ctx.arc(p.x + Math.sin(p.age * 5 + p.r) * 3, p.y, p.r, 0, 7); ctx.fill(); }
      else if (p.k === 's') { ctx.globalAlpha = 1 - u; ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    for (const p of particles) {
      const u = p.age / p.life;
      if (p.k === 'k') { const r = p.r * (1 + u * 1.6); ctx.globalAlpha = (1 - u) * .7; ctx.drawImage(SMOKE, p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.k === 'c') { const cs = pre('coin2', p.r * 2); if (cs) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * .3); ctx.scale(1, Math.abs(Math.cos(p.rot)) * .8 + .2); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.drawImage(cs, -p.r, -p.r * asp('coin2'), p.r * 2, p.r * 2 * asp('coin2')); ctx.restore(); } }
    }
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
    else { t.textContent = G.state === 'won' ? 'Won!' : 'Burnt'; s.textContent = G.state === 'won' ? '+' + fmt(G.win) + ' ETB' : '-' + fmt(st.betLocked) + ' ETB'; cb.classList.add('dis'); cb.classList.remove('live'); }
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
  function openProfile() { const h = A.getHistory(), w = h.filter(x => x.win > 0).length; modal('My Profile', '<div style="text-align:center"><img src="assets/img/me.png" style="width:70px;height:70px;border-radius:50%;border:3px solid #2e75ff"></div><div class="big">' + fmt(st.balance) + ' ETB</div><div class="hrow"><span>Rounds (this session)</span><span>' + h.length + '</span></div><div class="hrow"><span>Cash-outs</span><span class="win">' + w + '</span></div><div class="hrow"><span>Burnt</span><span class="lose">' + (h.length - w) + '</span></div>'); }
  $('avatar').onclick = () => { Sfx.click(); openProfile(); };
  function openHistory() { const h = A.getHistory().slice().reverse(); modal('Round History', '<div class="body">' + (h.length ? h.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmt(b.bet) + ' ETB</small></span><span>' + (b.mult ? b.mult.toFixed(2) + 'x' : 'Burnt @' + b.step) + '</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmt(b.bet)) + '</span></div>').join('') : '<p style="text-align:center">No rounds yet.</p>') + '</div>'); }
  async function openRanking() { let L = []; try { L = await A.getLeaderboard(); } catch (e) {} modal('Recent Wins', '<div class="body">' + L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + r.name + '</span><span>' + (r.mult ? r.mult.toFixed(2) + 'x' : '') + '</span><span class="win">' + fmt(r.win) + '</span></div>').join('') + (L.length ? '' : '<p style="text-align:center">No wins yet.</p>') + '</div>', null, 'ranking'); }
  function openRules() { modal('How to Play', '<div class="body"><p>1. Set your bet and press <b>Play</b>.</p><p>2. The chicken hops from stone to stone. Each safe stone raises the multiplier: ' + M.map(m => m.toFixed(2) + 'x').join(' → ') + '.</p><p>3. Press <b>Cash Out</b> any time you stand on a stone to take bet × multiplier.</p><p>4. If a stone erupts, the bet is lost. <b>Auto Stop</b> cashes out for you at the chosen multiplier. The <b>Risk</b> level (Easy / Medium / Hard / Hardcore) sets how likely each stone is safe - harder levels pay more. Every hop is decided by the server. <b>Jump</b> (or tap the scene / press Space) hops to the next stone \u2014 you decide when.</p></div>'); }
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
  boot(); window.__CR = { st, G, hen, A, M };
})();
