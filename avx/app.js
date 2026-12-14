/* Tolo Birr (Plane) — frontend only. All outcomes come from window.LuckBirrAdapter. */
(function () {
  'use strict';
  const C = window.LUCKBIRR_CONFIG, A = window.LuckBirrAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const W = 470; let H = 836, S = 1, DPR = 1;
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtBet = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tg = (() => { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent && window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } })();
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---------------- state ---------------- */
  const mkSlot = i => ({ bet: Math.max(C.minBet, parseFloat(sget('luckbirr.plane.bet' + i, C.defaultBet)) || C.defaultBet), myBet: null, queued: false, cashed: null, auto: null, el: null, key: '' });
  const st = {
    phase: 'waiting', roundId: 0, startedAt: 0, endsAt: 0, k: 0.12, balance: C.startBalance,
    slots: [mkSlot(0), mkSlot(1)], hist: [], mult: 1, crashM: 1, haptic: sget('luckbirr.plane.haptic', '1') !== '0', myBets: []
  };
  try { st.myBets = JSON.parse(sget('luckbirr.plane.bets', '[]')); } catch (e) {}
  let shownBal = st.balance;

  /* ---------------- layout ---------------- */
  const GX0 = 47, GX1 = 460, GT = 233;
  const gyb = () => H - 314;
  function fit() {
    const vw = innerWidth, vh = innerHeight;
    S = Math.min(vw / W, vh / 760);
    H = Math.min(Math.round(vh / S), 1100);
    const left = (vw - W * S) / 2, top = Math.max(0, (vh - H * S) / 2);
    stage.style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + S + ');left:' + left + 'px;top:' + top + 'px';
    DPR = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    buildWorld();
  }

  /* ---------------- scene assets ---------------- */
  const planeImg = new Image(), PW = 228.5, PH = 104.25; let planeOK = false;
  planeImg.onload = () => { planeOK = true; }; planeImg.src = 'assets/img/plane.png';
  const HUB = { x: .985, y: .165 }, EXH = { x: .10, y: .80 }, GLOW = { x: .28, y: .93 };
  let clouds = [], dust = [];
  function mkCloud(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), n = 28 + (w / 7 | 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = w * (.1 + .8 * t) + rnd(-8, 8), bell = Math.sin(Math.PI * t) * .5 + .5, r = h * rnd(.12, .3) * bell + 6, y = h * .68 - r * rnd(.1, .8);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-atop'; const lg = g.createLinearGradient(0, 0, 0, h);
    lg.addColorStop(0, '#6a3a40'); lg.addColorStop(.5, '#3a1c20'); lg.addColorStop(1, '#120709'); g.fillStyle = lg; g.fillRect(0, 0, w, h); return c;
  }
  function buildWorld() {
    const b = gyb(), sp = [mkCloud(300, 110), mkCloud(240, 90), mkCloud(200, 80)]; clouds = [];
    [[-60, b - 18, 1.1, .9], [120, b - 4, 1.2, 1], [300, b - 14, 1, .85], [420, b - 8, 1.1, .9], [-10, b + 18, 1.3, 1], [200, b + 26, 1.2, 1], [360, b + 24, 1.3, 1]].forEach(([x, y, s, sp2], i) => clouds.push({ spr: sp[i % 3], x, y, s, z: sp2 }));
    dust = Array.from({ length: 40 }, () => ({ x: rnd(0, W), y: rnd(100, b), r: rnd(.5, 1.5), p: rnd(0, 7), v: rnd(4, 14) }));
  }

  /* ---------------- flight model ---------------- */
  const pl = { x: 160, y: 480, rot: -4, sc: 1, vis: 1, mode: 'idle', fly: 0, ex: 0, prop: 0 };
  let particles = [], coins = [], flash = 0, ymaxCur = 5, lastT = performance.now(), tAcc = 0, rays = 0, endPt = [GX0, 520];
  function curMult() { return st.phase === 'flying' ? Math.exp(st.k * Math.max(0, (Date.now() - st.startedAt) / 1000)) : st.phase === 'crashed' ? st.crashM : 1; }
  const timeSec = () => st.phase === 'flying' ? Math.max(0, (Date.now() - st.startedAt) / 1000) : st.phase === 'crashed' ? Math.log(st.crashM) / st.k : 0;
  function niceMax(m) { const L = [5, 10, 20, 50, 100, 200, 500, 1000]; for (const v of L) if (m * 1.12 <= v) return v; return Math.ceil(m * 1.2 / 100) * 100; }
  const yOf = v => gyb() - v * (gyb() - GT - 9) / ymaxCur;
  const tMaxOf = t => Math.max(6.5, t);
  function pt(t, tMax) { return [GX0 + (t / tMax) * (GX1 - GX0), yOf(Math.exp(st.k * t))]; }
  const ang = () => pl.rot * Math.PI / 180;
  function local(nx, ny) { const w = PW * pl.sc, h = PH * pl.sc, a = ang(), dx = (nx - .5) * w, dy = (ny - .5) * h; return [pl.x + dx * Math.cos(a) - dy * Math.sin(a), pl.y + dx * Math.sin(a) + dy * Math.cos(a)]; }
  function emit(o) { if (particles.length < 220) particles.push(o); }

  function update(dt, now) {
    const t = now / 1000, m = curMult(); st.mult = m;
    const sec = timeSec(), flying = st.phase === 'flying';
    const target = niceMax(st.phase === 'waiting' ? 1 : m); ymaxCur += (target - ymaxCur) * Math.min(1, dt * 2.2);
    const tMax = tMaxOf(sec); endPt = pt(sec, tMax);
    rays += dt * .05;
    if (st.phase === 'crashed') {
      pl.fly += dt; pl.x += (160 + pl.fly * 620) * dt; pl.y -= (60 + pl.fly * 420) * dt; pl.rot = -8 - pl.fly * 24; if (pl.x > W + 260 || pl.y < -200) pl.vis = 0;
    } else if (pl.mode === 'enter') {
      pl.ex += dt / 1.2; const e = 1 - Math.pow(1 - Math.min(1, pl.ex), 3), tx = 160, ty = gyb() - 36;
      pl.x = -200 + (tx + 200) * e; pl.y = ty + (1 - e) * 30; pl.rot = -4 + (1 - e) * 6; pl.vis = 1; if (pl.ex >= 1) pl.mode = 'idle';
    } else {
      const tx = Math.max(GX0 + 112, Math.min(endPt[0] - 130, W - 142)), ty = Math.max(GT + 52, endPt[1] - 36);
      const bob = Math.sin(t * 2.1) * (flying ? 5 : 3), bob2 = Math.sin(t * 1.3) * 3;
      pl.x += (tx + bob2 - pl.x) * Math.min(1, dt * 9); pl.y += (ty + bob - pl.y) * Math.min(1, dt * 9);
      pl.rot = -4 - (flying ? Math.min(8, Math.log(m + 1) * 3) : 0) + Math.sin(t * 1.6) * 1.2; pl.vis = 1;
    }
    pl.prop += dt * 60;
    // smoke from tail + exhaust glow sparks
    if (pl.vis) {
      tAcc += dt * 60 * (flying ? 1 : st.phase === 'crashed' ? 1.4 : .5);
      while (tAcc > 1) {
        tAcc -= 1; const [x, y] = local(EXH.x, EXH.y);
        if (Math.random() < .6) emit({ k: 'm', x, y, vx: rnd(-62, -38), vy: rnd(2, 14), life: rnd(2.2, 3.4), age: 0, r: rnd(7, 12) });
        if (Math.random() < .3) { const [gx, gy] = local(GLOW.x, GLOW.y); emit({ k: 'f', x: gx, y: gy, vx: rnd(-120, -60), vy: rnd(0, 30), life: rnd(.2, .4), age: 0, r: rnd(3, 6) }); }
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'm') { p.r += dt * 7.5; p.vx *= 1 - dt * .15; }
    }
    for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.age += dt; c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 9; if (c.age > 1.3 || c.y > H) coins.splice(i, 1); }
    for (const c of clouds) { c.x -= (flying ? 14 : 6) * c.z * dt; const w = c.spr.width * c.s; if (c.x < -w) c.x = W + rnd(0, 80); }
    for (const d of dust) { d.x -= d.v * dt * (flying ? 3 : 1); if (d.x < -2) { d.x = W + 2; d.y = rnd(100, gyb()); } }
    flash = Math.max(0, flash - dt * 2.4);
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; setBal(shownBal); }
  }

  /* ---------------- drawing ---------------- */
  function draw(now) {
    const t = now / 1000, b = gyb();
    ctx.setTransform(S * DPR, 0, 0, S * DPR, 0, 0);
    ctx.fillStyle = '#0a0a0c'; ctx.fillRect(0, 0, W, H);
    // sunburst rays
    ctx.save(); ctx.translate(W / 2, 170); ctx.rotate(rays);
    for (let i = 0; i < 28; i++) { const a0 = i / 28 * Math.PI * 2, a1 = a0 + Math.PI / 28; ctx.fillStyle = 'rgba(70,70,78,.16)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * 900, Math.sin(a0) * 900); ctx.lineTo(Math.cos(a1) * 900, Math.sin(a1) * 900); ctx.fill(); }
    ctx.restore();
    let g = ctx.createRadialGradient(W / 2, 330, 20, W / 2, 330, 420); g.addColorStop(0, 'rgba(10,10,12,0)'); g.addColorStop(1, 'rgba(5,5,6,.85)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(W / 2, 150, 0, W / 2, 150, 230); g.addColorStop(0, 'rgba(255,50,30,.18)'); g.addColorStop(1, 'rgba(255,50,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 60, W, 300);
    // dust
    for (const d of dust) { ctx.fillStyle = 'rgba(255,255,255,' + (.1 + .15 * Math.abs(Math.sin(t + d.p))).toFixed(3) + ')'; ctx.fillRect(d.x, d.y, d.r, d.r); }
    // grid
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.07)';
    for (let i = 1; i <= 6; i++) { const x = GX0 + i * (GX1 - GX0) / 6.6; ctx.beginPath(); ctx.moveTo(x, GT); ctx.lineTo(x, b); ctx.stroke(); }
    ctx.font = '700 15px Montserrat, Arial'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,.88)';
    for (let i = 1; i <= 5; i++) { const v = i * ymaxCur / 5, y = yOf(v); ctx.beginPath(); ctx.moveTo(GX0, y); ctx.lineTo(GX1, y); ctx.stroke(); ctx.fillText(v.toFixed(1) + 'x', 12, y); }
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(GX0, GT - 4); ctx.lineTo(GX0, b); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,60,40,.7)'; ctx.beginPath(); ctx.moveTo(GX0, b); ctx.lineTo(GX1, b); ctx.stroke();
    // curve
    const sec = timeSec(), tMax = tMaxOf(sec), N = 60, pts = []; for (let i = 0; i <= N; i++) pts.push(pt(sec * i / N, tMax));
    if (st.phase !== 'waiting') {
      const fade = st.phase === 'crashed' ? Math.max(.25, 1 - pl.fly * .5) : 1;
      ctx.globalAlpha = fade;
      const fg = ctx.createLinearGradient(GX0, 0, GX1, 0); fg.addColorStop(0, 'rgba(255,40,30,0)'); fg.addColorStop(1, 'rgba(255,40,30,.62)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(pts[0][0], b); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(pts[N][0], b); ctx.closePath(); ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      [[10, .16, '#ff2a1a'], [5, .45, '#ff3a2a'], [2.2, 1, '#ff6a58']].forEach(([w, a, col]) => { ctx.strokeStyle = col; ctx.globalAlpha = a * fade; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); });
      ctx.globalAlpha = 1;
      const e = pts[N]; ctx.globalCompositeOperation = 'lighter'; g = ctx.createRadialGradient(e[0], e[1], 0, e[0], e[1], 18); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.3, 'rgba(255,120,90,.7)'); g.addColorStop(1, 'rgba(255,40,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e[0], e[1], 18, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(e[0] - 10, e[1] - .6, 20, 1.2); ctx.fillRect(e[0] - .6, e[1] - 10, 1.2, 20); ctx.globalCompositeOperation = 'source-over';
    }
    // smoke
    for (const p of particles) if (p.k === 'm') {
      const a = Math.min(1, Math.sin(Math.PI * Math.min(1, p.age / p.life)) * 1.4); if (a <= 0) continue;
      for (let j = 0; j < 3; j++) { const ox = Math.sin(p.x * .3 + j * 2) * p.r * .5, oy = Math.cos(p.y * .3 + j * 3) * p.r * .4, r = p.r * (.7 + j * .2);
        const gg = ctx.createRadialGradient(p.x + ox, p.y + oy, 0, p.x + ox, p.y + oy, r); gg.addColorStop(0, 'rgba(245,245,250,' + a * .45 + ')'); gg.addColorStop(.6, 'rgba(215,215,225,' + a * .3 + ')'); gg.addColorStop(1, 'rgba(200,200,210,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, r, 0, 7); ctx.fill(); }
    }
    // plane
    if (pl.vis && planeOK) {
      const w = PW * pl.sc, h = PH * pl.sc;
      ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(ang()); ctx.shadowColor = 'rgba(255,40,30,.55)'; ctx.shadowBlur = 20; ctx.drawImage(planeImg, -w / 2, -h / 2, w, h); ctx.restore();
      // propeller (spinning blur)
      const [hx, hy] = local(HUB.x, HUB.y), a = ang() - .14;
      ctx.save(); ctx.translate(hx - 3, hy + 3); ctx.rotate(a);
      const rx = 20 * pl.sc, ry = 44 * pl.sc;
      let pg = ctx.createRadialGradient(0, 0, 2, 0, 0, ry); pg.addColorStop(0, 'rgba(215,215,225,.5)'); pg.addColorStop(.6, 'rgba(190,190,200,.25)'); pg.addColorStop(1, 'rgba(170,170,180,0)');
      ctx.save(); ctx.scale(rx / ry, 1); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, ry, 0, 7); ctx.fill(); ctx.restore();
      for (let k = 0; k < 6; k++) { const ph = pl.prop * 1.3 + k * Math.PI / 3, c = Math.cos(ph), s = Math.sin(ph); ctx.fillStyle = 'rgba(240,240,248,' + (k === 0 ? .55 : .12) + ')'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * rx * .5 - c * 2, c * ry); ctx.lineTo(s * rx * .5 + c * 2, c * ry); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * rx * .5 - c * 2, -c * ry); ctx.lineTo(-s * rx * .5 + c * 2, -c * ry); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#c9ccd6'; ctx.beginPath(); ctx.ellipse(2, 0, 4, 6, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    if (pl.vis) { const [gx, gy] = local(GLOW.x, GLOW.y), r = (10 + Math.sin(t * 40) * 2) * pl.sc; g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 2); g.addColorStop(0, 'rgba(255,200,120,.8)'); g.addColorStop(1, 'rgba(255,80,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r * 2, 0, 7); ctx.fill(); }
    for (const p of particles) if (p.k === 'f') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(255,170,70,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + 1, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    // dark clouds in front of axis bottom
    for (const c of clouds) { ctx.globalAlpha = .85; ctx.drawImage(c.spr, c.x, c.y, c.spr.width * c.s, c.spr.height * c.s); }
    ctx.globalAlpha = 1;
    // coins
    for (const c of coins) { ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.abs(Math.cos(c.rot)) * .8 + .2, 1); ctx.globalAlpha = Math.min(1, (1.3 - c.age) * 2); ctx.fillStyle = '#ffb81a'; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#a85200'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff2a0'; ctx.beginPath(); ctx.arc(-1, -1, c.r * .6, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,60,40,' + (flash * .4).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------------- HUD ---------------- */
  function setBal(v) { $('balance').textContent = fmt(v); }
  const multEl = $('mult'), multT = $('multT'), multV = $('multV'), statusEl = $('status');
  function setMultText(s, size) { multV.textContent = s; multT.dataset.t = s; multEl.style.fontSize = size + 'px'; }
  const chipClass = m => m < 2 ? 'c1' : m < 4 ? 'c2' : m < 10 ? 'c3' : 'c4';
  function renderChips(newOne) {
    const el = $('chips'); el.innerHTML = '';
    st.hist.slice(-3).forEach((m, i, a) => { const d = document.createElement('span'); d.className = 'chp ' + chipClass(m) + (newOne && i === a.length - 1 ? ' new' : ''); d.textContent = m.toFixed(2) + 'x'; el.appendChild(d); });
  }
  function setStatus(html) { if (!html) statusEl.classList.remove('on'); else { statusEl.innerHTML = html; statusEl.classList.add('on'); } }
  let lastTxt = '';
  function hud() {
    const m = st.mult;
    if (st.phase === 'waiting') {
      const left = Math.max(0, (st.endsAt - Date.now()) / 1000), s = left.toFixed(1) + 's';
      if (lastTxt !== s) { setMultText(s, 84); lastTxt = s; } multEl.className = 'wait';
      setStatus(st.slots.some(x => x.myBet) ? 'Bets placed — <b>good luck!</b>' : 'Next round — <b>place your bet!</b>');
    } else if (st.phase === 'flying') {
      const s = (Math.floor(m * 100) / 100).toFixed(2) + 'x', size = s.length > 7 ? 70 : s.length > 6 ? 82 : 96;
      if (lastTxt !== s) { setMultText(s, size); lastTxt = s; if (m > 1.5 && Math.floor(m) !== Math.floor(m - .02)) { multEl.classList.remove('pump'); void multEl.offsetWidth; multEl.classList.add('pump'); } }
      if (!multEl.classList.contains('pump')) multEl.className = '';
      const live = st.slots.filter(x => x.myBet && !x.cashed);
      setStatus(live.length ? 'In play · Win <b class="g">' + fmt(live.reduce((a, x) => a + Math.floor(x.myBet.amount * m * 100) / 100, 0)) + '</b>' : '');
    }
    st.slots.forEach((s, i) => slotCtl(s, i));
  }
  function slotCtl(s, i) {
    const el = s.el, bb = el.querySelector('.act'), lbl = el.querySelector('.lbl'), sub = el.querySelector('em'), ico = el.querySelector('.ico');
    const live = st.phase === 'flying' && s.myBet && !s.cashed;
    if (live) sub.textContent = '+' + fmt(Math.floor(s.myBet.amount * st.mult * 100) / 100);
    const key = [st.phase, !!s.myBet, s.queued, !!s.cashed].join(); if (key === s.key) return; s.key = key;
    const cancel = (st.phase === 'waiting' && s.myBet) || s.queued;
    bb.classList.toggle('orange', !!live); bb.classList.toggle('green', !live); bb.classList.toggle('live', !!live); bb.classList.toggle('cancel', !!cancel && !live);
    lbl.textContent = live ? 'CASH OUT' : cancel ? 'CANCEL' : 'BET';
    ico.querySelector('use').setAttribute('href', live ? '#ic-stackw' : '#ic-rocket'); ico.classList.toggle('rocket', !live);
    const t = live ? 'x' : cancel ? (s.queued ? 'next round' : 'tap to refund') : (st.phase !== 'waiting' ? 'next round' : '');
    sub.style.display = (live || (t && t !== 'x')) ? '' : 'none'; if (!live) sub.textContent = t === 'x' ? '' : t;
    bb.classList.toggle('hasSub', !!(live || (t && t !== 'x')));
    el.classList.toggle('lock', !!((s.myBet && !s.cashed) || s.queued));
  }

  /* ---------------- bet panels ---------------- */
  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 50 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  const clampBet = v => Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100));
  function setBet(i, v) { const s = st.slots[i]; s.bet = clampBet(v); s.el.querySelector('.bv').textContent = fmtBet(s.bet); [...s.el.querySelectorAll('.cc')].forEach(b => b.classList.toggle('sel', +b.dataset.v === s.bet)); sset('luckbirr.plane.bet' + i, s.bet); }
  function step(i, dir) {
    const L = C.ladder, cur = st.slots[i].bet; let j;
    if (dir > 0) { j = L.findIndex(x => x > cur); if (j < 0) j = L.length - 1; } else { j = L.length - 1 - L.slice().reverse().findIndex(x => x < cur); if (j >= L.length) j = 0; }
    setBet(i, L[j]);
  }
  function buildPanels() {
    const root = $('panels');
    st.slots.forEach((s, i) => {
      const el = document.createElement('section'); el.className = 'bp'; el.dataset.slot = i;
      el.innerHTML = '<div class="tab">Bet ' + (i + 1) + '</div><div class="row"><button class="sq minus" aria-label="Decrease bet ' + (i + 1) + '"><i></i></button><button class="betBox" aria-label="Edit bet ' + (i + 1) + '"><svg><use href="#ic-stack"/></svg><span class="bv">100</span></button><button class="sq plus" aria-label="Increase bet ' + (i + 1) + '"><i></i><i class="v"></i></button></div><div class="chipRow"></div><button class="act green"><span class="lbl">BET</span><svg class="ico rocket"><use href="#ic-rocket"/></svg><i class="shine"></i><em></em></button>';
      root.appendChild(el); s.el = el;
      C.chips.forEach(v => { const b = document.createElement('button'); b.className = 'cc'; b.dataset.v = v; b.textContent = v; b.onclick = () => { Sfx.click(); setBet(i, v); }; el.querySelector('.chipRow').appendChild(b); });
      el.querySelector('.minus').onclick = () => { Sfx.click(); step(i, -1); };
      el.querySelector('.plus').onclick = () => { Sfx.click(); step(i, 1); };
      el.querySelector('.betBox').onclick = () => { Sfx.click(); openBetModal(i); };
      el.querySelector('.act').onclick = () => act(i);
      setBet(i, s.bet);
    });
  }
  async function act(i) {
    Sfx.unlock(); const s = st.slots[i];
    try {
      if (st.phase === 'flying' && s.myBet && !s.cashed) { await A.cashOut(i); return; }
      if ((st.phase === 'waiting' && s.myBet) || s.queued) { const r = await A.cancelBet(i); st.balance = r.balance; s.myBet = null; s.queued = false; Sfx.cancel(); s.key = ''; toast('Bet ' + (i + 1) + ' cancelled'); return; }
      if (s.bet > st.balance) { Sfx.error(); toast('Not enough balance — tap + to top up', true); return; }
      const r = await A.placeBet(s.bet, s.auto, i); st.balance = r.balance; Sfx.bet(); buzz(20); s.key = '';
      if (r.status === 'placed') s.myBet = { amount: s.bet }; else s.queued = true;
    } catch (e) { Sfx.error(); const msg = String((e && e.message) || ''); toast(msg === 'insufficient' ? 'Not enough balance' : msg === 'crashed' ? 'Too late — plane flew away' : (msg && msg.length < 70 ? msg : 'Action not available'), true); }
  }

  /* ---------------- adapter events ---------------- */
  A.on('phase', d => {
    st.phase = d.phase; st.roundId = d.roundId; lastTxt = ''; st.slots.forEach(s => s.key = '');
    if (d.phase === 'waiting') {
      st.endsAt = d.endsAt; pl.mode = 'enter'; pl.ex = 0; pl.fly = 0; pl.vis = 1; pl.x = -200; particles.length = 0; ymaxCur = 5;
      st.slots.forEach(s => { s.myBet = null; s.cashed = null; });
      setTimeout(() => st.slots.forEach(s => { if (!s.myBet) s.queued = false; s.key = ''; }), 30); Sfx.engineStop();
    } else if (d.phase === 'flying') { st.startedAt = d.startedAt; st.k = d.k; pl.mode = 'fly'; Sfx.launch(); Sfx.engineStart(); buzz(25); }
    else if (d.phase === 'crashed') {
      st.crashM = d.multiplier; st.hist.push(d.multiplier); pl.fly = 0; flash = 1; Sfx.engineStop(); Sfx.crash();
      setMultText(d.multiplier.toFixed(2) + 'x', 96); multEl.className = 'crash'; lastTxt = 'x';
      const lost = st.slots.filter(s => s.myBet && !s.cashed).reduce((a, s) => a + s.myBet.amount, 0);
      setStatus(lost ? 'Plane flew away! <b class="r">-' + fmtBet(lost) + '</b>' : 'Plane <b class="r">flew away!</b>'); renderChips(true); buzz(80);
    }
  });
  A.on('bet', d => { const s = st.slots[d.slot]; s.myBet = { amount: d.amount }; s.queued = false; st.balance = d.balance; s.key = ''; });
  A.on('balance', d => { st.balance = d.balance; });
  A.on('cashed', d => {
    const s = st.slots[d.slot]; s.cashed = d; st.balance = d.balance; s.key = ''; Sfx.cash(); buzz(40); logBet(d.amount, d.multiplier, d.win);
    pop('+' + fmt(d.win) + ' Birr', 'Bet ' + (d.slot + 1) + ' · ' + d.multiplier.toFixed(2) + 'x' + (d.auto ? ' · auto' : ''));
    for (let i = 0; i < 22; i++) coins.push({ x: pl.x, y: pl.y, vx: rnd(-160, 160), vy: rnd(-380, -120), age: 0, r: rnd(5, 8), rot: rnd(0, 6) });
  });
  A.on('lost', d => { logBet(d.amount, d.multiplier, 0); pop('-' + fmtBet(d.amount) + ' Birr', 'Bet ' + (d.slot + 1), true); });
  A.on('recent', d => { const f = $('feed'), e = document.createElement('div'); e.innerHTML = d.name + ' <b>' + d.mult.toFixed(2) + 'x</b>'; f.appendChild(e); setTimeout(() => e.remove(), 2700); while (f.children.length > 3) f.firstChild.remove(); });
  function pop(t, sm, lose) { const p = $('pop'), d = document.createElement('div'); if (lose) d.className = 'l'; d.innerHTML = t + (sm ? '<small>' + sm + '</small>' : ''); p.appendChild(d); setTimeout(() => d.remove(), 1850); while (p.children.length > 2) p.firstChild.remove(); }
  function logBet(amount, mult, win) { st.myBets.unshift({ t: Date.now(), amount, mult, win }); st.myBets.length = Math.min(st.myBets.length, 30); sset('luckbirr.plane.bets', JSON.stringify(st.myBets)); }

  /* ---------------- modals / drawer ---------------- */
  const scrim = $('scrim'), drawer = $('drawer'), root = $('modalRoot');
  function closeDrawer() { drawer.classList.remove('on'); if (!root.children.length) scrim.classList.remove('on'); }
  function closeModal() { const m = root.firstChild; if (!m) return; m.classList.remove('on'); setTimeout(() => m.remove(), 250); scrim.classList.remove('on'); }
  scrim.onclick = () => { closeDrawer(); closeModal(); };
  function modal(title, html, bind) {
    closeModal(); const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<button class="x" aria-label="Close"><svg><use href="#ic-close"/></svg></button><h2>' + title + '</h2>' + html;
    root.appendChild(m); scrim.classList.add('on'); drawer.classList.remove('on'); requestAnimationFrame(() => m.classList.add('on'));
    m.querySelector('.x').onclick = () => { Sfx.click(); closeModal(); }; if (bind) bind(m); return m;
  }
  function openMenu() { refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); }
  $('btnMenu').onclick = () => { Sfx.click(); openMenu(); };
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); const a = st.slots[0].auto; $('autoTag').textContent = a ? a.toFixed(2) + 'x' : 'Off'; }
  const bonusDot = () => { const ok = A.bonusReadyAt && Date.now() >= A.bonusReadyAt(); $('bonusDot').classList.toggle('on', !!ok); $('navDot').classList.toggle('on', !!ok); };
  function openDeposit() {
    if (A.live) { try { A.topUp(); } catch (e) {} return; }
    modal('Wallet', '<div class="big">' + fmt(st.balance) + ' Birr</div><p style="text-align:center;color:#c9a0a0">Demo top-up (no real money)</p><div class="grid"><button class="cc" data-a="500">+500</button><button class="cc" data-a="1000">+1,000</button><button class="cc" data-a="5000">+5,000</button></div>', m => {
      m.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { Sfx.cash(); const r = await A.topUp(+b.dataset.a); st.balance = r.balance; toast('+' + fmt(+b.dataset.a) + ' Birr added'); m.querySelector('.big').textContent = fmt(st.balance) + ' Birr'; });
    });
  }
  $('plusBtn').onclick = e => { e.stopPropagation(); Sfx.click(); openDeposit(); };
  $('wallet').onclick = () => { Sfx.click(); openDeposit(); };
  $('logo').onclick = () => { Sfx.click(); toast('Tolo Birr — fly high, cash out in time!'); };
  function openHistory() { modal('Round History', '<div class="body"><div class="hchips">' + st.hist.slice().reverse().map(m => '<span class="chp ' + chipClass(m) + '">' + m.toFixed(2) + 'x</span>').join('') + '</div></div>'); }
  $('rounds').onclick = () => { Sfx.click(); openHistory(); };
  function openBets() {
    modal('My Bets', '<div class="body">' + (st.myBets.length ? st.myBets.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmtBet(b.amount) + ' Birr</small></span><span>' + b.mult.toFixed(2) + 'x</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmtBet(b.amount)) + '</span></div>').join('') : '<p style="text-align:center">No bets yet.</p>') + '</div>');
  }
  async function openLeader() {
    const L = await A.getLeaderboard();
    modal('Leaderboard', '<div class="body">' + L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + r.name + '</span><span>' + r.mult.toFixed(2) + 'x</span><span class="win">' + fmt(r.win) + '</span></div>').join('') + '</div>');
  }
  function openRules() {
    modal('How to Play', '<div class="body"><p>1. Choose your bet in <b>Bet 1</b> and/or <b>Bet 2</b> and tap <b>BET</b> before the round starts.</p><p>2. The plane takes off and the multiplier climbs along the graph.</p><p>3. Tap <b>CASH OUT</b> before the plane flies away — you win bet × multiplier.</p><p>4. If the plane flies away first the bet is lost. Use <b>Auto Cash Out</b> to cash out at a target multiplier automatically.</p><p>5. A bet placed during flight is queued for the next round.</p></div>');
  }
  function openBonus() {
    modal('Bonuses', '<p style="text-align:center;color:#c9a0a0">Bonuses and promotions are in the main app.</p><button class="mbtn" id="clm">OK</button>', m => { m.querySelector('#clm').onclick = () => { Sfx.click(); closeModal(); }; });
  }
  function openAuto() {
    const cur = st.slots[0].auto;
    modal('Auto Cash Out', '<p style="text-align:center;color:#c9a0a0">Applies to Bet 1 and Bet 2</p><div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (cur === x ? ' sel' : '') + '" data-x="' + x + '">' + x.toFixed(2) + 'x</button>').join('') + '<button class="cc' + (!cur ? ' sel' : '') + '" data-x="0">Off</button></div>', m => {
      m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); const v = +b.dataset.x || null; st.slots.forEach((s, i) => { s.auto = v; A.setAutoCashout(v, i); }); toast(v ? 'Auto cash out at ' + v.toFixed(2) + 'x' : 'Auto cash out off'); closeModal(); });
    });
  }
  function openBetModal(i) {
    const s = st.slots[i]; if ((s.myBet && !s.cashed) || s.queued) { toast('Bet is locked', true); return; }
    modal('Bet ' + (i + 1) + ' Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + s.bet + '"><button class="mbtn" id="ok">OK</button>', m => {
      const inp = m.querySelector('#bi'); setTimeout(() => inp.select(), 300);
      const go = () => { const v = parseFloat(inp.value); if (!isFinite(v)) return; setBet(i, v); closeModal(); }; m.querySelector('#ok').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  }
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  const actions = { history: openHistory, mybets: openBets, leaderboard: openLeader, bonus: openBonus, rules: openRules, auto: openAuto };
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); }
    else if (a === 'haptic') { st.haptic = !st.haptic; sset('luckbirr.plane.haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'fullscreen') { closeDrawer(); fullscreen(); }
    else if (actions[a]) actions[a]();
  });
  document.querySelectorAll('#nav [data-nav]').forEach(b => b.onclick = () => {
    Sfx.click(); const n = b.dataset.nav; if (n === 'settings') openMenu(); else if (n === 'history') openHistory(); else if (n === 'leaderboard') openLeader(); else if (n === 'bonus') openBonus();
  });

  /* ---------------- boot ---------------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; update(dt, now); draw(now); hud(); requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { const sa = tg.safeAreaInset || {}, ca = tg.contentSafeAreaInset || {}; stage.style.setProperty('--sab', ((sa.bottom || 0) + (ca.bottom || 0)) + 'px'); } catch (e) {} }
    buildPanels(); addEventListener('resize', fit); fit();
    const s = await A.getState(); st.balance = s.balance; shownBal = s.balance; st.hist = s.history.slice(-30); st.phase = s.phase; st.roundId = s.roundId; st.startedAt = s.startedAt; st.endsAt = s.endsAt; st.k = s.k;
    setBal(st.balance); renderChips(false); refreshDrawer(); bonusDot();
    if (st.phase === 'waiting') { pl.mode = 'enter'; pl.ex = 0; pl.x = -200; } else { pl.mode = 'fly'; pl.x = 300; pl.y = 330; }
    document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
    requestAnimationFrame(loop);
  }
  boot();
  window.__LB = { st, pl, A };
})();
