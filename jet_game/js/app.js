/* Jet (Tolo Birr) — UI + canvas renderer. Visual layer only: all outcomes, balances and bets come from the server via window.JetAdapter (adapter.js). */
(function () {
  'use strict';
  const C = window.JET_CONFIG, A = window.JetAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const W = 470; let H = 836, S = 1, DPR = 1;
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtBet = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tg = (function () { try { return (window.parent && window.parent.Telegram && window.parent.Telegram.WebApp) || (window.Telegram && window.Telegram.WebApp) || null; } catch (e) { return null; } })();
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---------------- state ---------------- */
  const st = {
    phase: 'waiting', roundId: 0, startedAt: 0, endsAt: 0, k: 0.12, balance: C.startBalance,
    bet: C.defaultBet, myBet: null, queued: false, cashed: null, auto: null, hist: [], mult: 1, crashM: 1,
    haptic: sget('jetgame.haptic', '1') !== '0', myBets: [], open: true
  };
  try { st.myBets = JSON.parse(sget('jetgame.bets', '[]')); } catch (e) {}
  let shownBal = st.balance;

  /* ---------------- layout / scale ---------------- */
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

  /* ---------------- procedural scene ---------------- */
  let clouds = [], stars = [], lights = [], jetImg = new Image(), jetOK = false;
  jetImg.onload = () => { jetOK = true; }; jetImg.src = 'assets/img/jet.png';
  const JW = 378, JH = 172;                       // jet draw size at scale 1
  const NOZ = [{ x: .245, y: .80 }, { x: .325, y: .845 }]; // engine nozzle positions (normalised)

  function mkCloud(w, h, warm) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const n = 30 + (w / 7 | 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = w * (.12 + .76 * t) + rnd(-10, 10), bell = Math.sin(Math.PI * t) * .5 + .45;
      const r = h * rnd(.12, .3) * bell + 6, y = h * .66 - r * rnd(.1, .8);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.72, 'rgba(255,255,255,.92)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-atop';
    const lg = g.createLinearGradient(0, 0, 0, h);
    if (warm) { lg.addColorStop(0, '#ffd6b8'); lg.addColorStop(.45, '#d98fb0'); lg.addColorStop(1, '#4a3a9a'); }
    else { lg.addColorStop(0, '#d9e2ff'); lg.addColorStop(.5, '#7d8fe0'); lg.addColorStop(1, '#2a3a9e'); }
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    return c;
  }
  const hz = () => H - 279 - 44;
  function buildWorld() {
    const hh = hz(); clouds = [];
    const sp = [mkCloud(300, 150, 0), mkCloud(240, 120, 0), mkCloud(200, 100, 0), mkCloud(320, 130, 1), mkCloud(260, 100, 1), mkCloud(180, 80, 1)];
    // hand placed to echo the reference
    const add = (i, x, y, s, z, a) => clouds.push({ i, x, y, s, z, a, y0: y });
    add(0, -90, 190, 1.2, .5, .95); add(1, 330, 300, .9, .4, .55); add(2, 120, 130, .8, .25, .5);
    add(0, -140, hh - 190, 1.1, .8, .95); add(1, 380, hh - 120, 1, .6, .8);
    add(3, -40, hh - 46, 1.1, 1, 1); add(4, 150, hh - 34, 1.2, 1.1, 1); add(3, 320, hh - 56, 1, .9, .95); add(5, 430, hh - 40, 1.1, 1.2, .95);
    add(4, 300, hh - 130, .8, .5, .7); add(2, 40, hh - 300, .9, .35, .5);
    for (const c of clouds) { c.spr = sp[c.i]; }
    stars = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(0, hh * .75), r: rnd(.4, 1.3), p: rnd(0, 7) }));
    lights = Array.from({ length: 90 }, () => ({ x: rnd(W * .38, W), y: hh + rnd(3, 26), p: rnd(0, 7), c: Math.random() < .3 ? '#fff' : '#ffc860' }));
  }

  /* ---------------- flight model ---------------- */
  const jet = { x: 0, y: 0, rot: 0, sc: .6, vis: 1, mode: 'idle', fly: 0, ex: 0 };
  let particles = [], coins = [], flash = 0, camDrop = 0, speed = 40, lastT = performance.now(), tAcc = 0;

  function pathPt(s) {
    const y1 = H - 279 - 70, y0 = 215, P0 = [W * .16, y1 + 6], P1 = [W * .38, y1 - 18], P2 = [W * .55, y0 + (y1 - y0) * .36];
    const u = 1 - s;
    return [u * u * P0[0] + 2 * u * s * P1[0] + s * s * P2[0], u * u * P0[1] + 2 * u * s * P1[1] + s * s * P2[1]];
  }
  function curMult() { return st.phase === 'flying' ? Math.exp(st.k * Math.max(0, (Date.now() - st.startedAt) / 1000)) : st.phase === 'crashed' ? st.crashM : 1; }

  function emit(list, o) { if (list.length < 260) list.push(o); }
  function ang() { return jet.rot * Math.PI / 180; }
  function nozzleWorld(n) {
    const w = JW * jet.sc, h = JH * jet.sc, a = ang(), dx = (n.x - .5) * w, dy = (n.y - .5) * h;
    return [jet.x + dx * Math.cos(a) - dy * Math.sin(a), jet.y + dx * Math.sin(a) + dy * Math.cos(a)];
  }
  const TAIL = Math.atan2(255, -755);               // direction pointing back along the fuselage

  function update(dt, now) {
    const t = now / 1000;
    const m = curMult(); st.mult = m;
    const flying = st.phase === 'flying';
    const q = flying ? 1 - Math.exp(-(m - 1) * 1.15 - .0) : 0;      // saturating progress from multiplier
    const secs = flying ? (Date.now() - st.startedAt) / 1000 : 0;
    const qq = flying ? 1 - Math.exp(-secs / 3.2) : 0;
    const p = pathPt(.02 + qq * .98);
    let tx, ty, tsc;
    if (st.phase === 'crashed') {
      jet.fly += dt; jet.x += (260 + jet.fly * 700) * dt; jet.y -= (120 + jet.fly * 520) * dt; jet.rot = -10 - jet.fly * 20; jet.sc += dt * .1;
      if (jet.x > W + 260 || jet.y < -200) jet.vis = 0;
    } else if (jet.mode === 'enter') {
      jet.ex += dt / 1.3; const e = 1 - Math.pow(1 - Math.min(1, jet.ex), 3), q0 = pathPt(.02);
      jet.x = -260 + (q0[0] + 260) * e; jet.y = q0[1] + (1 - e) * 40; jet.sc = .55; jet.rot = (1 - e) * -6; jet.vis = 1;
      if (jet.ex >= 1) jet.mode = 'idle';
    } else {
      tx = p[0]; ty = p[1]; tsc = .55 + .45 * Math.min(1, qq * 1.1);
      const bob = Math.sin(t * 1.9) * (flying ? 7 : 4), bob2 = Math.sin(t * 1.1 + 1) * 4;
      jet.x += (tx + bob2 - jet.x) * Math.min(1, dt * 8); jet.y += (ty + bob - jet.y) * Math.min(1, dt * 8);
      jet.sc += (tsc - jet.sc) * Math.min(1, dt * 4);
      jet.rot = -(flying ? 4 : 0) + Math.sin(t * 1.4) * 1.6 - qq * 6; jet.vis = 1;
    }
    speed = flying ? 55 + Math.log(m + 1) * 70 : st.phase === 'crashed' ? 260 : 26;
    camDrop += ((flying || st.phase === 'crashed' ? 34 : 0) - camDrop) * Math.min(1, dt * .7);
    // clouds scroll
    for (const c of clouds) {
      c.x -= speed * c.z * dt * (.6 + c.s * .3); c.y = c.y0 + camDrop * c.z * .9;
      const w = c.spr.width * c.s; if (c.x < -w - 20) { c.x = W + rnd(10, 120); c.s = rnd(.7, 1.3); }
    }
    // engine flames + smoke + sparks
    if (jet.vis && jet.sc > .1) {
      const rate = flying ? 1 : st.phase === 'crashed' ? 1.6 : .45;
      tAcc += dt * 60 * rate;
      while (tAcc > 1) {
        tAcc -= 1;
        NOZ.forEach((n, i) => {
          const [x, y] = nozzleWorld(n), a = TAIL + ang() + rnd(-.07, .07), sp = rnd(180, 340) * jet.sc * (flying ? 1.3 : .9);
          emit(particles, { k: 'f', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(.18, .34), age: 0, r: rnd(9, 15) * jet.sc });
          if (Math.random() < .35) emit(particles, { k: 's', x, y, vx: Math.cos(a + rnd(-.3, .3)) * rnd(160, 380), vy: Math.sin(a + rnd(-.3, .3)) * rnd(160, 380) + rnd(-30, 30), life: rnd(.4, .9), age: 0, r: rnd(1, 2.2) });
        });
        if (Math.random() < (flying ? .6 : .25)) {
          const [x, y] = nozzleWorld({ x: .33, y: .95 });
          emit(particles, { k: 'm', x, y, vx: -speed * .9 + rnd(-14, 14), vy: rnd(-6, 14) + speed * .06, life: rnd(1.2, 2.2), age: 0, r: rnd(6, 11) * jet.sc + 3 });
        }
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const q2 = particles[i]; q2.age += dt;
      if (q2.age > q2.life) { particles.splice(i, 1); continue; }
      if (q2.k === 'm') { q2.vx += (-speed * 1.1 - q2.vx) * dt * .8; q2.r += dt * 9; }
      else if (q2.k === 's') { q2.vy += 60 * dt; }
      else { q2.vx += (-speed * .6 - q2.vx) * dt * 2; }
      q2.x += q2.vx * dt; q2.y += q2.vy * dt;
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i]; c.age += dt; c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 9;
      if (c.age > 1.3 || c.y > H) coins.splice(i, 1);
    }
    flash = Math.max(0, flash - dt * 2.4);
    // sync hud
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; setBal(shownBal); }
  }

  /* ---------------- drawing ---------------- */
  function draw(now) {
    const t = now / 1000, hh = hz();
    ctx.setTransform(S * DPR, 0, 0, S * DPR, 0, 0);
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, hh + 40);
    sky.addColorStop(0, '#04072e'); sky.addColorStop(.3, '#0a1670'); sky.addColorStop(.6, '#1a38b4'); sky.addColorStop(.82, '#4a4cc0'); sky.addColorStop(1, '#c7608e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // stars
    for (const s of stars) { const a = .35 + .65 * Math.abs(Math.sin(t * 1.3 + s.p)); ctx.fillStyle = 'rgba(255,255,255,' + (a * (1 - s.y / (hh * .85))).toFixed(3) + ')'; ctx.fillRect(s.x, s.y + camDrop * .1, s.r, s.r); }
    // sunset glow
    const sx = W * .85, sy = hh + camDrop * .9 - 2;
    let g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 260); g.addColorStop(0, 'rgba(255,170,70,.85)'); g.addColorStop(.25, 'rgba(255,110,90,.45)'); g.addColorStop(.6, 'rgba(160,70,170,.2)'); g.addColorStop(1, 'rgba(100,60,190,0)');
    ctx.fillStyle = g; ctx.fillRect(0, hh - 260, W, 330);
    g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#fff2b0'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 7); ctx.fill();
    // ground band (mountains, lake, city)
    ctx.save(); ctx.translate(0, camDrop * .9);
    ctx.fillStyle = '#1b1a5e'; ctx.beginPath(); ctx.moveTo(0, hh + 10); ctx.lineTo(0, hh - 2); ctx.bezierCurveTo(60, hh - 12, 110, hh - 6, 170, hh - 8); ctx.bezierCurveTo(250, hh - 14, 330, hh - 18, 390, hh - 10); ctx.lineTo(W, hh - 6); ctx.lineTo(W, hh + 10); ctx.fill();
    const lk = ctx.createLinearGradient(0, hh, 0, hh + 60); lk.addColorStop(0, '#f0884a'); lk.addColorStop(.2, '#7a4aa8'); lk.addColorStop(1, '#10145a');
    ctx.fillStyle = lk; ctx.fillRect(0, hh + 2, W, 60);
    const dk = ctx.createLinearGradient(0, hh + 50, 0, hh + 110); dk.addColorStop(0, 'rgba(10,14,74,0)'); dk.addColorStop(1, '#070b46'); ctx.fillStyle = dk; ctx.fillRect(0, hh + 50, W, 60); ctx.fillStyle = '#070b46'; ctx.fillRect(0, hh + 110, W, H);
    ctx.fillStyle = 'rgba(255,200,110,.5)'; for (let i = 0; i < 6; i++) ctx.fillRect(sx - 30 + i * 3 + Math.sin(t * 2 + i) * 4, hh + 5 + i * 5, 60 - i * 8, 1.6);
    ctx.fillStyle = '#12185e'; ctx.fillRect(W * .35, hh + 1, W * .65, 6);
    for (const l of lights) { ctx.globalAlpha = .45 + .55 * Math.abs(Math.sin(t * 1.5 + l.p)); ctx.fillStyle = l.c; ctx.fillRect(l.x, l.y, 1.6, 1.6); }
    ctx.globalAlpha = 1; ctx.restore();
    // far clouds first
    const order = clouds.slice().sort((a, b) => a.z - b.z);
    for (const c of order) { ctx.globalAlpha = c.a; ctx.drawImage(c.spr, c.x, c.y, c.spr.width * c.s, c.spr.height * c.s); }
    ctx.globalAlpha = 1;
    // speed streaks
    if (st.phase !== 'waiting') {
      ctx.strokeStyle = 'rgba(200,220,255,.18)'; ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) { const y = (i * 71 + t * 20) % (hh - 100) + 100, x = ((i * 137 - t * speed * (1 + i % 3)) % (W + 160) + W + 160) % (W + 160) - 80, l = 30 + (i % 4) * 22; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); }
    }
    // trail
    const flying = st.phase === 'flying', qq = flying ? 1 - Math.exp(-((Date.now() - st.startedAt) / 1000) / 3.2) : 0;
    if (jet.vis && st.phase !== 'waiting' && jet.mode !== 'enter') {
      const end = st.phase === 'crashed' ? 1.02 : .02 + qq * .98; ctx.lineCap = 'round';
      const steps = 40, s0 = -.6, pts = []; for (let i = 0; i <= steps; i++) { const s = s0 + (end - s0) * i / steps; pts.push(pathPt(s)); }
      const fade = st.phase === 'crashed' ? Math.max(0, 1 - jet.fly * 1.4) : 1;
      for (let pass = 0; pass < 3; pass++) {
        const wd = [16, 8, 4][pass], al = [.18, .45, 1][pass] * fade;
        for (let i = 1; i < pts.length; i++) {
          const k = i / pts.length; ctx.strokeStyle = (pass === 2 ? 'rgba(255,238,120,' : 'rgba(255,190,40,') + (al * Math.pow(k, .7)).toFixed(3) + ')';
          ctx.lineWidth = wd * (.25 + .75 * k); ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1] + camDrop * .0); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
        }
      }
    }
    // smoke (below jet)
    for (const p of particles) if (p.k === 'm') {
      const a = Math.sin(Math.PI * Math.min(1, p.age / p.life)) * .55; if (a <= 0) continue;
      const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); gg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gg.addColorStop(.6, 'rgba(225,230,255,' + a * .6 + ')'); gg.addColorStop(1, 'rgba(210,220,255,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    // flames (additive) behind jet
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) if (p.k === 'f') {
      const k = p.age / p.life, a = 1 - k, r = p.r * (1 - k * .55) + 2;
      const gg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gg.addColorStop(0, 'rgba(255,250,200,' + a + ')'); gg.addColorStop(.35, 'rgba(255,170,50,' + a * .85 + ')'); gg.addColorStop(1, 'rgba(255,70,20,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // jet
    if (jet.vis && jetOK) {
      const w = JW * jet.sc, h = JH * jet.sc;
      ctx.save(); ctx.translate(jet.x, jet.y); ctx.rotate(ang());
      ctx.shadowColor = 'rgba(70,130,255,.55)'; ctx.shadowBlur = 22;
      ctx.drawImage(jetImg, -w / 2, -h / 2, w, h); ctx.restore();
    }
    // nozzle glow + sparks on top
    ctx.globalCompositeOperation = 'lighter';
    if (jet.vis) NOZ.forEach(n => {
      const [x, y] = nozzleWorld(n), r = (14 + Math.sin(t * 40 + n.x * 9) * 3) * jet.sc * (flying ? 1.2 : .8);
      const gg = ctx.createRadialGradient(x, y, 0, x, y, r * 2); gg.addColorStop(0, 'rgba(255,240,190,.9)'); gg.addColorStop(.4, 'rgba(255,150,40,.55)'); gg.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 7); ctx.fill();
    });
    for (const p of particles) if (p.k === 's') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(255,200,100,' + a + ')'; ctx.fillRect(p.x, p.y, p.r, p.r); }
    ctx.globalCompositeOperation = 'source-over';
    // coins
    for (const c of coins) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.abs(Math.cos(c.rot)) * .8 + .2, 1); ctx.globalAlpha = Math.min(1, (1.3 - c.age) * 2);
      ctx.fillStyle = '#ffb81a'; ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#a85200'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff2a0'; ctx.beginPath(); ctx.arc(-1, -1, c.r * .6, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,210,170,' + (flash * .55).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    // top & bottom vignette for legibility
    const vg = ctx.createLinearGradient(0, 0, 0, 120); vg.addColorStop(0, 'rgba(2,4,30,.55)'); vg.addColorStop(1, 'rgba(2,4,30,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, 120);
  }

  /* ---------------- HUD ---------------- */
  function setBal(v) { $('balance').textContent = fmt(v); $('balance2').textContent = fmt(v); }
  const multEl = $('mult'), multT = $('multT'), multV = $('multV'), statusEl = $('status');
  function setMultText(s, size) { multV.textContent = s; multT.dataset.t = s; multEl.style.fontSize = size + 'px'; }
  function chipClass(m) { return m < 2 ? 'c1' : m < 4 ? 'c2' : m < 10 ? 'c3' : 'c4'; }
  function renderChips(newOne) {
    const el = $('chips'); el.innerHTML = '';
    st.hist.slice(-3).forEach((m, i, a) => { const d = document.createElement('span'); d.className = 'chp ' + chipClass(m) + (newOne && i === a.length - 1 ? ' new' : ''); d.textContent = m.toFixed(2) + 'x'; el.appendChild(d); });
  }
  function setStatus(html) { if (!html) statusEl.classList.remove('on'); else { statusEl.innerHTML = html; statusEl.classList.add('on'); } }
  let lastTxt = '';
  function hud() {
    const m = st.mult;
    if (st.phase === 'waiting') {
      const left = Math.max(0, (st.endsAt - Date.now()) / 1000), s = left.toFixed(1) + 's', size = 84;
      if (lastTxt !== s) { setMultText(s, size); lastTxt = s; }
      multEl.className = 'wait';
      setStatus(st.myBet ? 'Bet placed · <b>' + fmtBet(st.myBet.amount) + ' Birr</b>' : st.queued ? 'Bet queued for the next round' : st.open ? 'Next round — <b>place your bet!</b>' : 'Next take-off — <b>bet now to queue</b>');
    } else if (st.phase === 'flying') {
      const s = (Math.floor(m * 100) / 100).toFixed(2) + 'x', size = s.length > 7 ? 70 : s.length > 6 ? 82 : 98;
      if (lastTxt !== s) { setMultText(s, size); lastTxt = s; if (Math.floor(m) !== Math.floor(m - .02) && m > 1.5) { multEl.classList.remove('pump'); void multEl.offsetWidth; multEl.classList.add('pump'); } }
      if (!multEl.classList.contains('pump')) multEl.className = '';
      if (st.myBet && !st.cashed) {
        const win = Math.floor(st.myBet.amount * m * 100) / 100; $('cashSub').textContent = '+' + fmt(win); setStatus('Bet <b>' + fmtBet(st.myBet.amount) + '</b> · Win <b class="g">' + fmt(win) + '</b>');
      } else if (st.cashed) setStatus('Cashed out <b class="g">' + st.cashed.multiplier.toFixed(2) + 'x</b> · +' + fmt(st.cashed.win));
      else setStatus(st.queued ? 'Bet queued for next round' : '');
    }
    controls();
  }
  let ctlKey = '';
  function controls() {
    const bb = $('betBtn'), cb = $('cashBtn'), lbl = $('betLbl'), sub = $('betSub');
    const live = st.phase === 'flying' && st.myBet && !st.cashed;
    const key = [st.phase, !!st.myBet, st.queued, !!st.cashed, live, st.open].join();
    $('cashSub').style.display = live ? '' : 'none';
    if (key === ctlKey) return; ctlKey = key;
    const cancel = (st.phase === 'waiting' && st.myBet) || st.queued;
    bb.classList.toggle('cancel', !!cancel); lbl.textContent = cancel ? 'CANCEL' : 'BET';
    sub.textContent = cancel ? (st.queued ? 'next round' : 'tap to refund') : (st.phase !== 'waiting' || !st.open ? 'for next round' : '');
    bb.classList.toggle('hasSub', !!sub.textContent);
    cb.classList.toggle('dis', !live); cb.classList.toggle('live', !!live); cb.classList.toggle('hasSub', !!live);
    $('betPanel').classList.toggle('lock', !!((st.myBet && !st.cashed) || st.queued));
  }

  /* ---------------- bet controls ---------------- */
  function clampBet(v) { return Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100)); }
  function setBet(v) { st.bet = clampBet(v); $('betVal').textContent = fmtBet(st.bet); [...$('chipRow').children].forEach(b => b.classList.toggle('sel', +b.dataset.v === st.bet)); sset('jetgame.bet', st.bet); }
  function step(dir) {
    const L = C.ladder; let i;
    if (dir > 0) { i = L.findIndex(x => x > st.bet); if (i < 0) i = L.length - 1; } else { i = L.length - 1 - L.slice().reverse().findIndex(x => x < st.bet); if (i >= L.length) i = 0; }
    setBet(L[i]);
  }
  function buildChips() { const row = $('chipRow'); row.innerHTML = ''; C.chips.forEach(v => { const b = document.createElement('button'); b.className = 'cc'; b.dataset.v = v; b.textContent = v; b.onclick = () => { Sfx.click(); setBet(v); }; row.appendChild(b); }); setBet(st.bet); }
  $('betMinus').onclick = () => { Sfx.click(); step(-1); };
  $('betPlus').onclick = () => { Sfx.click(); step(1); };
  $('betBox').onclick = () => { Sfx.click(); openBetModal(); };

  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 50 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  let betBusy = false;
  $('betBtn').onclick = async () => {
    Sfx.unlock(); if (betBusy) return; betBusy = true;
    try {
      if ((st.phase === 'waiting' && st.myBet) || st.queued) {
        const r = await A.cancelBet(); st.balance = r.balance; st.myBet = null; st.queued = false; Sfx.cancel(); ctlKey = ''; toast('Bet cancelled'); return;
      }
      if (st.bet > st.balance) { Sfx.error(); toast('Not enough balance — tap + to deposit', true); return; }
      const r = await A.placeBet(st.bet, st.auto);
      st.balance = r.balance; Sfx.bet(); buzz(20); ctlKey = '';
      if (r.status === 'placed') st.myBet = { amount: st.bet }; else st.queued = true;
    } catch (e) { Sfx.error(); toast(e.message === 'insufficient' ? 'Not enough balance' : (e.message || 'Bet failed'), true); }
    finally { betBusy = false; }      // the early returns above must release the lock too
  };
  let cashBusy = false;
  $('cashBtn').onclick = async () => {
    if (cashBusy) return; cashBusy = true;
    try { await A.cashOut(); } catch (e) { Sfx.error(); toast(e.message === 'crashed' ? 'Too late — jet flew away' : (e.message || 'Cash out not available'), true); }
    finally { cashBusy = false; }
  };

  /* ---------------- adapter events ---------------- */
  A.on('phase', d => {
    st.phase = d.phase; st.roundId = d.roundId; ctlKey = ''; lastTxt = '';
    if (d.phase === 'waiting') {
      st.endsAt = d.endsAt; st.open = d.betting !== false; st.myBet = null; st.cashed = null; jet.mode = 'enter'; jet.ex = 0; jet.fly = 0; jet.vis = 1; jet.x = -260; particles.length = 0;
      Sfx.engineStop(); setBetNote();
    } else if (d.phase === 'flying') {
      st.startedAt = d.startedAt; st.k = d.k; jet.mode = 'fly'; Sfx.launch(); Sfx.engineStart(); buzz(25);
    } else if (d.phase === 'crashed') {
      st.crashM = d.multiplier; st.hist.push(d.multiplier); jet.fly = 0; flash = 1; Sfx.engineStop(); Sfx.crash();
      setMultText(d.multiplier.toFixed(2) + 'x', 98); multEl.className = 'crash'; lastTxt = 'x';
      setStatus(st.myBet && !st.cashed ? 'Jet flew away! <b class="r">-' + fmtBet(st.myBet.amount) + '</b>' : 'Jet <b class="r">flew away!</b>');
      renderChips(true); buzz(80);
    }
  });
  function setBetNote() { }
  A.on('bet', d => { st.myBet = { amount: d.amount }; st.queued = false; st.balance = d.balance; ctlKey = ''; });
  A.on('balance', d => { st.balance = d.balance; });
  A.on('cashed', d => {
    st.cashed = d; st.balance = d.balance; ctlKey = ''; Sfx.cash(); buzz(40);
    logBet(d.amount, d.multiplier, d.win);
    pop('+' + fmt(d.win) + ' Birr', d.multiplier.toFixed(2) + 'x' + (d.auto ? ' · auto' : ''));
    for (let i = 0; i < 26; i++) coins.push({ x: jet.x, y: jet.y, vx: rnd(-160, 160), vy: rnd(-380, -120), age: 0, r: rnd(5, 8), rot: rnd(0, 6) });
  });
  A.on('queuefail', d => { st.queued = false; ctlKey = ''; Sfx.error(); toast(d.message === 'insufficient' ? 'Not enough balance' : (d.message || 'Queued bet failed'), true); });
  A.on('limits', () => { buildChips(); });
  A.on('lost', d => { logBet(d.amount, d.multiplier, 0); pop('-' + fmtBet(d.amount) + ' Birr', '', true); });
  A.on('recent', d => { const f = $('feed'); const e = document.createElement('div'); e.appendChild(document.createTextNode(d.name + ' ')); const bb = document.createElement('b'); bb.textContent = d.mult.toFixed(2) + 'x'; e.appendChild(bb); f.appendChild(e); setTimeout(() => e.remove(), 2700); while (f.children.length > 3) f.firstChild.remove(); });
  function pop(t, sm, lose) { const p = $('pop'); p.innerHTML = ''; const d = document.createElement('div'); if (lose) d.className = 'l'; d.innerHTML = t + (sm ? '<small>' + sm + '</small>' : ''); p.appendChild(d); }
  function logBet(amount, mult, win) { st.myBets.unshift({ t: Date.now(), amount, mult, win }); st.myBets.length = Math.min(st.myBets.length, 30); sset('jetgame.bets', JSON.stringify(st.myBets)); }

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
  $('btnMenu').onclick = () => { Sfx.click(); refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); };
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); $('autoTag').textContent = st.auto ? st.auto.toFixed(2) + 'x' : 'Off'; }
  function openDeposit() { try { A.openWallet(); } catch (e) {} }
  $('plusBtn').onclick = e => { e.stopPropagation(); Sfx.click(); openDeposit(); };
  $('wallet').onclick = () => { Sfx.click(); openDeposit(); };
  $('logo').onclick = () => { Sfx.click(); jet.sc *= 1.0; toast('Tolo Birr — fly high, cash out in time!'); };
  function openHistory() {
    modal('Round History', '<div class="body"><div class="hchips">' + st.hist.slice().reverse().map(m => '<span class="chp ' + chipClass(m) + '">' + m.toFixed(2) + 'x</span>').join('') + '</div></div>');
  }
  $('rounds').onclick = () => { Sfx.click(); openHistory(); };
  function openBets() {
    modal('My Bets', '<div class="body">' + (st.myBets.length ? st.myBets.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmtBet(b.amount) + ' Birr</small></span><span>' + b.mult.toFixed(2) + 'x</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmtBet(b.amount)) + '</span></div>').join('') : '<p style="text-align:center">No bets yet.</p>') + '</div>');
  }
  function openRules() {
    modal('How to Play', '<div class="body"><p>1. Choose your bet (' + fmtBet(C.minBet) + ' – ' + fmtBet(C.maxBet) + ' Birr) and tap <b>BET</b> before the round starts.</p><p>2. The jet takes off and the multiplier climbs.</p><p>3. Tap <b>CASH OUT</b> before the jet flies away — you win bet × multiplier.</p><p>4. If the jet flies away first, the bet is lost. Use <b>Auto Cash Out</b> to cash out at a target multiplier automatically.</p><p>5. A bet placed during flight is queued for the next round.</p></div>');
  }
  function openBonus() {
    modal('Rewards', '<div class="body"><p style="text-align:center">Leaderboard &amp; invite bonuses live on the site.</p></div><button class="mbtn" id="lbBtn">Leaderboard</button><button class="mbtn" id="invBtn" style="margin-top:10px">Invite &amp; Earn</button>', m => {
      m.querySelector('#lbBtn').onclick = () => { Sfx.click(); A.exit('leaderboard'); };
      m.querySelector('#invBtn').onclick = () => { Sfx.click(); A.exit('invite'); };
    });
  }
  function openAuto() {
    if ((st.myBet && !st.cashed) || st.queued) { toast('Auto cash out is locked for this bet', true); return; }
    modal('Auto Cash Out', '<div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (st.auto === x ? ' sel' : '') + '" data-x="' + x + '">' + x.toFixed(2) + 'x</button>').join('') + '<button class="cc' + (!st.auto ? ' sel' : '') + '" data-x="0">Off</button></div>', m => {
      m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); st.auto = +b.dataset.x || null; A.setAutoCashout(st.auto); toast(st.auto ? 'Auto cash out at ' + st.auto.toFixed(2) + 'x' : 'Auto cash out off'); closeModal(); });
    });
  }
  function openBetModal() {
    if ((st.myBet && !st.cashed) || st.queued) { toast('Bet is locked', true); return; }
    modal('Bet Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><button class="mbtn" id="ok">OK</button>', m => {
      const i = m.querySelector('#bi'); setTimeout(() => i.select(), 300);
      const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  }
  function fullscreen() {
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); }
  }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); }
    else if (a === 'haptic') { st.haptic = !st.haptic; sset('jetgame.haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'auto') openAuto(); else if (a === 'history') openHistory(); else if (a === 'mybets') openBets();
    else if (a === 'bonus') openBonus(); else if (a === 'rules') openRules(); else if (a === 'fullscreen') { closeDrawer(); fullscreen(); }
    else if (a === 'exit') { closeDrawer(); A.exit('lobby'); }
  });

  /* ---------------- boot ---------------- */
  function loop(now) {
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    update(dt, now); draw(now); hud(); requestAnimationFrame(loop);
  }
  async function boot() {
    addEventListener('resize', fit); fit();
    const s = await A.getState(); st.balance = s.balance; shownBal = s.balance; st.hist = s.history.slice(-30); st.phase = s.phase; st.roundId = s.roundId; st.startedAt = s.startedAt; st.endsAt = s.endsAt; st.k = s.k;
    setBal(st.balance); renderChips(false);
    const b = parseFloat(sget('jetgame.bet', C.defaultBet)); st.bet = isFinite(b) ? b : C.defaultBet; buildChips(); refreshDrawer();
    if (st.phase === 'waiting') { jet.mode = 'enter'; jet.ex = 0; jet.x = -260; } else { jet.mode = 'fly'; jet.x = W * .5; jet.y = H * .4; }
    document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
    requestAnimationFrame(loop);
  }
  boot();
  window.__LB = { st, jet, A };
})();
