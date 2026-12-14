/* Pinko (Tolo Birr) - REAL betting. The design is the Pinko demo as sent. Every result (slot, path, multiplier, payout, balance) comes from the game server
   through window.PinkoAdapter -> window.parent.__pkHost (kdm_pinko_live.js); this file only animates what the server returned. */
(function () {
  'use strict';
  const C = window.PINKO_CONFIG, A = window.PinkoAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const DW = 836, DH = 470; let S = 1, DPR = 1;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtM = m => { m = Number(m) || 0; const t = m >= 100 ? String(Math.round(m)) : m >= 10 ? m.toFixed(1) : m.toFixed(2); return (t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t) + 'x'; };
  const tg = (window.Telegram && window.Telegram.WebApp) || (() => { try { return window.parent.Telegram && window.parent.Telegram.WebApp; } catch (e) { return null; } })();
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const K = 'pinko.';
  const st = { balance: 0, bet: clamp(parseFloat(sget(K + 'bet', C.defaultBet)) || C.defaultBet, C.minBet, C.maxBet), haptic: sget(K + 'haptic', '1') !== '0', auto: 0, autoLeft: 0 };
  let shownBal = 0, balTarget = 0, lastT = performance.now(), bg = null, balls = [], particles = [], pops = [], banner = null, shake = 0, flash = 0, autoTimer = 0, pending = 0, lastStart = 0, lastRes = null, fatal = false;

  /* ---------- sprites ---------- */
  const IMG = {};['dealer', 'logo', 'ball', 'wcoin', 'coinB', 'bgreal'].forEach(n => { const i = new Image(); let tries = 0; i.onerror = () => { if (tries++ < 6) setTimeout(() => { i.src = 'assets/img/' + n + '.png?r=' + tries; }, 600 * tries); }; i.onload = () => { if (n === 'bgreal' && S) buildBg(); }; i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, w) {
    const im = IMG[name]; if (!im || !im.complete || !im.naturalWidth) return null; const px = Math.max(8, Math.ceil(w * S * DPR / 8) * 8), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, cw = im.naturalWidth, ch = im.naturalHeight;
    while (cw / 2 >= px) { const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh; }
    return (cache[key] = src);
  }
  const asp = n => IMG[n].naturalHeight / IMG[n].naturalWidth;
  function spr(n, cx, cy, w, rot, alpha) { const s = pre(n, w); if (!s) return; const h = w * asp(n); ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(rot); if (alpha !== undefined) ctx.globalAlpha = alpha; ctx.drawImage(s, -w / 2, -h / 2, w, h); ctx.restore(); }

  /* ---------- geometry ---------- */
  const CX = 474, PITCH = 47, ROWS = 8, Y0 = 122, DY = 23.7, SLOT_Y = 308, SLOT_H = 64, NS = 11, BALL_R = 10;
  const FIELD = [[399, 104], [549, 104], [719, 300], [229, 300]];
  const SC = ['#ffc21a', '#9a3aff', '#2a7aff', '#22c03a', '#e02a2a', '#2a7aff', '#e02a2a', '#22c03a', '#2a7aff', '#9a3aff', '#ffc21a'];
  const pegs = []; for (let k = 0; k < ROWS; k++) for (let i = 0; i < k + 3; i++) pegs.push({ x: CX + (i - (k + 2) / 2) * PITCH, y: Y0 + k * DY, row: k, hit: 0 });
  const pegAt = (k, x) => pegs.find(p => p.row === k && Math.abs(p.x - x) < 1);
  const slotX = i => CX + (i - 5) * PITCH, slots = Array.from({ length: NS }, () => ({ press: 0, glow: 0 }));
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  function fit() {
    const vw = innerWidth, vh = innerHeight, rotated = vh > vw * 1.05, aw = rotated ? vh : vw, ah = rotated ? vw : vh; S = Math.min(ah / DH, aw / DW);
    if (rotated) stage.style.transform = 'translate(' + (vw - (vw - DH * S) / 2) + 'px,' + ((vh - DW * S) / 2) + 'px) rotate(90deg) scale(' + S + ')'; else stage.style.transform = 'translate(' + ((vw - DW * S) / 2) + 'px,' + ((vh - DH * S) / 2) + 'px) scale(' + S + ')';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(DW * S * DPR); cv.height = Math.round(DH * S * DPR); buildBg();
  }
  function chipStack(g, x, y, n, col) { for (let i = 0; i < n; i++) { const yy = y - i * 5.5; g.fillStyle = '#00000055'; g.beginPath(); g.ellipse(x, yy + 3, 21, 7, 0, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(x, yy + 3, 20, 6.5, 0, 0, Math.PI); g.lineTo(x - 20, yy - 2); g.ellipse(x, yy - 2, 20, 6.5, 0, Math.PI, 0, true); g.fill(); g.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { const a = Math.PI * (k + .25) / 8; g.fillRect(x + Math.cos(a) * 19 - 1.8, yy + 1 + Math.sin(a) * 5.5, 3.6, 3.2); } g.fillStyle = col; g.beginPath(); g.ellipse(x, yy - 2, 20, 6.5, 0, 0, 7); g.fill(); g.strokeStyle = '#ffffff88'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, yy - 2, 14, 4.4, 0, 0, 7); g.stroke(); } }
  function buildBg() {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const g = bg.getContext('2d'); g.scale(S * DPR, S * DPR);
    const sky = g.createLinearGradient(0, 0, 0, DH); sky.addColorStop(0, '#2a0a5a'); sky.addColorStop(.5, '#4a1288'); sky.addColorStop(1, '#1a0638'); g.fillStyle = sky; g.fillRect(0, 0, DW, DH);
    let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    // columns / pillars
    for (const x of [8, 120, 335, 575, 700, 800]) { const gg = g.createLinearGradient(x, 0, x + 40, 0); gg.addColorStop(0, 'rgba(255,120,220,0)'); gg.addColorStop(.5, 'rgba(255,140,230,.18)'); gg.addColorStop(1, 'rgba(255,120,220,0)'); g.fillStyle = gg; g.fillRect(x, 20, 40, 360); }
    // bokeh
    const cols = ['255,90,200', '120,120,255', '255,200,80', '180,90,255', '80,200,255']; for (let i = 0; i < 70; i++) { const x = r() * DW, y = r() * 330, rad = 6 + r() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const c = cols[i % 5]; gr.addColorStop(0, 'rgba(' + c + ',.75)'); gr.addColorStop(.7, 'rgba(' + c + ',.35)'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    if (IMG.bgreal && IMG.bgreal.complete && IMG.bgreal.naturalWidth) { g.globalAlpha = .95; g.drawImage(IMG.bgreal, 0, 0, DW, DH); g.globalAlpha = 1; }
    // table
    const tb = g.createLinearGradient(0, 380, 0, DH); tb.addColorStop(0, '#3a1280'); tb.addColorStop(1, '#10042a'); g.fillStyle = tb; g.fillRect(0, 380, DW, 90);
    const vg = g.createRadialGradient(DW / 2, 220, 260, DW / 2, 220, 620); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,0,30,.35)'); g.fillStyle = vg; g.fillRect(0, 0, DW, DH);
    // chip stacks
  }

  /* ---------- balls ---------- */
  const TURBO = 1;
  function makeBall(res) {
    const d = res.path, off = 23.5 * (2 * (d[0] + d[1]) - 2), way = [{ x: CX, y: 96 }, { x: CX + off, y: Y0 - 9 - 1, row: 0 }]; let x = CX + off;
    for (let k = 0; k < ROWS; k++) { x += d[2 + k] ? 23.5 : -23.5; way.push(k < ROWS - 1 ? { x, y: Y0 + (k + 1) * DY - 9 - 1, row: k + 1 } : { x, y: SLOT_Y + 34, slot: true }); }
    return { res, way, seg: 0, t: 0, x: CX, y: 96, r: BALL_R, trail: [], done: false, spin: rnd(0, 6), vs: rnd(-6, 6), fade: 0 };
  }
  function stepBall(b, dt) {
    if (b.done) { b.fade += dt * 5; return b.fade >= 1; }
    const g = 1750; let a = b.way[b.seg], z = b.way[b.seg + 1]; b.t += dt;
    // time to fall: dy = vy0*T + g/2 T^2
    const vy0 = b.seg === 0 ? 0 : -105, dy = z.y - a.y, T = Math.max(.08, (-vy0 + Math.sqrt(vy0 * vy0 + 2 * g * Math.max(1, dy))) / g) * (b.jit || (b.jit = rnd(.96, 1.06)));
    while (b.t >= T) { b.t -= T; b.seg++; b.jit = 0; if (z.row !== undefined) { const p = pegAt(z.row, a.x === undefined ? 0 : z.x - (z.row === 0 ? 0 : 0)); } if (b.seg >= b.way.length - 1) { land(b); return false; } a = b.way[b.seg]; z = b.way[b.seg + 1]; if (a.row !== undefined) hitPeg(a.row, a.x, b); }
    const u = b.t, Tn = Math.max(.08, (-(b.seg === 0 ? 0 : -105) + Math.sqrt(105 * 105 * (b.seg === 0 ? 0 : 1) + 2 * g * Math.max(1, z.y - a.y))) / g) * (b.jit || (b.jit = rnd(.96, 1.06))), vv = b.seg === 0 ? 0 : -105;
    b.x = a.x + (z.x - a.x) * clamp(u / Tn, 0, 1); b.y = a.y + vv * u + .5 * g * u * u; if (b.y > z.y && !z.slot) b.y = z.y;
    b.spin += b.vs * dt; b.trail.push([b.x, b.y]); if (b.trail.length > 9) b.trail.shift(); return false;
  }
  function hitPeg(row, x, b) { const p = pegAt(row, x - (b.way[b.seg].x - x)); const pp = pegs.find(q => q.row === row && Math.abs(q.x - x) < 1.5) || null; if (pp) { pp.hit = 1; for (let i = 0; i < 3; i++) particles.push({ k: 's', x: pp.x, y: pp.y, vx: rnd(-50, 50), vy: rnd(-70, -10), life: .35, age: 0, r: rnd(.8, 1.6) }); } Sfx.peg(row); b.vs = rnd(-9, 9); }
  function land(b) {
    b.done = true; b.x = slotX(b.res.slot); b.y = SLOT_Y + 34; const r = b.res, i = r.slot; slots[i].press = 1; slots[i].glow = 1; balTarget += r.win; lastRes = r;
    pending--; addHistory(r); const big = r.mult >= 10, win = r.mult >= 1;
    pops.push({ x: slotX(i), y: SLOT_Y - 6, text: (win ? '+' : '') + fmt(r.win), col: win ? '#ffe66a' : '#ff9a8a', age: 0 });
    if (r.mult >= 2) { Sfx.win(); for (let k = 0; k < (big ? 22 : 8); k++) { particles.push({ k: 'c', x: slotX(i), y: SLOT_Y, vx: rnd(-130, 130), vy: rnd(-300, -120), life: rnd(.9, 1.5), age: 0, r: rnd(8, 12), rot: rnd(0, 6), vr: rnd(-9, 9) }); setTimeout(() => Sfx.coin(k % 6), k * 45); } flash = Math.max(flash, big ? .5 : .2); }
    else if (r.mult >= 1) Sfx.chip(); else { Sfx.lose(); }
    if (big) { shake = 1; banner = { t: 0, text: r.mult >= 35 ? 'MEGA WIN' : 'BIG WIN', win: r.win }; Sfx.big(); buzz(50); for (let k = 0; k < 60; k++) particles.push({ k: 's', x: rnd(0, DW), y: rnd(-20, 30), vx: rnd(-40, 40), vy: rnd(60, 200), life: rnd(1.6, 2.6), age: 0, r: rnd(1.5, 3.2), col: ['#ffd23a', '#ff4a9a', '#6aff9a', '#6ab0ff'][k % 4] }); }
    buzz(15); updateUi(); if (!pending) setTimeout(syncBalance, 500);
  }

  /* ---------- game flow ---------- */
  const GAP = 950;   // the server allows 12 round starts / 10 s; one drop per 0.95 s stays inside that
  async function drop(fromAuto) {
    Sfx.unlock(); if (fatal || balls.length >= 10 || pending >= 10) return false; if (Date.now() - lastStart < GAP) return false;
    if (st.bet < C.minBet - .001 || st.bet > C.maxBet + .001) { Sfx.error(); stopAuto(); toast('Bet must be ' + fmt(C.minBet) + ' – ' + fmt(C.maxBet) + ' ETB', true); return false; }
    if (st.bet > balTarget + .001) { Sfx.error(); stopAuto(); toast('Not enough balance — tap + to add funds', true); return false; }
    lastStart = Date.now(); balTarget -= st.bet; pending++; updateUi(); let res;
    try { res = await A.drop(st.bet); } catch (e) {
      balTarget += st.bet; pending--; stopAuto(); Sfx.error(); const m = String((e && e.message) || e);
      toast(/insufficient|balance/i.test(m) ? 'Not enough balance' : /rate|too many|429/i.test(m) ? 'Too fast — wait a moment' : /recovered/.test(m) ? 'Previous round closed — drop again' : 'Drop failed — please try again', true); updateUi(); syncBalance(); return false;
    }
    Sfx.chip(); buzz(10); balls.push(makeBall(res)); return true;
  }
  async function syncBalance() { if (balls.some(b => !b.done) || pending) return; try { const b = await A.balance(); if (!pending && !balls.some(x => !x.done)) { balTarget = b; st.balance = b; } } catch (e) {} }
  function stopAuto() { st.auto = 0; st.autoLeft = 0; clearInterval(autoTimer); autoTimer = 0; updateUi(); }
  function autoTick() { if (!st.autoLeft) { stopAuto(); return; } if (balls.length >= 3) return; drop(true).then(ok => { if (ok) { st.autoLeft--; if (!st.autoLeft) stopAuto(); else updateUi(); } }); }

  /* ---------- history ---------- */
  const DOTS = ['#e02a2a', '#2a7aff', '#ffc21a', '#9a3aff', '#22c03a', '#f0e8d0'];
  let hist = [];
  const dots = slot => [slot % 6, (slot + 2) % 6, (slot * 3 + 1) % 6];
  function addHistory(r) { hist.unshift({ d: dots(r.slot), m: r.mult, nw: 1 }); hist = hist.slice(0, 5); renderHist(); }
  function renderHist() { if (!hist.length) { $('histRows').innerHTML = '<div class="hr none">Your drops will appear here</div>'; return; } $('histRows').innerHTML = hist.map(h => '<div class="hr' + (h.nw ? ' new' : '') + '">' + h.d.map(c => '<i class="d" style="background:radial-gradient(circle at 35% 30%,#fff9,' + DOTS[c] + ' 55%,#000a)"></i>').join('') + '<b style="color:' + (h.m >= 10 ? '#ffd23a' : '#fff') + '">' + fmtM(h.m) + '</b></div>').join(''); hist.forEach(h => h.nw = 0); }

  /* ---------- update ---------- */
  function update(dt) {
    shake = Math.max(0, shake - dt * 2.2); flash = Math.max(0, flash - dt * 2); slots.forEach(s => { s.press = Math.max(0, s.press - dt * 3); s.glow = Math.max(0, s.glow - dt * 1.4); }); pegs.forEach(p => { p.hit = Math.max(0, p.hit - dt * 4); });
    for (let i = balls.length - 1; i >= 0; i--) if (stepBall(balls[i], dt)) balls.splice(i, 1);
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life || p.y > DH + 20) { particles.splice(i, 1); continue; } if (p.k === 'c') p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot !== undefined) p.rot += p.vr * dt; }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].age += dt; if (pops[i].age > 1.5) pops.splice(i, 1); }
    if (banner) { banner.t += dt; if (banner.t > 2.4) banner = null; }
    if (shownBal !== balTarget) { shownBal += (balTarget - shownBal) * Math.min(1, dt * 7); if (Math.abs(balTarget - shownBal) < .01) shownBal = balTarget; $('balance').textContent = fmt(shownBal); }
  }

  /* ---------- drawing ---------- */
  function poly(pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
  function drawBoard(now) {
    const t = now / 1000;
    // tray
    rr(ctx, 176, 297, 596, 92, 16); const tg1 = ctx.createLinearGradient(0, 297, 0, 389); tg1.addColorStop(0, '#fff0a0'); tg1.addColorStop(.2, '#ffd23a'); tg1.addColorStop(.6, '#b8720a'); tg1.addColorStop(1, '#ffd23a'); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5; ctx.fillStyle = tg1; ctx.fill(); ctx.shadowColor = 'transparent';
    rr(ctx, 184, 304, 580, 78, 12); const tin = ctx.createLinearGradient(0, 304, 0, 382); tin.addColorStop(0, '#0e0a40'); tin.addColorStop(1, '#241a78'); ctx.fillStyle = tin; ctx.fill();
    // field frame
    ctx.save(); ctx.lineJoin = 'round'; poly(FIELD.map(([x, y], i) => [x + (i === 0 ? -6 : i === 1 ? 6 : i === 2 ? 10 : -10), y + (i < 2 ? -6 : 4)])); const fg = ctx.createLinearGradient(0, 98, 0, 304); fg.addColorStop(0, '#fff0a0'); fg.addColorStop(.5, '#ffc21a'); fg.addColorStop(1, '#b8720a'); ctx.fillStyle = fg; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.restore();
    poly(FIELD); const nf = ctx.createLinearGradient(0, 104, 0, 300); nf.addColorStop(0, '#16105a'); nf.addColorStop(.6, '#1e1a80'); nf.addColorStop(1, '#2a2aa8'); ctx.fillStyle = nf; ctx.fill();
    ctx.save(); poly(FIELD); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; const sg = ctx.createRadialGradient(CX, 104, 0, CX, 104, 150); sg.addColorStop(0, 'rgba(255,230,140,.35)'); sg.addColorStop(1, 'rgba(255,230,140,0)'); ctx.fillStyle = sg; ctx.fillRect(300, 100, 350, 220); ctx.restore();
    // entry beam
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const bm = ctx.createLinearGradient(0, 70, 0, 150); bm.addColorStop(0, 'rgba(255,230,120,.0)'); bm.addColorStop(.4, 'rgba(255,230,120,' + (.35 + .1 * Math.sin(t * 5)).toFixed(2) + ')'); bm.addColorStop(1, 'rgba(255,230,120,0)'); ctx.fillStyle = bm; ctx.fillRect(CX - 12, 70, 24, 80); ctx.restore();
    // bulbs along frame
    const edges = [[[392, 98], [556, 98]], [[392, 98], [219, 304]], [[556, 98], [729, 304]]]; let bi = 0; for (const [a, b] of edges) { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 17); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, on = (Math.floor(t * 4) + bi++) % 3 !== 0; ctx.fillStyle = on ? '#fffbd0' : '#a06a10'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); if (on) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, 8); g.addColorStop(0, 'rgba(255,240,150,.55)'); g.addColorStop(1, 'rgba(255,240,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - 8, y - 8, 16, 16); ctx.globalCompositeOperation = 'source-over'; } } }
    // pegs
    for (const p of pegs) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(p.x + 1.2, p.y + 2, 3.8, 0, 7); ctx.fill(); const g = ctx.createRadialGradient(p.x - 1.2, p.y - 1.4, .3, p.x, p.y, 4.2); g.addColorStop(0, '#fff8d0'); g.addColorStop(.5, '#f5b820'); g.addColorStop(1, '#8a5206'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 3.8, 0, 7); ctx.fill(); if (p.hit > 0) { ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 15); gg.addColorStop(0, 'rgba(255,240,150,' + (.9 * p.hit).toFixed(2) + ')'); gg.addColorStop(1, 'rgba(255,200,60,0)'); ctx.fillStyle = gg; ctx.fillRect(p.x - 15, p.y - 15, 30, 30); ctx.globalCompositeOperation = 'source-over'; } }
    // slots
    for (let i = 0; i < NS; i++) { const s = slots[i], x = slotX(i) - 21.5, y = SLOT_Y + s.press * 6 - (s.glow > 0 ? 0 : 0), col = SC[i], m = C.mults[i];
      if (s.glow > 0) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(slotX(i), SLOT_Y + 30, 0, slotX(i), SLOT_Y + 30, 60); g.addColorStop(0, 'rgba(255,255,200,' + (.6 * s.glow).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,255,200,0)'); ctx.fillStyle = g; ctx.fillRect(slotX(i) - 60, SLOT_Y - 30, 120, 120); ctx.globalCompositeOperation = 'source-over'; }
      rr(ctx, x, y, 43, SLOT_H - s.press * 6, 9); const g = ctx.createLinearGradient(0, y, 0, y + SLOT_H); g.addColorStop(0, shade(col, 1.45)); g.addColorStop(.45, col); g.addColorStop(1, shade(col, .55)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = shade(col, 1.7); ctx.lineWidth = 1.6; ctx.stroke();
      rr(ctx, x + 4, y + 3, 35, 12, 6); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
      const lab = fmtM(m); let fs = m < 10 ? 17 : 15.5; ctx.font = '800 ' + fs + 'px Mont, sans-serif'; while (fs > 9 && ctx.measureText(lab).width > 38) { fs -= .5; ctx.font = '800 ' + fs + 'px Mont, sans-serif'; }
      ctx.save(); ctx.font = '800 ' + fs + 'px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(30,0,40,.9)'; const tx = slotX(i), ty = y + 33; ctx.strokeText(lab, tx, ty); ctx.fillStyle = '#fff'; ctx.fillText(lab, tx, ty); ctx.restore(); }
  }
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; if (k > 1) { r = r + (255 - r) * (k - 1); g = g + (255 - g) * (k - 1); b = b + (255 - b) * (k - 1); } else { r *= k; g *= k; b *= k; } return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; }
  function drawBanner(now) { // "Big Wins Big Fun!"
    ctx.save(); ctx.translate(0, 0); ctx.beginPath(); ctx.moveTo(0, 298); ctx.lineTo(168, 292); ctx.lineTo(160, 356); ctx.lineTo(4, 388); ctx.closePath(); const g = ctx.createLinearGradient(0, 292, 168, 388); g.addColorStop(0, '#6a2ae0'); g.addColorStop(1, '#2a0a7a'); ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.translate(82, 340); ctx.rotate(-.12); ctx.font = 'italic 900 22px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#2a0a5a'; const gy = ctx.createLinearGradient(0, -24, 0, 6); gy.addColorStop(0, '#fff6a0'); gy.addColorStop(1, '#ffb41a'); ctx.strokeText('Big Wins', 0, -8); ctx.fillStyle = gy; ctx.fillText('Big Wins', 0, -8); ctx.strokeText('Big Fun!', 6, 20); ctx.fillStyle = '#fff'; ctx.fillText('Big Fun!', 6, 20); ctx.restore();
  }
  function drawBall(b, now) { const a = b.done ? Math.max(0, 1 - b.fade) : 1, w = b.r * 2.1; for (let i = 0; i < b.trail.length; i++) { const [x, y] = b.trail[i], f = i / b.trail.length; ctx.globalAlpha = f * .35 * a; spr('ball', x, y, w * (.4 + f * .5)); } ctx.globalAlpha = 1; ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 4, b.r * .9, b.r * .45, 0, 0, 7); ctx.fill(); ctx.restore(); spr('ball', b.x, b.y, w * (b.done ? a * .9 + .1 : 1), b.spin, a); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 2.4); g.addColorStop(0, 'rgba(255,80,60,' + (.4 * a).toFixed(2) + ')'); g.addColorStop(1, 'rgba(255,80,60,0)'); ctx.fillStyle = g; ctx.fillRect(b.x - 30, b.y - 30, 60, 60); ctx.globalCompositeOperation = 'source-over'; }
  function draw(now) {
    const t = now / 1000; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    const sk = shake * 3 * S * DPR; ctx.setTransform(S * DPR, 0, 0, S * DPR, sk ? rnd(-sk, sk) : 0, sk ? rnd(-sk, sk) : 0);
    // twinkles
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 24; i++) { const x = (i * 97.3) % DW, y = (i * 53.7) % 330, a = .5 + .5 * Math.sin(t * 2 + i * 1.7); ctx.fillStyle = 'rgba(255,230,170,' + (a * .6).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill(); } ctx.globalCompositeOperation = 'source-over';
    // dealer (sways)
    spr('dealer', 65 + 276 / 2, 47.5 + 340 / 2 + Math.sin(t * 1.3) * 1.6, 276, Math.sin(t * .9) * .006);
    drawBoard(now); drawBanner(now);
    // logo + comet ball
    spr('logo', 425, 55 + Math.sin(t * 1.6) * 1.5, 266, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const bx = 630 + Math.sin(t * 1.4) * 3, by = 40 + Math.cos(t * 1.8) * 3, tr = ctx.createLinearGradient(bx, by, bx - 130, by + 40); tr.addColorStop(0, 'rgba(255,160,40,.7)'); tr.addColorStop(1, 'rgba(255,60,160,0)'); ctx.fillStyle = tr; ctx.beginPath(); ctx.moveTo(bx - 4, by - 18); ctx.lineTo(bx - 130, by + 40); ctx.lineTo(bx - 8, by + 14); ctx.fill(); ctx.restore(); spr('ball', bx, by, 40, t);
    // floating coins
    spr('coinB', 748, 270 + Math.sin(t * 1.3) * 5, 64, -.2 + Math.sin(t) * .1); spr('wcoin', 40, 205 + Math.sin(t * 1.1) * 6, 26, Math.sin(t * 1.5) * .3); spr('wcoin', 330, 120 + Math.sin(t * 1.7) * 6, 22, Math.sin(t * 1.2) * .3); spr('wcoin', 626, 190 + Math.sin(t * 1.4 + 2) * 6, 20, Math.sin(t) * .3);
    for (const b of balls) drawBall(b, now);
    for (const p of particles) { const u = p.age / p.life; if (p.k === 's') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - u; ctx.fillStyle = p.col || '#ffe070'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } else { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, Math.abs(Math.cos(p.rot)) * .8 + .2); ctx.globalAlpha = Math.min(1, (1 - u) * 3); const s = pre('wcoin', p.r * 2); if (s) ctx.drawImage(s, -p.r, -p.r, p.r * 2, p.r * 2); ctx.restore(); } }
    for (const p of pops) { const u = p.age / 1.5; ctx.save(); ctx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; ctx.font = '900 17px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a0a5a'; const y = p.y - u * 34; ctx.strokeText(p.text, p.x, y); ctx.fillStyle = p.col; ctx.fillText(p.text, p.x, y); ctx.restore(); }
    if (banner) { const u = banner.t / 2.4, sc = u < .12 ? u / .12 : 1 + .03 * Math.sin(now / 90), a = u > .85 ? (1 - u) / .15 : 1; ctx.save(); ctx.globalAlpha = a; ctx.translate(474, 215); ctx.scale(sc, sc); ctx.font = '900 46px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3a0a7a'; ctx.strokeText(banner.text, 0, 0); const g = ctx.createLinearGradient(0, -24, 0, 24); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffe66a'); g.addColorStop(1, '#ff9a10'); ctx.fillStyle = g; ctx.fillText(banner.text, 0, 0); ctx.font = '900 24px Mont, sans-serif'; ctx.strokeText(fmt(banner.win) + ' ETB', 0, 40); ctx.fillStyle = '#fff'; ctx.fillText(fmt(banner.win) + ' ETB', 0, 40); ctx.restore(); }
    ctx.globalAlpha = 1; if (flash > 0) { ctx.fillStyle = 'rgba(255,230,160,' + (flash * .3).toFixed(3) + ')'; ctx.fillRect(-20, -20, DW + 40, DH + 40); }
  }

  /* ---------- HUD ---------- */
  function updateUi() {
    $('bVal').textContent = fmt(st.bet); $('auto').classList.toggle('on', st.auto > 0); $('autoT').textContent = st.auto ? 'Auto ' + st.autoLeft : 'Auto Play';
    $('drop').classList.toggle('dis', balls.length >= 10); $('bSound').textContent = Sfx.on ? '\u{1F50A}' : '\u{1F507}';
  }
  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 30 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function setBet(v) { st.bet = clamp(Math.round(v * 100) / 100, C.minBet, C.maxBet); sset(K + 'bet', st.bet); updateUi(); }
  function stepBet(d) { const L = C.ladder; let i; if (d > 0) { i = L.findIndex(x => x > st.bet); if (i < 0) i = L.length - 1; } else { i = L.length - 1 - L.slice().reverse().findIndex(x => x < st.bet); if (i >= L.length) i = 0; } setBet(L[i]); }
  $('bMinus').onclick = () => { Sfx.click(); stepBet(-1); }; $('bPlus').onclick = () => { Sfx.click(); stepBet(1); };
  $('bBox').onclick = () => { Sfx.click(); modal('Bet Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><div class="grid">' + [10, 50, 100, 200, 500, 1000].filter(v => v >= C.minBet && v <= C.maxBet).map(v => '<button class="cc" data-v="' + v + '">' + v + '</button>').join('') + '</div><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { i.value = b.dataset.v; }); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; if (v < C.minBet || v > C.maxBet) { toast('Bet must be ' + fmt(C.minBet) + ' – ' + fmt(C.maxBet) + ' ETB', true); } setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); };
  $('drop').onclick = () => drop(false);
  addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && !root.children.length) drop(false); } else if (e.code === 'Escape') { closeDrawer(); closeModal(); } });
  $('auto').onclick = () => { Sfx.click(); const o = C.autoOptions, i = o.indexOf(st.auto); const n = o[(i + 1) % o.length]; clearInterval(autoTimer); autoTimer = 0; st.auto = n; st.autoLeft = n; updateUi(); if (n) { autoTick(); autoTimer = setInterval(autoTick, 1000); } else toast('Auto play off'); };
  $('clear').onclick = () => { Sfx.click(); stopAuto(); hist = []; renderHist(); setBet(C.defaultBet); toast('Cleared'); };
  $('logoBtn').onclick = () => { Sfx.click(); openRules(); };

  /* ---------- modals / drawer ---------- */
  const scrim = $('scrim'), drawer = $('drawer'), root = $('modalRoot');
  function closeDrawer() { drawer.classList.remove('on'); if (!root.children.length) scrim.classList.remove('on'); }
  function closeModal() { const m = root.firstChild; if (!m) return; m.classList.remove('on'); setTimeout(() => m.remove(), 230); scrim.classList.remove('on'); }
  scrim.onclick = () => { closeDrawer(); closeModal(); };
  function modal(title, html, bind) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<button class="x" aria-label="Close">✕</button><h2>' + title + '</h2>' + html; root.appendChild(m); scrim.classList.add('on'); drawer.classList.remove('on'); requestAnimationFrame(() => m.classList.add('on')); m.querySelector('.x').onclick = () => { Sfx.click(); closeModal(); }; if (bind) bind(m); return m; }
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); updateUi(); }
  $('menu').onclick = () => { Sfx.click(); refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); };
  $('bSound').onclick = () => { Sfx.set(!Sfx.on); Sfx.click(); refreshDrawer(); toast(Sfx.on ? 'Sound on' : 'Sound off'); };
  $('wallet').onclick = () => { Sfx.click(); modal('Wallet', '<div class="big">' + fmt(balTarget) + ' ETB</div><p class="note" style="margin:0">Real balance — every drop is paid from and to your Tolo Birr wallet.</p><button class="mbtn" id="dep">Add funds / Open Wallet</button>', m => { m.querySelector('#dep').onclick = () => { Sfx.click(); stopAuto(); A.openWallet(); }; }); };
  async function openRanking() {
    let L = []; try { L = await A.getLeaderboard(); } catch (e) { toast('Could not load ranking', true); return; }
    modal('Ranking', '<div class="body"><p class="note" style="margin:0 0 6px">Biggest real wins, last 24 hours</p>' + (L.length ? L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + r.name + ' <small>· ' + fmtM(r.multiplier) + '</small></span><span class="win">' + fmt(r.payout) + ' ETB</span></div>').join('') : '<p style="text-align:center">No wins yet — be the first!</p>') + '</div>');
  }
  async function openHistory() {
    let h = []; try { h = await A.getRounds(); } catch (e) { toast('Could not load history', true); return; }
    modal('Round History', '<div class="body">' + (h.length ? h.map(b => { const w = b.payout > b.stake; return '<div class="hrow"><span>' + String(b.created_at || '').slice(11, 16) + ' <small>· ' + fmtM(b.multiplier) + '</small></span><span>' + fmt(b.stake) + '</span><span class="' + (w ? 'win' : 'lose') + '">' + (w ? '+' : '') + fmt(b.payout) + '</span></div>'; }).join('') : '<p style="text-align:center">No drops yet.</p>') + '</div>');
  }
  /* chance of each slot = C(10,k)/1024 (ten fair 50/50 pegs) - shown so the table is honest about how rare the big slots are */
  const CH = k => { let c = 1; for (let i = 0; i < k; i++) c = c * (10 - i) / (i + 1); return c / 1024 * 100; };
  const fmtCh = p => p >= 10 ? p.toFixed(1) + '%' : p >= 1 ? p.toFixed(1) + '%' : p.toFixed(2) + '%';
  function openRules() {
    modal('How to Play', '<div class="body"><p style="margin:0 0 8px">Set your bet, press <b>Drop Ball</b> and watch it bounce through the pegs into a multiplier slot. Your payout is <b>bet × multiplier</b>, paid to your real wallet. Use <b>Auto Play</b> to drop balls one after another.</p><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center">' + C.mults.map((m, i) => '<span style="min-width:56px;text-align:center;padding:5px 0;border-radius:8px;font-weight:900;background:' + SC[i] + ';text-shadow:0 1px 3px #000">' + fmtM(m) + '<br><small style="font-weight:700;opacity:.9">' + fmtCh(CH(i)) + '</small></span>').join('') + '</div><p class="note">Under each multiplier: the chance the ball lands there. The server drops the ball (every peg is a fair 50/50) and these are exactly the multipliers it pays — the house edge (' + (C.edge * 100).toFixed(0) + '%, return to player ' + ((1 - C.edge) * 100).toFixed(0) + '%) is already included. At bet ' + fmt(st.bet) + ' ETB the top slot pays ' + fmt(st.bet * Math.max.apply(null, C.mults)) + ' ETB.</p></div>');
  }
  function openProof() {
    const r = lastRes; modal('Last Round Proof', r ? '<div class="body"><div class="hrow"><span>Round</span><span>' + (r.round_code || '—') + '</span></div><div class="hrow"><span>Slot / paid</span><span>' + fmtM(r.mult) + ' · ' + fmt(r.win) + ' ETB</span></div><p class="note" style="text-align:left;margin:8px 0 0">Commit (published before the drop)</p><div class="mono">' + (r.commit || '—') + '</div><p class="note" style="text-align:left;margin:0">Server seed (revealed after the drop) — SHA-256 of it equals the commit</p><div class="mono">' + (r.seed || '—') + '</div></div>' : '<p style="text-align:center">Drop a ball first.</p>');
  }
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset(K + 'haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'history') openHistory(); else if (a === 'ranking') openRanking(); else if (a === 'rules') openRules(); else if (a === 'proof') openProof(); else if (a === 'fullscreen') { closeDrawer(); fullscreen(); }
    else if (a === 'exit') { stopAuto(); A.exit(); }
  });

  /* ---------- boot ---------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; try { update(dt); draw(now); } catch (e) { console.error(e); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } requestAnimationFrame(loop); }
  function die(msg) { fatal = true; const f = $('fatal'); f.textContent = msg; f.classList.add('on'); }
  async function boot() {
    if (tg) { try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); tg.setHeaderColor && tg.setHeaderColor('#1a0638'); tg.setBackgroundColor && tg.setBackgroundColor('#1a0638'); } catch (e) {} }
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { for (const k in cache) delete cache[k]; fit(); }, 120); }); fit();
    requestAnimationFrame(loop);
    if (!C.ready) { die('Pinko opens from the Tolo Birr lobby (wallet and game server required).'); return; }
    let s; try { s = await A.getState(); } catch (e) { die('Could not load your wallet. Please go back to the lobby and try again.'); return; }
    st.balance = balTarget = shownBal = s.balance; $('balance').textContent = fmt(shownBal);
    if (s.history && s.history.length) hist = s.history.slice().reverse().map(r => ({ d: dots(r.slot), m: r.multiplier })).slice(0, 5);
    st.bet = clamp(st.bet, C.minBet, C.maxBet); renderHist(); updateUi(); document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
  }
  boot(); window.__PK = { st, A, balls, slots, drop: () => drop(false), get bal() { return balTarget; }, get pending() { return pending; }, get last() { return lastRes; } };
})();
