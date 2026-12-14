/* Road Hen — frontend only. Every outcome comes from window.ChickenAdapter. */
(function () {
  'use strict';
  const C = window.CHICKEN_CONFIG, A = window.ChickenAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const H = 470; let W = 836, S = 1, DPR = 1, rotated = false;
  const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tg = window.Telegram && window.Telegram.WebApp, M = C.mults, NL = M.length;
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const K = 'roadhen.';
  const st = { balance: C.startBalance, bet: Math.max(C.minBet, parseFloat(sget(K + 'bet', C.defaultBet)) || C.defaultBet), auto: parseFloat(sget(K + 'auto', C.defaultAuto)), haptic: sget(K + 'haptic', '1') !== '0', jp: 25000, chips: [] };
  if (isNaN(st.auto)) st.auto = C.defaultAuto;
  const G = { state: 'idle', step: 0, paused: false, nextAt: 0, hop: null, cashQ: false, t0: 0, endAt: 0, shake: 0, flash: 0, flashC: '255,80,20', win: 0, pendRes: null, pendAt: 0, killDone: false };
  let shownBal = st.balance, lastT = performance.now(), particles = [];

  /* ---------- sprites ---------- */
  const IMG = {}; const CARS = ['carRed', 'carBlue', 'carYel', 'carGrn', 'carPur', 'carOra', 'carCya'];
  ['hen', 'coin2', 'barn', 'windmill', 'treeL'].concat(CARS).forEach(n => { const i = new Image(); let tries = 0; i.onerror = () => { if (tries++ < 6) setTimeout(() => { i.src = 'assets/img/' + n + '.png?r=' + tries; }, 600 * tries); }; i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, w) {                                    // device-resolution mip copy (kept per size) -> crisp
    const im = IMG[name]; if (!im.complete || !im.naturalWidth) return null; const px = Math.max(8, Math.ceil(w * S * DPR / 8) * 8), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, cw = im.naturalWidth, ch = im.naturalHeight;
    while (cw / 2 >= px) { const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh; }
    return (cache[key] = src);
  }
  const asp = n => IMG[n].naturalHeight / IMG[n].naturalWidth;
  const emit = o => { if (particles.length < 600) particles.push(o); };

  /* ---------- world: 7 lanes, perspective ---------- */
  const Y0 = 170, CY = 336, YB = 470, SP0 = 40, SP1 = 94;
  const spacing = y => lerp(SP0, SP1, (y - Y0) / (CY - Y0));
  const laneX = (i, y) => W / 2 + (i - 4) * spacing(y);
  const HW = 74, HOPMS = 780;
  const cars = [], lt = Array.from({ length: NL + 2 }, () => rnd(.2, 2));
  let bg = null, drops = [], ripples = [];
  const hen = { x: 0, y: CY, sx: 1, sy: 1, rot: 0, a: 1, vx: 0, vy: 0, spin: 0, mode: 'stand' };
  const occ = () => { const s = new Set(); if (G.step >= 1 && G.step <= NL && G.state !== 'dead') s.add(G.step); if (G.state === 'hop' && G.hop.res.safe) s.add(G.hop.from + 1); if (G.state === 'pending' && G.pendRes && G.pendRes.safe) s.add(G.step + 1); return s; };
  const laneClear = i => !cars.some(c => c.lane === i && c.y > CY - 54 && c.y < CY + 48);

  function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function fit() {
    const vw = innerWidth, vh = innerHeight; rotated = vh > vw * 1.05; const aw = rotated ? vh : vw, ah = rotated ? vw : vh;
    S = Math.min(ah / H, aw / 836); W = Math.min(Math.round(aw / S), 1100);
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    if (rotated) stage.style.transform = 'translate(' + (vw - (vw - H * S) / 2) + 'px,' + ((vh - W * S) / 2) + 'px) rotate(90deg) scale(' + S + ')'; else stage.style.transform = 'translate(' + ((vw - W * S) / 2) + 'px,' + ((vh - H * S) / 2) + 'px) scale(' + S + ')';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    buildBg();
  }
  let clouds = [];
  function mkCloud() { const c = document.createElement('canvas'); c.width = 160; c.height = 60; const g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 25 + i * 14 + rnd(-4, 4), r = 14 + Math.sin(i / 8 * Math.PI) * 10, y = 36 - r * .3; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.96)'); gr.addColorStop(.7, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return c; }
  const edgeL = y => laneX(.5, y), edgeR = y => laneX(NL + .5, y), SUN = () => [W * .3, 92];
  function buildBg() {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const g = bg.getContext('2d'); g.scale(S * DPR, S * DPR); const R = rng(7);
    const sky = g.createLinearGradient(0, 0, 0, Y0 + 4); sky.addColorStop(0, '#2a82f0'); sky.addColorStop(.6, '#8fc8ff'); sky.addColorStop(1, '#e2f3ff'); g.fillStyle = sky; g.fillRect(0, 0, W, Y0 + 4);
    const [sx, sy] = SUN(), sg = g.createRadialGradient(sx, sy, 0, sx, sy, 230); sg.addColorStop(0, 'rgba(255,250,200,.95)'); sg.addColorStop(.18, 'rgba(255,240,150,.55)'); sg.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = sg; g.fillRect(0, 0, W, Y0 + 4);
    [['#9fd08a', 120, .008, 24], ['#6fb84a', 140, .013, 14]].forEach(([c, y, f, a], j) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, Y0 + 6); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * f + j * 2.1) * a + Math.sin(x * f * 2.7) * a * .4 + 26); g.lineTo(W, Y0 + 6); g.fill(); });
    const gr = g.createLinearGradient(0, Y0, 0, H); gr.addColorStop(0, '#79c845'); gr.addColorStop(1, '#3d9a26'); g.fillStyle = gr; g.fillRect(0, Y0, W, H - Y0);
    for (let i = 0; i < 160; i++) { const y = Y0 + 4 + Math.pow(R(), 1.5) * (H - Y0), x = R() * W; if (x > edgeL(y) - 14 && x < edgeR(y) + 14) continue; const k = (y - Y0) / (H - Y0), r = 1 + k * 3; g.fillStyle = ['#ffffff', '#ffd23a', '#ff7ab0', '#b08aff'][(R() * 4) | 0]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#ffb000'; g.beginPath(); g.arc(x, y, r * .35, 0, 7); g.fill(); }
    // asphalt
    const rd = g.createLinearGradient(0, Y0, 0, H); rd.addColorStop(0, '#6a707e'); rd.addColorStop(.4, '#4c515e'); rd.addColorStop(1, '#343843'); g.fillStyle = rd; g.beginPath(); g.moveTo(edgeL(Y0), Y0); g.lineTo(edgeR(Y0), Y0); g.lineTo(edgeR(H + 10), H + 10); g.lineTo(edgeL(H + 10), H + 10); g.fill();
    for (let i = 0; i < 260; i++) { const y = Y0 + 2 + Math.pow(R(), 1.3) * (H - Y0), x = edgeL(y) + R() * (edgeR(y) - edgeL(y)), k = (y - Y0) / (H - Y0); g.fillStyle = R() < .5 ? 'rgba(20,22,30,.18)' : 'rgba(255,255,255,.07)'; g.fillRect(x, y, 1 + k * 4, 1 + k * 2); }
    // yellow/black curbs
    for (const side of [-1, 1]) for (let n = 0; n < 30; n++) { const u0 = n / 30, u1 = (n + 1) / 30, y0 = Y0 + Math.pow(u0, 1.7) * (H + 10 - Y0), y1 = Y0 + Math.pow(u1, 1.7) * (H + 10 - Y0), b = side < 0 ? .5 : NL + .5, o = side < 0 ? b - .3 : b + .3;
      g.fillStyle = n % 2 ? '#f4c21c' : '#1c1c22'; g.beginPath(); g.moveTo(laneX(b, y0), y0); g.lineTo(laneX(o, y0), y0); g.lineTo(laneX(o, y1), y1); g.lineTo(laneX(b, y1), y1); g.fill(); }
    // wooden fence
    for (const side of [-1, 1]) { const ii = side < 0 ? -.75 : NL + 1.75, pts = []; for (let n = 0; n <= 16; n++) { const y = Y0 + Math.pow(n / 16, 1.8) * (H - Y0 - 20); pts.push([laneX(ii, y), y, 7 + (y - Y0) / (H - Y0) * 44]); }
      for (const [lvl, th] of [[.8, 1], [.42, 1]]) { g.strokeStyle = '#8c5a2c'; g.lineWidth = 1.5; g.beginPath(); pts.forEach(([x, y, h], k) => { const yy = y - h * lvl; k ? g.lineTo(x, yy) : g.moveTo(x, yy); }); g.stroke(); }
      for (const [x, y, h] of pts) { g.fillStyle = '#9a6430'; g.fillRect(x - h * .06, y - h, Math.max(2, h * .12), h); g.fillStyle = '#c28a4e'; g.fillRect(x - h * .06, y - h, Math.max(1, h * .04), h); } }
    clouds = Array.from({ length: 5 }, () => ({ x: rnd(0, W), y: rnd(58, 120), s: rnd(.8, 1.5), v: rnd(3, 8), spr: mkCloud() }));
    drops = [];
  }
  function drawScenery(t) {
    for (const c of clouds) { c.x += c.v * .016; if (c.x > W + 160) c.x = -170; ctx.drawImage(c.spr, c.x - 80, c.y, 160 * c.s, 60 * c.s); }
    const [sx, sy] = SUN(); ctx.save(); ctx.beginPath(); ctx.rect(0, 54, W, Y0 - 50); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(sx, sy); ctx.rotate(t * .08); ctx.fillStyle = 'rgba(255,250,200,.07)'; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(260, -16 - Math.sin(t + i) * 4); ctx.lineTo(260, 16 + Math.sin(t + i) * 4); ctx.fill(); } ctx.restore();
    const bw = 104, bs = pre('barn', bw), ws = pre('windmill', 60); if (bs) ctx.drawImage(bs, edgeL(Y0) - 200, Y0 + 12 - bw * asp('barn'), bw, bw * asp('barn')); if (ws) ctx.drawImage(ws, edgeR(Y0) + 70, Y0 + 14 - 60 * asp('windmill'), 60, 60 * asp('windmill'));
    for (const [side, y, dx, w] of [[-1, Y0 + 30, 36, 46], [-1, Y0 + 64, 80, 66], [-1, Y0 + 112, 96, 92], [1, Y0 + 26, 40, 50], [1, Y0 + 70, 70, 70], [1, Y0 + 118, 104, 96]]) { const s = pre('treeL', w); if (!s) continue; const x = side < 0 ? edgeL(y) - dx : edgeR(y) + dx, h = w * asp('treeL'); ctx.fillStyle = 'rgba(0,50,10,.25)'; ctx.beginPath(); ctx.ellipse(x, y, w * .4, 5, 0, 0, 7); ctx.fill(); ctx.drawImage(s, x - w / 2, y - h, w, h); }
  }

  /* ---------- update ---------- */
  const px = i => laneX(i, CY);
  function spawn(lane, kill) { const c = { lane, y: Y0 + 2, base: kill ? 190 : rnd(105, 185), v: kill ? 190 : rnd(100, 160), kill: !!kill, rush: false, brake: 0 }; cars.push(c); return c; }
  function update(dt, now) {
    const t = now / 1000, o = occ();
    G.shake = Math.max(0, G.shake - dt * 2.4); G.flash = Math.max(0, G.flash - dt * 2.2);
    // traffic
    for (let i = 1; i <= NL; i++) { lt[i] -= dt; if (lt[i] <= 0) { const last = cars.filter(c => c.lane === i).reduce((m, c) => Math.min(m, c.y), 999); if (!o.has(i) && last > Y0 + 62 && !(G.state === 'pending' && i === G.step + 1)) { spawn(i); } lt[i] = rnd(1.1, 3.1); } }
    for (let k = cars.length - 1; k >= 0; k--) {
      const c = cars[k]; let target = c.base;
      if (!c.kill && !c.rush && o.has(c.lane) && c.y < CY - 4) target = Math.min(target, Math.max(0, (CY - 56 - c.y) * 3.4));
      for (const d of cars) if (d !== c && d.lane === c.lane && d.y > c.y && d.y - c.y < 78) target = Math.min(target, Math.max(0, (d.y - c.y - 56) * 3.5));
      if (c.rush) target = 360;
      c.v += (target - c.v) * Math.min(1, dt * (c.rush ? 8 : 5)); c.brake = target < c.v - 8 ? 1 : 0; c.y += c.v * dt;
      if (c.y > YB + 60) cars.splice(k, 1);
    }
    // chicken
    const hx = px(G.step); hen.mv = G.state === 'hop' ? 1 : 0; hen.ph = (hen.ph || 0) + dt * (G.state === 'hop' ? 26 : G.state === 'won' ? 14 : 2.6);
    if (G.state === 'enter') { const u = Math.min(1, (now - G.t0) / 650); hen.x = px(0); hen.y = lerp(CY - 240, CY, u * u); hen.rot = (1 - u) * 14; hen.sx = hen.sy = 1; if (u >= 1) { G.state = 'idle'; Sfx.land(); hen.sy = .82; hen.sx = 1.12; } }
    else if (G.state === 'hop') {
      const h = G.hop, u = Math.min(1, (now - h.t0) / HOPMS), a = px(h.from), b = px(h.from + 1); const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; hen.x = lerp(a, b, e); hen.mv = 1; hen.y = CY - Math.abs(Math.sin(u * Math.PI * 3.5)) * 7 - Math.sin(Math.PI * u) * 5; hen.rot = 6 + Math.sin(u * Math.PI * 7) * 3; hen.sy = 1; hen.sx = 1; const ph = Math.floor(u * 7); if (ph !== G.lastPh) { G.lastPh = ph; if (ph > 0) splash(hen.x - 10 + (ph % 2) * 22, CY + 5); } if (u >= 1) landed();
    } else if (G.state === 'dead') {
      const u = (now - G.t0) / 1000; hen.vy += 900 * dt; hen.x += hen.vx * dt; hen.y += hen.vy * dt; hen.rot += hen.spin * dt; hen.a = Math.max(0, 1 - Math.max(0, u - .9) * 1.6); if (now > G.endAt) reset();
    } else if (G.state === 'won') {
      const hh = Math.abs(Math.sin((now - G.t0) / 190)); hen.x = px(G.step); hen.y = CY - hh * 22; hen.rot = Math.sin((now - G.t0) / 190) * 6; hen.sy = hen.sx = 1; if (now > G.endAt) reset();
    } else {
      const bob = Math.abs(Math.sin(t * 2.2)); hen.x = hx; hen.y = CY - bob * 2.5; hen.rot = Math.sin(t * 1.7) * 2.5; hen.sy = lerp(hen.sy, 1 - (1 - bob) * .04, .3); hen.sx = lerp(hen.sx, 1, .3);
      if (G.state === 'pending' && G.pendRes) pendTick(now);
    }
    // rain + ripples
    for (const d of drops) { d.y += d.v * dt; d.x -= d.v * .18 * dt; if (d.y > H) { if (d.y > Y0 + 20 && Math.random() < .35 && ripples.length < 40) ripples.push({ x: d.x, y: rnd(Y0 + 30, H - 6), age: 0 }); d.y = rnd(-30, 0); d.x = rnd(0, W + 90); } }
    for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].age += dt; if (ripples[i].age > .5) ripples.splice(i, 1); }
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } if (p.k === 'c' || p.k === 'w') p.vy += (p.k === 'c' ? 620 : 120) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt; }
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; $('balance').textContent = fmt(shownBal); }
  }

  /* ---------- game flow ---------- */
  function startHop() {
    G.state = 'pending'; G.pendRes = null; G.killDone = false; A.step().then(res => { G.pendRes = res; G.pendAt = performance.now(); }).catch(e => { toast(e.message === 'closed' ? 'Round closed' : 'Connection problem, try again', true); if (e.message === 'closed') reset(); else G.state = 'wait'; });
  }
  function pendTick(now) {
    const res = G.pendRes, tl = G.step + 1;
    if (!res.safe) {
      if (!G.killDone) { G.killDone = true; for (const c of cars) if (c.lane === tl && c.y < CY + 20) c.rush = true; spawn(tl, true); G.hopAt = now + Math.max(60, (CY - Y0) / 190 * 1000 - HOPMS); Sfx.honk(); }
      if (now >= G.hopAt) beginHop(res);
    } else if (laneClear(tl) || now - G.pendAt > 2200) beginHop(res);
  }
  function beginHop(res) { G.hop = { t0: performance.now(), from: G.step, res }; G.state = 'hop'; G.pendRes = null; Sfx.hop(); buzz(15); }
  function landed() {
    const h = G.hop, res = h.res, to = h.from + 1;
    if (res.safe) {
      G.step = res.step; hen.x = px(to); hen.sy = .84; hen.sx = 1.12; Sfx.land(); splash(hen.x, CY + 4); buzz(20);
      if (res.cashed) return finishWin(res.cashed, res.final ? 'DONE' : 'AUTO');
      G.state = 'wait'; G.nextAt = 0; status('Jump again or <b class="g">Cash Out</b>'); updateHud(); if (G.cashQ) { G.cashQ = false; doCash(); }
    } else {
      G.step = to; G.state = 'dead'; G.t0 = performance.now(); G.endAt = G.t0 + 2600; hen.vx = 240; hen.vy = -420; hen.spin = 520; G.shake = 1; G.flash = .7; G.flashC = '255,255,255'; buzz(90); Sfx.hit();
      for (let i = 0; i < 26; i++) emit({ k: 'w', x: hen.x + rnd(-20, 20), y: CY - 30 + rnd(-20, 20), vx: rnd(-200, 260), vy: rnd(-260, 60), life: rnd(.8, 1.5), age: 0, r: rnd(3, 7), rot: rnd(0, 6), vr: rnd(-8, 8) });
      pop('-' + fmt(res.bet) + ' ETB', 'Hit by a car!', true); status('Hit! <b class="r">-' + fmt(res.bet) + '</b>'); pushChip('x'); updateHud();
    }
  }
  function splash(x, y) { for (let i = 0; i < 14; i++) emit({ k: 'sp', x: x + rnd(-24, 24), y, vx: rnd(-80, 80), vy: rnd(-150, -40), life: rnd(.3, .6), age: 0, r: rnd(1.2, 2.6) }); }
  function finishWin(c, why) {
    G.win = c.win; G.state = 'won'; G.t0 = performance.now(); G.endAt = G.t0 + (why === 'DONE' ? 3600 : 2600); G.flash = .45; G.flashC = '255,220,90'; Sfx.cash(); if (why === 'DONE') Sfx.win(); buzz(40);
    for (let i = 0; i < (why === 'DONE' ? 56 : 30); i++) emit({ k: 'c', x: px(G.step) + rnd(-15, 15), y: CY - 50, vx: rnd(-200, 200), vy: rnd(-440, -170), life: rnd(1.1, 1.9), age: 0, r: rnd(9, 14), rot: rnd(0, 6), vr: rnd(-9, 9) });
    for (let i = 0; i < 10; i++) setTimeout(() => Sfx.coin(i), i * 70);
    pop('+' + fmt(c.win) + ' ETB', (why === 'DONE' ? 'Crossed all 7 lanes! ' : why === 'AUTO' ? 'Auto Stop · ' : '') + c.multiplier.toFixed(2) + 'x'); status('Cashed out <b class="g">' + c.multiplier.toFixed(2) + 'x</b> · +' + fmt(c.win)); pushChip(c.multiplier); updateHud();
  }
  function reset() { G.step = 0; G.paused = false; G.cashQ = false; G.hop = null; G.pendRes = null; hen.a = 1; hen.vx = hen.vy = hen.spin = 0; G.state = 'enter'; G.t0 = performance.now(); status(''); updateHud(); }
  async function doCash() {
    if (G.state === 'hop' || G.state === 'pending') { G.cashQ = true; return; } if (G.state !== 'wait' || G.step < 1 || G.busy) return;
    G.busy = true; try { const c = await A.cashOut(); finishWin(c, ''); } catch (e) { Sfx.error(); toast('Cash out failed, try again', true); const s = await A.getState().catch(() => null); if (s && !s.active) reset(); } finally { G.busy = false; }
  }
  async function doPlay() {
    Sfx.unlock(); if (G.state !== 'idle' || G.busy) return;
    if (st.bet > st.balance) { Sfx.error(); toast('Not enough balance — tap your wallet to top up', true); return; }
    G.busy = true; try { await A.placeBet(st.bet, st.auto); } catch (e) { Sfx.error(); toast(e.message === 'insufficient' ? 'Not enough balance' : (e.message || 'Bet failed'), true); return; } finally { G.busy = false; }
    Sfx.bet(); buzz(20); G.step = 0; G.paused = false; G.state = 'wait'; G.nextAt = performance.now() + 700; $('pop').innerHTML = ''; status('Crossing the highway…'); updateHud();
  }
  $('cashBtn').onclick = () => { if (G.state === 'idle') doPlay(); else doCash(); };
  function jump() { if (G.busy) return; if (G.state !== 'wait') return; Sfx.unlock(); Sfx.click(); startHop(); status(''); }
  $('stopBtn').onclick = jump; cv.addEventListener('pointerdown', () => { if (G.state === 'wait') jump(); }); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); jump(); } });
  function pushChip(m) { st.chips.push(m); if (st.chips.length > 4) st.chips.shift(); renderChips(); }
  const chipClass = m => m < 2 ? 'c1' : m < 4 ? 'c3' : m < 10 ? 'c2' : 'c4';
  function renderChips() { const el = $('chips'); el.innerHTML = '<span class="cl">Last:</span>'; st.chips.forEach(m => { const d = document.createElement('span'); d.className = 'chp ' + (m === 'x' ? 'x' : chipClass(m)); d.textContent = m === 'x' ? 'Hit' : m.toFixed(2) + 'x'; el.appendChild(d); }); }

  /* ---------- drawing ---------- */
  function carDraw(c, t) {
    const sp = spacing(c.y), w = sp * .9, im = IMG[CARS[c.lane - 1]]; if (!im.complete || !im.naturalWidth) return; const h = w * asp(CARS[c.lane - 1]), x = laneX(c.lane, c.y), s = pre(CARS[c.lane - 1], 120);
    const col = ['255,60,60', '60,110,255', '255,210,60', '60,255,90', '170,70,255', '255,150,40', '40,230,255'][c.lane - 1];
    const bob = Math.sin(t * 15 + c.lane * 2 + c.base) * Math.min(1, spacing(c.y) / 90) * .7 + (c.brake ? 1.4 : 0), cy = c.y + bob;
    // contact shadow
    ctx.fillStyle = 'rgba(0,0,10,.42)'; ctx.beginPath(); ctx.ellipse(x, c.y + 1, w * .46, h * .1, 0, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    // headlight beams on the wet road (toward the viewer)
    const bm = ctx.createLinearGradient(0, c.y - h * .25, 0, c.y + h * 1.7); bm.addColorStop(0, 'rgba(255,245,200,.07)'); bm.addColorStop(1, 'rgba(255,245,200,0)'); ctx.fillStyle = bm; ctx.beginPath(); ctx.moveTo(x - w * .34, c.y - h * .25); ctx.lineTo(x + w * .34, c.y - h * .25); ctx.lineTo(x + w * .78, c.y + h * 1.7); ctx.lineTo(x - w * .78, c.y + h * 1.7); ctx.fill();
    // underglow
    ctx.save(); ctx.translate(x, c.y); ctx.scale(1, .22); const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * .6); rg.addColorStop(0, 'rgba(' + col + ',.08)'); rg.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, w * .6, 0, 7); ctx.fill(); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    // wet-road reflection
    if (s) { ctx.save(); ctx.globalAlpha = .1; ctx.translate(x, c.y + 2); ctx.scale(1, -.38); ctx.drawImage(s, -w / 2, -h, w, h); ctx.restore(); }
    if (s) ctx.drawImage(s, x - w / 2, cy - h, w, h);
    // rain spray off the tyres
    ctx.globalCompositeOperation = 'lighter'; for (const sx of [-.32, .32]) { const sg = ctx.createRadialGradient(x + w * sx, c.y - 2, 0, x + w * sx, c.y - 2, w * .22); sg.addColorStop(0, 'rgba(230,235,240,.1)'); sg.addColorStop(1, 'rgba(200,220,255,0)'); ctx.fillStyle = sg; ctx.fillRect(x + w * sx - w * .22, c.y - w * .22, w * .44, w * .3); } ctx.globalCompositeOperation = 'source-over';
    if (c.brake) { ctx.fillStyle = 'rgba(255,40,30,.9)'; ctx.fillRect(x - w * .3, c.y - h * .3, w * .12, h * .08); ctx.fillRect(x + w * .18, c.y - h * .3, w * .12, h * .08); }
  }
  function henDraw(t) {
    if (hen.a <= 0) return; const s = pre('hen', HW), h = HW * asp('hen'); if (!s) return; const x = hen.x, y = hen.y;
    if (hen.mode !== 'dead' && G.state !== 'dead') { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, CY + 4, 26, 6, 0, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(x, y + 3); ctx.rotate(hen.rot * Math.PI / 180); ctx.scale(hen.sx, hen.sy); ctx.globalAlpha = hen.a;
    if (G.state !== 'dead') { ctx.save(); ctx.scale(1, -.45); ctx.globalAlpha = .18 * hen.a; ctx.drawImage(s, -HW * .5, -h * .04, HW, h); ctx.restore(); }
    ctx.globalAlpha = hen.a; const ph = hen.ph || 0, mv = G.state === 'hop' ? 1 : .25, split = .6, sw = s.width, sh = s.height, topH = h * split, sy0 = sh * split, lg = Math.sin(ph), lift = Math.max(0, lg) * 3.2 * mv;
    ctx.drawImage(s, 0, sy0 - sh * .04, sw, sh - sy0 + sh * .04, -HW * .5 + lg * 5.5 * mv, -h * (1 - split) - h * .04 - lift * .3, HW, h * (1 - split) + h * .04);   // legs scissor
    ctx.drawImage(s, 0, 0, sw, sy0, -HW * .5, -h * .96 - Math.abs(lg) * 2.2 * mv, HW, topH + h * .0);                 // body bobs
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawRoad(t) {
    ctx.save(); ctx.lineCap = 'butt';
    // lane lines (dashed, scrolling toward viewer)
    const sc = (t * .55) % 1;
    for (let b = 0; b <= NL; b++) {
      const edge = b === 0 || b === NL, bi = b + .5;
      if (edge) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(laneX(bi, Y0), Y0); ctx.lineTo(laneX(bi, H + 10), H + 10); ctx.stroke(); continue; }
      for (let n = 0; n < 12; n++) { const u = ((n + sc) / 12), y1 = Y0 + Math.pow(u, 1.7) * (H + 20 - Y0), L = 3 + u * 34, y2 = y1 + L; ctx.strokeStyle = 'rgba(255,255,255,' + (.25 + u * .6).toFixed(2) + ')'; ctx.lineWidth = .8 + u * 3.4; ctx.beginPath(); ctx.moveTo(laneX(bi, y1), y1); ctx.lineTo(laneX(bi, y2), y2); ctx.stroke(); }
    }
    // zebra crossing (lower area)
    const zy0 = CY - 14;
    for (let b = 0; b <= NL + 1; b++) { const bi = b - .02; const cx0 = laneX(bi + .5 - .5, zy0), a0 = laneX(b + .5 - .2, zy0), a1 = laneX(b + .5 + .2, zy0), c0 = laneX(b + .5 - .2, H + 10), c1 = laneX(b + .5 + .2, H + 10);
      const gr = ctx.createLinearGradient(0, zy0, 0, H); gr.addColorStop(0, 'rgba(250,248,235,.6)'); gr.addColorStop(1, 'rgba(255,253,240,.95)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(a0, zy0); ctx.lineTo(a1, zy0); ctx.lineTo(c1, H + 10); ctx.lineTo(c0, H + 10); ctx.fill(); }
    ctx.restore();
  }
  function plate(i, t) {
    const x = px(i), y = CY + 34, w = 64, h = 22, done = i <= G.step && G.state !== 'idle' && G.state !== 'enter', nxt = i === G.step + 1 && (G.state === 'wait' || G.state === 'pending' || G.state === 'hop');
    ctx.save(); ctx.shadowColor = nxt ? 'rgba(255,210,60,.9)' : 'rgba(0,0,0,.6)'; ctx.shadowBlur = nxt ? 9 : 4;
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2); if (done) { g.addColorStop(0, '#46d85a'); g.addColorStop(1, '#16801e'); } else if (nxt) { g.addColorStop(0, '#6a46c8'); g.addColorStop(1, '#2e1a78'); } else { g.addColorStop(0, '#2c2470'); g.addColorStop(1, '#14103c'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, 8) : ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.restore();
    ctx.strokeStyle = done ? '#b6ff9a' : nxt ? '#ffd23a' : '#7a6ad8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, 8) : ctx.rect(x - w / 2, y - h / 2, w, h); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '800 14px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(M[i - 1].toFixed(2) + 'x', x, y + 1);
  }
  function draw(now) {
    const t = now / 1000; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    const sk = G.shake * 4 * S * DPR; ctx.setTransform(S * DPR, 0, 0, S * DPR, sk ? rnd(-sk, sk) : 0, sk ? rnd(-sk, sk) : 0);
    drawScenery(t);
    drawRoad(t);
    for (let i = 1; i <= NL; i++) plate(i, t);
    // depth-sorted cars + chicken
    const items = cars.map(c => ({ y: c.y, c })); items.push({ y: hen.y > CY + 40 ? hen.y : CY + .5, h: true });
    items.sort((a, b) => a.y - b.y); for (const it of items) it.h ? henDraw(t) : carDraw(it.c, t);
    // particles
    for (const p of particles) {
      const u = p.age / p.life;
      if (p.k === 'sp') { ctx.globalAlpha = 1 - u; ctx.fillStyle = '#cfe4ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      else if (p.k === 'w') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = 1 - u * u; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.8, p.r * .8, 0, 0, 7); ctx.fill(); ctx.restore(); }
      else if (p.k === 'c') { const cs = pre('coin2', p.r * 2); if (cs) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * .3); ctx.scale(1, Math.abs(Math.cos(p.rot)) * .8 + .2); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.drawImage(cs, -p.r, -p.r * asp('coin2'), p.r * 2, p.r * 2 * asp('coin2')); ctx.restore(); } }
    }
    ctx.globalAlpha = 1;
    if (G.flash > 0) { ctx.fillStyle = 'rgba(' + G.flashC + ',' + (G.flash * .5).toFixed(3) + ')'; ctx.fillRect(-20, -20, W + 40, H + 40); }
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
    $('autoVal').textContent = st.auto ? st.auto.toFixed(2) + 'x' : 'Off'; $('betVal').textContent = fmt(st.bet); $('jpVal').textContent = fmt(st.bet * M[M.length - 1]);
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
  const host = A.host;
  const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  $('wallet').onclick = () => { Sfx.click(); if (host) host.openWallet(); };
  function openProfile() { const h = A.getHistory(), w = h.filter(x => x.win > 0).length; modal('My Profile', '<div style="text-align:center"><img src="assets/img/me.png" style="width:70px;height:70px;border-radius:50%;border:3px solid #2e75ff"></div><div class="big">' + fmt(st.balance) + ' ETB</div><div class="hrow"><span>Rounds played</span><span>' + h.length + '</span></div><div class="hrow"><span>Cash-outs</span><span class="win">' + w + '</span></div><div class="hrow"><span>Hit</span><span class="lose">' + (h.length - w) + '</span></div>'); }
  $('avatar').onclick = () => { Sfx.click(); openProfile(); };
  function openHistory() { const h = A.getHistory().slice().reverse(); modal('Round History', '<div class="body">' + (h.length ? h.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmt(b.bet) + ' ETB</small></span><span>' + (b.mult ? b.mult.toFixed(2) + 'x' : 'Hit @' + b.step) + '</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmt(b.bet)) + '</span></div>').join('') : '<p style="text-align:center">No rounds yet.</p>') + '</div>'); }
  async function openRanking() { const L = await A.getLeaderboard().catch(() => []); modal('Recent Wins', '<div class="body">' + L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + esc(r.name) + '</span><span>' + r.mult.toFixed(2) + 'x</span><span class="win">' + fmt(r.win) + '</span></div>').join('') + '</div>', null, 'ranking'); }
  function openGames() { if (G.state === 'idle' && host) host.exit('lobby'); else toast('Finish the round first', true); }
  function openRules() { modal('How to Play', '<div class="body"><p>1. Set your bet and press <b>Play</b>.</p><p>2. The hen crosses a sunny 7-lane country road, one lane at a time. Each lane she survives raises the multiplier: ' + M.map(m => m.toFixed(2) + 'x').join(' \u2192 ') + '.</p><p>3. Press <b>Cash Out</b> whenever she stands on a lane to take bet \u00d7 multiplier.</p><p>4. If a car gets her, the bet is lost. <b>Auto Stop</b> cashes out at the chosen multiplier. <b>Jump</b> (or tap the road / press Space) makes the hen cross the next lane \u2014 you decide when.</p></div>'); }
  function openAuto() { modal('Auto Stop', '<div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (st.auto === x ? ' sel' : '') + '" data-x="' + x + '">' + (x ? x.toFixed(2) + 'x' : 'Off') + '</button>').join('') + '</div>', m => { m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); st.auto = +b.dataset.x; sset(K + 'auto', st.auto); updateHud(); toast(st.auto ? 'Auto Stop at ' + st.auto.toFixed(2) + 'x' : 'Auto Stop off'); closeModal(); }); }); }
  function openBetModal() { if (G.state !== 'idle') { toast('Bet is locked during the round', true); return; } modal('Your Bet', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><div class="grid">' + [10, 50, 100, 500, 1000, 5000].map(v => '<button class="cc" data-v="' + v + '">' + v + '</button>').join('') + '</div><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { i.value = b.dataset.v; }); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
  $('autoBtn').onclick = () => { Sfx.click(); if (G.state !== 'idle') { toast('Auto Stop changes apply to the next round', true); } openAuto(); };
  $('jackpot').onclick = () => { Sfx.click(); modal('Max Win', '<div class="big">' + fmt(st.bet * M[M.length - 1]) + ' ETB</div><div class="body"><p style="text-align:center">Cross all 7 lanes (<b>' + M[M.length - 1].toFixed(2) + 'x</b>)</p></div>'); };
  $('logo').onclick = () => { Sfx.click(); openRules(); }; $('brand').onclick = () => { Sfx.click(); if (G.state === 'idle' && host) host.exit('lobby'); else toast('Finish the round first', true); };
  document.querySelectorAll('#nav [data-nav]').forEach(b => b.onclick = () => { Sfx.click(); closeDrawer(); const n = b.dataset.nav; if (n === 'home') { closeModal(); setNav('home'); } else if (n === 'games') openGames(); else if (n === 'ranking') openRanking(); });
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset(K + 'haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'auto') openAuto(); else if (a === 'history') openHistory(); else if (a === 'ranking') openRanking(); else if (a === 'rules') openRules();
    else if (a === 'fullscreen') { closeDrawer(); fullscreen(); } else if (a === 'lobby') openGames();
  });
  A.on('balance', d => { st.balance = d.balance; });

  /* ---------- boot ---------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; try { update(dt, now); draw(now); } catch (e) { console.error(e); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } const k = G.state + G.step + G.paused; if (k !== hudKey) { hudKey = k; updateHud(); } requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); tg.setHeaderColor && tg.setHeaderColor('#071448'); tg.setBackgroundColor && tg.setBackgroundColor('#04052a'); } catch (e) {} }
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { for (const k in cache) delete cache[k]; fit(); }, 120); }); fit();
    const s = await A.getState(); st.balance = s.balance; shownBal = s.balance; $('balance').textContent = fmt(shownBal);
    s.history.slice(-4).forEach(h => st.chips.push(h.mult || 'x')); renderChips();
    for (let i = 0; i < 12; i++) { const l = 1 + (i % NL); cars.push({ lane: l, y: rnd(Y0 + 10, CY - 30), base: rnd(105, 185), v: rnd(100, 170), kill: false, rush: false, brake: 0 }); }
    reset(); if (s.active) { G.state = 'wait'; G.step = s.step; st.betLocked = st.bet = s.bet; status('Round resumed'); } updateHud(); document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true }); requestAnimationFrame(loop);
  }
  boot(); window.__CR = { st, G, hen, A, cars };
})();
