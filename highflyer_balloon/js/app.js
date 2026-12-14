/* Tolo Birr (Balloon) — frontend only. All outcomes come from window.LuckBirrAdapter. */
(function () {
  'use strict';
  const C = window.LUCKBIRR_CONFIG, A = window.LuckBirrAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const W = 470; let H = 836, S = 1, DPR = 1;
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtBet = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const tg = (function () { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } })();
  const HOST = A.host || null, UID = (HOST && HOST.uid) || 'u';
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---------------- state ---------------- */
  const st = {
    phase: 'waiting', roundId: 0, startedAt: 0, endsAt: 0, k: 0.12, balance: C.startBalance || 0,
    bet: Math.max(C.minBet, parseFloat(sget('luckbirr.balloon.bet', C.defaultBet)) || C.defaultBet), myBet: null, queued: false, cashed: null, auto: null,
    hist: [], mult: 1, crashM: 1, haptic: sget('luckbirr.balloon.haptic', '1') !== '0', myBets: [], players: []
  };
  try { st.myBets = JSON.parse(sget('hfb.bets.' + UID, '[]')); } catch (e) {}
  let shownBal = st.balance;

  /* ---------------- layout ---------------- */
  const panelTop = () => H - 246;
  function fit() {
    const vw = innerWidth, vh = innerHeight;
    S = Math.min(vw / W, vh / 760); H = Math.min(Math.round(vh / S), 1100);
    const left = (vw - W * S) / 2, top = Math.max(0, (vh - H * S) / 2);
    stage.style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + S + ');left:' + left + 'px;top:' + top + 'px';
    DPR = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    buildWorld();
  }

  /* ---------------- scene assets ---------------- */
  const img = src => { const i = new Image(); i.src = src; return i; };
  const balloonImg = img('assets/img/balloon.png'), castleImg = img('assets/img/castle.png'), mountImg = img('assets/img/mount.png');
  const BW = 183.75, BH = 258.5;
  let mips = null;                       // pre-scaled copies -> no shimmering when the balloon scales
  function buildMips() {
    if (mips || !balloonImg.naturalWidth) return; mips = []; let src = balloonImg, w = balloonImg.naturalWidth, h = balloonImg.naturalHeight; mips.push({ w, c: src });
    while (w > 120) { w = Math.round(w / 2); h = Math.round(h / 2); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); mips.push({ w, c }); src = c; }
  }
  function mipFor(px) { let best = mips[0]; for (const m of mips) if (m.w >= px) best = m; return best.c; }
  const BURN = { x: .449, y: .725 }, BASK = { x: .395, y: .977 };
  let clouds = [], stars = [], sparks4 = [], lights = [];
  function mkCloud(w, h, tone) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), n = 30 + (w / 7 | 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = w * (.1 + .8 * t) + rnd(-8, 8), bell = Math.sin(Math.PI * t) * .5 + .5, r = h * rnd(.13, .32) * bell + 6, y = h * .68 - r * rnd(.1, .8);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.72, 'rgba(255,255,255,.92)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-atop'; const lg = g.createLinearGradient(0, 0, 0, h);
    if (tone === 'p') { lg.addColorStop(0, '#d2a6ff'); lg.addColorStop(.45, '#8a52e0'); lg.addColorStop(1, '#3a1f9a'); }
    else { lg.addColorStop(0, '#6a78e0'); lg.addColorStop(.5, '#3a3fb0'); lg.addColorStop(1, '#171a6e'); }
    g.fillStyle = lg; g.fillRect(0, 0, w, h); return c;
  }
  function buildWorld() {
    const pt = panelTop(), P = [mkCloud(320, 130, 'p'), mkCloud(260, 110, 'p'), mkCloud(220, 90, 'p')], B = [mkCloud(260, 110, 'b'), mkCloud(200, 90, 'b')];
    clouds = []; const add = (spr, x, y, s, z, a) => clouds.push({ spr, x, y, y0: y, s, z, a });
    add(B[0], -70, 150, 1.3, .3, .9); add(B[1], 360, 120, 1.1, .25, .85); add(B[1], -50, pt - 130, .8, .35, .7); add(B[0], 330, pt - 170, .9, .3, .7);
    add(P[0], -90, pt - 78, 1.2, .8, 1); add(P[1], 100, pt - 62, 1.25, .9, 1); add(P[2], 230, pt - 74, 1.2, 1, 1); add(P[0], 330, pt - 70, 1.1, .85, 1); add(P[1], 20, pt - 42, 1.1, 1, 1); add(P[2], 190, pt - 40, 1.3, 1.1, 1); add(P[0], 350, pt - 36, 1.2, 1, 1);
    stars = Array.from({ length: 130 }, () => ({ x: rnd(0, W), y: rnd(60, pt - 60), r: rnd(.4, 1.5), p: rnd(0, 7) }));
    sparks4 = [[22, 90], [442, 94], [70, 313], [60, 400], [30, 250], [150, 150], [330, 60], [445, 270]].map(([x, y], i) => ({ x, y, p: i * 1.3, s: rnd(5, 9) }));
    lights = Array.from({ length: 90 }, () => ({ x: rnd(170, 340), y: pt - 120 + rnd(-6, 26), p: rnd(0, 7), c: Math.random() < .4 ? '#fff' : '#ffc860' }));
  }

  /* ---------------- flight model ---------------- */
  const bl = { x: 150, y: 470, rot: 0, sc: .5, vis: 1, mode: 'idle', fly: 0, ex: 0, vy: 0, a: 1, sq: 1 };
  let particles = [], flash = 0, lastT = performance.now(), tAcc = 0, spAcc = 0, camDrop = 0;
  function curMult() { return st.phase === 'flying' ? Math.exp(st.k * Math.max(0, (Date.now() - st.startedAt) / 1000)) : st.phase === 'crashed' ? st.crashM : 1; }
  const ang = () => bl.rot * Math.PI / 180;
  function local(nx, ny) { const w = BW * bl.sc, h = BH * bl.sc * bl.sq, a = ang(), dx = (nx - .5) * w, dy = (ny - .5) * h; return [bl.x + dx * Math.cos(a) - dy * Math.sin(a), bl.y + dx * Math.sin(a) + dy * Math.cos(a)]; }
  const FY = () => 302 + (H - 836) * .3;
  function emit(o) { if (particles.length < 260) particles.push(o); }
  function trailPts() {
    const e = local(BASK.x, BASK.y + .01), P0 = [-20, panelTop() - 52], C1 = [e[0] * .55 - 40, panelTop() - 46], C2 = [e[0] - 55, Math.min(panelTop() - 50, e[1] + 85)], pts = [];
    for (let i = 0; i <= 40; i++) { const s = i / 40, u = 1 - s; pts.push([u * u * u * P0[0] + 3 * u * u * s * C1[0] + 3 * u * s * s * C2[0] + s * s * s * e[0], u * u * u * P0[1] + 3 * u * u * s * C1[1] + 3 * u * s * s * C2[1] + s * s * s * e[1]]); }
    return pts;
  }

  function update(dt, now) {
    const t = now / 1000, m = curMult(); st.mult = m; const flying = st.phase === 'flying';
    const secs = flying ? (Date.now() - st.startedAt) / 1000 : 0, qq = flying ? 1 - Math.exp(-secs / 3.2) : 0;
    camDrop += ((flying || st.phase === 'crashed' ? 24 : 0) - camDrop) * Math.min(1, dt * .6);
    if (st.phase === 'crashed') {
      bl.fly += dt; bl.vy += 520 * dt; bl.y += bl.vy * dt; bl.rot += dt * 70 * (bl.x > 218 ? 1 : -1); bl.sq = Math.max(.35, bl.sq - dt * .9); bl.sc *= 1 - dt * .55; bl.a = Math.max(0, 1 - bl.fly * 1.1); if (bl.a <= 0) bl.vis = 0;
    } else if (bl.mode === 'enter') {
      bl.ex += dt / 1.2; const e = 1 - Math.pow(1 - Math.min(1, bl.ex), 3);
      bl.x = 150; bl.y = panelTop() + 80 - (80 + 110) * e; bl.sc = .5; bl.rot = 0; bl.sq = 1; bl.a = 1; bl.vis = 1; if (bl.ex >= 1) bl.mode = 'idle';
    } else {
      const sx = 150, sy = panelTop() - 110, fx = 218, fy = FY(), tx = sx + (fx - sx) * qq, ty = sy + (fy - sy) * qq + Math.sin(t * 1.4) * (flying ? 6 : 4);
      bl.x += (tx + Math.sin(t * .9) * 3 - bl.x) * Math.min(1, dt * 8); bl.y += (ty - bl.y) * Math.min(1, dt * 8);
      bl.sc += ((.5 + .5 * Math.min(1, qq * 1.05)) - bl.sc) * Math.min(1, dt * 4); bl.rot = Math.sin(t * 1.1) * 2.6 + Math.sin(t * .6) * 1; bl.sq = 1; bl.a = 1; bl.vis = 1; bl.vy = 0;
    }
    // burner embers & trail sparkles
    if (bl.vis && st.phase !== 'crashed') {
      tAcc += dt * 24; while (tAcc > 1) { tAcc--; const [x, y] = local(BURN.x, BURN.y); emit({ k: 'e', x, y, vx: rnd(-8, 8), vy: rnd(-50, -20), life: rnd(.5, 1), age: 0, r: rnd(.8, 1.8) }); }
      spAcc += dt * (flying ? 90 : 25); const tp = trailPts();
      while (spAcc > 1) { spAcc--; const i = 22 + (Math.random() * 18 | 0), p = tp[i]; emit({ k: 's', x: p[0] + rnd(-5, 5), y: p[1] + rnd(-5, 5), vx: rnd(-30, -6), vy: rnd(8, 34), life: rnd(.6, 1.5), age: 0, r: rnd(.8, 2.2) }); }
    }
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } if (p.k === 'c') p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'c') p.rot += p.vr * dt; }
    for (const c of clouds) { c.x -= (flying ? 12 : 5) * c.z * dt; c.y = c.y0 + camDrop * c.z * .8; const w = c.spr.width * c.s; if (c.x < -w) c.x = W + rnd(0, 60); }
    flash = Math.max(0, flash - dt * 2.4);
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; setBal(shownBal); }
  }

  /* ---------------- drawing ---------------- */
  function star4(x, y, r, a) { ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .18, y - r * .18); ctx.lineTo(x + r, y); ctx.lineTo(x + r * .18, y + r * .18); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .18, y + r * .18); ctx.lineTo(x - r, y); ctx.lineTo(x - r * .18, y - r * .18); ctx.closePath(); ctx.fill(); }
  function draw(now) {
    const t = now / 1000, pt = panelTop();
    ctx.setTransform(S * DPR, 0, 0, S * DPR, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, pt); sky.addColorStop(0, '#020f56'); sky.addColorStop(.08, '#01062c'); sky.addColorStop(.25, '#00092f'); sky.addColorStop(.4, '#001060'); sky.addColorStop(.55, '#011a78'); sky.addColorStop(.7, '#1c2fa8'); sky.addColorStop(.9, '#2a2a9c'); sky.addColorStop(1, '#3a2a9e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (const s of stars) { ctx.fillStyle = 'rgba(255,255,255,' + (.25 + .75 * Math.abs(Math.sin(t * 1.2 + s.p))).toFixed(3) + ')'; ctx.fillRect(s.x, s.y + camDrop * .1, s.r, s.r); }
    for (const s of sparks4) star4(s.x, s.y + camDrop * .1, s.s * (.6 + .4 * Math.sin(t * 2 + s.p)), .55 + .45 * Math.sin(t * 2 + s.p));
    // distant scenery (real cutouts from the reference)
    ctx.save(); ctx.translate(0, camDrop * .7);
    if (mountImg.complete && mountImg.naturalWidth) ctx.drawImage(mountImg, 165, pt - 115, 180, 47.5);
    if (castleImg.complete && castleImg.naturalWidth) ctx.drawImage(castleImg, 0, pt - 223, 132.5, 110);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) { ctx.fillStyle = l.c; ctx.globalAlpha = .25 + .55 * Math.abs(Math.sin(t * 1.5 + l.p)); ctx.fillRect(l.x, l.y, 1.4, 1.4); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.restore();
    // back clouds
    for (const c of clouds) if (c.z < .5) { ctx.globalAlpha = c.a; ctx.drawImage(c.spr, c.x, c.y, c.spr.width * c.s, c.spr.height * c.s); }
    ctx.globalAlpha = 1;
    // trail
    if (bl.vis && st.phase !== 'crashed' || (st.phase === 'crashed' && bl.fly < .8)) {
      const tp = trailPts(), fade = st.phase === 'crashed' ? Math.max(0, 1 - bl.fly * 1.3) : 1; ctx.lineCap = 'round';
      const e = tp[tp.length - 1], s0 = tp[0];
      [[22, .14, '255,190,40'], [11, .42, '255,200,60'], [4.6, 1, '255,246,170']].forEach(([w, al, col]) => {
        const lg = ctx.createLinearGradient(s0[0], s0[1], e[0], e[1]); lg.addColorStop(0, 'rgba(' + col + ',0)'); lg.addColorStop(.7, 'rgba(' + col + ',' + (al * fade * .85) + ')'); lg.addColorStop(1, 'rgba(' + col + ',' + (al * fade) + ')');
        ctx.strokeStyle = lg; ctx.lineWidth = w; ctx.beginPath(); tp.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
      });
    }
    // sparkle particles behind balloon
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) if (p.k === 's') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(255,215,110,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    // balloon
    if (bl.vis && balloonImg.complete && balloonImg.naturalWidth) {
      buildMips(); const w = BW * bl.sc, h = BH * bl.sc * bl.sq, spr = mipFor(w * S * DPR);
      ctx.globalCompositeOperation = 'lighter'; let gg = ctx.createRadialGradient(bl.x, bl.y, 10, bl.x, bl.y, w * .95); gg.addColorStop(0, 'rgba(255,70,40,' + (.22 * bl.a) + ')'); gg.addColorStop(1, 'rgba(255,70,40,0)'); ctx.fillStyle = gg; ctx.fillRect(bl.x - w, bl.y - w, w * 2, w * 2); ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(bl.x, bl.y); ctx.rotate(ang()); ctx.globalAlpha = bl.a; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(spr, -w / 2, -h / 2, w, h); ctx.restore(); ctx.globalAlpha = 1;
      if (st.phase !== 'crashed') {
        // burner flame (additive, flickering)
        const [fx, fy] = local(BURN.x, BURN.y), fl = 1 + Math.sin(t * 31) * .18 + Math.sin(t * 17 + 1) * .12, sc = bl.sc;
        ctx.globalCompositeOperation = 'lighter'; let g = ctx.createRadialGradient(fx, fy - 6 * sc, 0, fx, fy - 6 * sc, 60 * sc); g.addColorStop(0, 'rgba(255,200,100,.35)'); g.addColorStop(1, 'rgba(255,100,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy - 6 * sc, 60 * sc, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(fx, fy + 3 * sc); ctx.rotate(ang() + Math.sin(t * 9) * .06);
        [[7, 24, 'rgba(255,90,20,.8)'], [4.6, 18, 'rgba(255,170,40,.9)'], [2.6, 12, 'rgba(255,250,200,.95)']].forEach(([wd, hg, col]) => { const hh = hg * fl * sc; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-wd * sc, 0); ctx.quadraticCurveTo(-wd * sc * 1.1, -hh * .5, 0, -hh); ctx.quadraticCurveTo(wd * sc * 1.1, -hh * .5, wd * sc, 0); ctx.closePath(); ctx.fill(); });
        ctx.restore();
        for (const p of particles) if (p.k === 'e') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(255,190,80,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // burst confetti
    for (const p of particles) if (p.k === 'c') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, 1 - p.age / p.life); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); ctx.restore(); }
    ctx.globalAlpha = 1;
    // front clouds
    for (const c of clouds) if (c.z >= .5) { ctx.globalAlpha = c.a; ctx.drawImage(c.spr, c.x, c.y, c.spr.width * c.s, c.spr.height * c.s); }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,230,180,' + (flash * .5).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    const vg = ctx.createLinearGradient(0, 0, 0, 110); vg.addColorStop(0, 'rgba(2,4,30,.5)'); vg.addColorStop(1, 'rgba(2,4,30,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, 110);
  }

  /* ---------------- live players ---------------- */
  const lrows = $('lrows'), rowEls = {}; const ME = { avatar: 5, name: 'You', me: true };
  function buildRows() {
    lrows.innerHTML = ''; const all = [ME].concat(st.players.slice(0, 9)); Object.keys(rowEls).forEach(k => delete rowEls[k]);
    all.forEach((p, i) => { const d = document.createElement('div'); d.className = 'lp' + (p.me ? ' me' : ''); d.innerHTML = '<img alt="" src="assets/img/av' + p.avatar + '.png"><b>0.00x</b>'; d.style.transform = 'translateY(' + i * 35 + 'px)'; lrows.appendChild(d); rowEls[p.me ? 'me' : p.name] = { el: d, p, b: d.querySelector('b'), last: '' }; });
  }
  function updateRows() {
    const m = st.mult, fl = st.phase === 'flying', cr = st.phase === 'crashed';
    const meVal = st.cashed ? st.cashed.multiplier : (fl ? m : cr ? st.crashM : 1);
    const items = Object.values(rowEls).map(r => { const p = r.p; if (p.me) return { r, v: meVal, hit: !!st.cashed, me: true }; return { r, v: p.target, hit: true, me: false, out: false }; });
    items.sort((a, b) => b.v - a.v);
    items.forEach((it, i) => {
      const txt = it.v.toFixed(2) + 'x'; if (it.r.last !== txt) { it.r.b.textContent = txt; it.r.last = txt; }
      const idx = i; if (it.r.idx !== idx) { it.r.idx = idx; it.r.el.style.transform = 'translateY(' + idx * 35 + 'px)'; }
      it.r.el.classList.toggle('hit', it.hit && !it.me); it.r.el.classList.toggle('top', i === 0 && !it.me); it.r.el.classList.toggle('out', !!it.out);
    });
  }
  A.on('players', d => { st.players = d.players; buildRows(); const h = $('liveHead'); if (h && d.count != null) h.setAttribute('data-count', d.count); });
  A.on('error', d => { Sfx.error(); toast(d.message || 'Bet failed', true); });
  A.on('conn', d => toast(d.ok ? 'Reconnected' : 'Connection lost - reconnecting...', !d.ok));

  /* ---------------- HUD ---------------- */
  function setBal(v) { $('balance').textContent = fmt(v); $('balance2').textContent = fmt(v); }
  const multEl = $('mult'), multT = $('multT'), multV = $('multV'), statusEl = $('status');
  function setMultText(s, size) { multV.textContent = s; multT.dataset.t = s; multEl.style.fontSize = size + 'px'; }
  const chipClass = m => m < 2 ? 'c1' : m < 4 ? 'c2' : m < 10 ? 'c3' : 'c4';
  function setStatus(html) { if (!html) statusEl.classList.remove('on'); else { statusEl.innerHTML = html; statusEl.classList.add('on'); } }
  let lastTxt = '', rowT = 0;
  function hud(now) {
    const m = st.mult;
    if (st.phase === 'waiting') {
      const left = Math.max(0, (st.endsAt - Date.now()) / 1000), s = left.toFixed(1) + 's'; if (lastTxt !== s) { setMultText(s, 84); lastTxt = s; } multEl.className = 'wait';
      setStatus(st.myBet ? 'Bet placed · <b>' + fmtBet(st.myBet.amount) + ' Birr</b>' : st.queued ? 'Bet queued' : 'Next round — <b>place your bet!</b>');
    } else if (st.phase === 'flying') {
      const s = (Math.floor(m * 100) / 100).toFixed(2) + 'x', size = s.length > 7 ? 70 : s.length > 6 ? 82 : 96;
      if (lastTxt !== s) { setMultText(s, size); lastTxt = s; if (m > 1.5 && Math.floor(m) !== Math.floor(m - .02)) { multEl.classList.remove('pump'); void multEl.offsetWidth; multEl.classList.add('pump'); } }
      if (!multEl.classList.contains('pump')) multEl.className = '';
      if (st.myBet && !st.cashed) { const win = Math.floor(st.myBet.amount * m * 100) / 100; $('cashSub').textContent = '+' + fmt(win); setStatus('Win <b class="g">' + fmt(win) + '</b>'); }
      else if (st.cashed) setStatus('Cashed out <b class="g">' + st.cashed.multiplier.toFixed(2) + 'x</b> · +' + fmt(st.cashed.win)); else setStatus(st.queued ? 'Bet queued for next round' : '');
    } else if (st.phase === 'crashed' && Date.now() - (st.crashedAt || 0) > 3500) {
      const nl = Math.max(0, Math.ceil(((st.nextAt || 0) - Date.now()) / 1000));
      setStatus((st.queued ? 'Bet queued - ' : '') + 'Next round in <b>' + nl + 's</b>');
    }
    if (now - rowT > 120) { rowT = now; updateRows(); }
    controls();
  }
  let ctlKey = '';
  function controls() {
    const bb = $('betBtn'), cb = $('cashBtn'), lbl = $('betLbl'), sub = $('betSub'), live = st.phase === 'flying' && st.myBet && !st.cashed;
    $('cashSub').style.display = live ? '' : 'none'; const key = [st.phase, !!st.myBet, st.queued, !!st.cashed, live].join(); if (key === ctlKey) return; ctlKey = key;
    const cancel = (st.phase === 'waiting' && st.myBet) || st.queued; bb.classList.toggle('cancel', !!cancel); lbl.textContent = cancel ? 'CANCEL' : 'BET';
    sub.textContent = cancel ? (st.queued ? 'next round' : 'tap to refund') : (st.phase !== 'waiting' ? 'for next round' : ''); bb.classList.toggle('hasSub', !!sub.textContent);
    cb.classList.toggle('dis', !live); cb.classList.toggle('live', !!live); cb.classList.toggle('hasSub', !!live);
    $('betPanel').classList.toggle('lock', !!((st.myBet && !st.cashed) || st.queued));
  }

  /* ---------------- bet controls ---------------- */
  const clampBet = v => Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100));
  function setBet(v) { st.bet = clampBet(v); $('betVal').textContent = fmtBet(st.bet); [...$('chipRow').children].forEach(b => b.classList.toggle('sel', +b.dataset.v === st.bet)); sset('luckbirr.balloon.bet', st.bet); }
  function step(dir) { const L = C.ladder; let i; if (dir > 0) { i = L.findIndex(x => x > st.bet); if (i < 0) i = L.length - 1; } else { i = L.length - 1 - L.slice().reverse().findIndex(x => x < st.bet); if (i >= L.length) i = 0; } setBet(L[i]); }
  C.chips.forEach(v => { const b = document.createElement('button'); b.className = 'cc'; b.dataset.v = v; b.textContent = v; b.onclick = () => { Sfx.click(); setBet(v); }; $('chipRow').appendChild(b); });
  $('betMinus').onclick = () => { Sfx.click(); step(-1); }; $('betPlus').onclick = () => { Sfx.click(); step(1); }; $('betBox').onclick = () => { Sfx.click(); openBetModal(); };
  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 50 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  $('betBtn').onclick = async () => {
    Sfx.unlock();
    try {
      if ((st.phase === 'waiting' && st.myBet) || st.queued) { const r = await A.cancelBet(); st.balance = r.balance; st.myBet = null; st.queued = false; Sfx.cancel(); ctlKey = ''; toast('Bet cancelled'); return; }
      if (st.bet > st.balance) { Sfx.error(); toast('Not enough balance - tap + to deposit', true); return; }
      const r = await A.placeBet(st.bet, st.auto); st.balance = r.balance; Sfx.bet(); buzz(20); ctlKey = ''; if (r.status === 'placed') st.myBet = { amount: st.bet }; else st.queued = true;
    } catch (e) { Sfx.error(); toast(e.message === 'insufficient' ? 'Not enough balance' : (e.body && e.body.error) || (e.message && e.message.length < 60 ? e.message : 'Bet failed'), true); }
  };
  $('cashBtn').onclick = async () => { try { await A.cashOut(); } catch (e) { Sfx.error(); toast(e.message === 'crashed' ? 'Too late - balloon burst' : 'Cash out not available', true); } };

  /* ---------------- adapter events ---------------- */
  function burst() { const [x, y] = [bl.x, bl.y - 20]; for (let i = 0; i < 60; i++) emit({ k: 'c', x: x + rnd(-40, 40), y: y + rnd(-50, 40), vx: rnd(-220, 220), vy: rnd(-260, 60), vr: rnd(-12, 12), rot: rnd(0, 6), life: rnd(.9, 1.7), age: 0, r: rnd(3, 6), col: ['#e8231a', '#ff5a2a', '#ffc21a', '#fff1a0'][i % 4] }); }
  A.on('phase', d => {
    st.phase = d.phase; st.roundId = d.roundId; ctlKey = ''; lastTxt = '';
    if (d.phase === 'waiting') { st.endsAt = d.endsAt; st.myBet = null; st.cashed = null; bl.mode = 'enter'; bl.ex = 0; bl.fly = 0; bl.vis = 1; bl.vy = 0; bl.sq = 1; bl.a = 1; particles.length = 0; setTimeout(() => { if (!st.myBet) st.queued = false; ctlKey = ''; }, 30); Sfx.engineStop(); }
    else if (d.phase === 'flying') { st.startedAt = d.startedAt; st.k = d.k; bl.mode = 'fly'; Sfx.launch(); Sfx.engineStart(); buzz(25); }
    else if (d.phase === 'crashed') {
      st.crashM = d.multiplier; st.hist.push(d.multiplier); bl.fly = 0; bl.vy = -60; flash = 1; Sfx.engineStop(); Sfx.crash(); burst();
      setMultText(d.multiplier.toFixed(2) + 'x', 96); multEl.className = 'crash'; lastTxt = 'x'; st.nextAt = d.nextAt || 0; st.crashedAt = Date.now(); setStatus(st.myBet && !st.cashed ? 'Balloon burst! <b class="r">-' + fmtBet(st.myBet.amount) + '</b>' : 'Balloon <b class="r">burst!</b>'); buzz(80);
    }
  });
  A.on('bet', d => { st.myBet = { amount: d.amount }; st.queued = false; st.balance = d.balance; ctlKey = ''; });
  A.on('balance', d => { st.balance = d.balance; });
  A.on('cashed', d => { st.cashed = d; st.balance = d.balance; ctlKey = ''; Sfx.cash(); buzz(40); logBet(d.amount, d.multiplier, d.win); pop('+' + fmt(d.win) + ' Birr', d.multiplier.toFixed(2) + 'x' + (d.auto ? ' · auto' : '')); for (let i = 0; i < 24; i++) emit({ k: 'c', x: bl.x, y: bl.y + 30, vx: rnd(-170, 170), vy: rnd(-380, -120), vr: rnd(-9, 9), rot: rnd(0, 6), life: rnd(.9, 1.4), age: 0, r: rnd(3, 5), col: '#ffc21a' }); });
  A.on('lost', d => { logBet(d.amount, d.multiplier, 0); pop('-' + fmtBet(d.amount) + ' Birr', '', true); });
  A.on('recent', d => { const f = $('feed'), e = document.createElement('div'); e.innerHTML = d.name + ' <b>' + d.mult.toFixed(2) + 'x</b>'; f.appendChild(e); setTimeout(() => e.remove(), 2700); while (f.children.length > 2) f.firstChild.remove(); });
  function pop(t, sm, lose) { const p = $('pop'); p.innerHTML = ''; const d = document.createElement('div'); if (lose) d.className = 'l'; d.innerHTML = t + (sm ? '<small>' + sm + '</small>' : ''); p.appendChild(d); }
  function logBet(amount, mult, win) { st.myBets.unshift({ t: Date.now(), amount, mult, win }); st.myBets.length = Math.min(st.myBets.length, 30); sset('hfb.bets.' + UID, JSON.stringify(st.myBets)); }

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
  const bonusDot = () => { $('bonusDot').classList.remove('on'); };
  function openDeposit() { if (HOST && HOST.openWallet) HOST.openWallet(); else toast('Open the wallet from the main app', true); }
  $('plusBtn').onclick = e => { e.stopPropagation(); Sfx.click(); openDeposit(); }; $('wallet').onclick = () => { Sfx.click(); openDeposit(); }; $('logo').onclick = () => { Sfx.click(); toast('Tolo Birr — rise high, cash out in time!'); };
  $('balance2').parentNode.onclick = () => { Sfx.click(); openDeposit(); };
  function openHistory() { modal('Round History', '<div class="body"><div class="hchips">' + st.hist.slice().reverse().map(m => '<span class="chp ' + chipClass(m) + '">' + m.toFixed(2) + 'x</span>').join('') + '</div></div>'); }
  $('liveHead').onclick = () => { Sfx.click(); openHistory(); };
  function openBets() { modal('My Bets', '<div class="body">' + (st.myBets.length ? st.myBets.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmtBet(b.amount) + ' Birr</small></span><span>' + b.mult.toFixed(2) + 'x</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmtBet(b.amount)) + '</span></div>').join('') : '<p style="text-align:center">No bets yet.</p>') + '</div>'); }
  function openRules() { modal('How to Play', '<div class="body"><p>1. Choose your bet (10 – 10,000 Birr) and tap <b>BET</b> before the round starts.</p><p>2. The balloon rises and the multiplier climbs.</p><p>3. Tap <b>CASH OUT</b> before the balloon bursts — you win bet × multiplier.</p><p>4. If it bursts first, the bet is lost. Use <b>Auto Cash Out</b> to cash out automatically.</p><p>5. <b>Live Players</b> shows other players\' cash-out targets; your row follows the live multiplier.</p></div>'); }
  function openBonus() { if (HOST && HOST.openBonus) HOST.openBonus(); else openDeposit(); }
  function openAuto() { modal('Auto Cash Out', '<div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (st.auto === x ? ' sel' : '') + '" data-x="' + x + '">' + x.toFixed(2) + 'x</button>').join('') + '<button class="cc' + (!st.auto ? ' sel' : '') + '" data-x="0">Off</button></div>', m => { m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); st.auto = +b.dataset.x || null; A.setAutoCashout(st.auto); toast(st.auto ? 'Auto cash out at ' + st.auto.toFixed(2) + 'x' : 'Auto cash out off'); closeModal(); }); }); }
  function openBetModal() { if ((st.myBet && !st.cashed) || st.queued) { toast('Bet is locked', true); return; } modal('Bet Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); setTimeout(() => i.select(), 300); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset('luckbirr.balloon.haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'auto') openAuto(); else if (a === 'history') openHistory(); else if (a === 'mybets') openBets(); else if (a === 'bonus') openBonus(); else if (a === 'rules') openRules();
    else if (a === 'fullscreen') { closeDrawer(); fullscreen(); } else if (a === 'lobby') { closeDrawer(); if (HOST && HOST.exit) HOST.exit('lobby'); }
  });

  /* ---------------- boot ---------------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; update(dt, now); draw(now); hud(now); requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { const sa = tg.safeAreaInset || {}, ca = tg.contentSafeAreaInset || {}; stage.style.setProperty('--sab', ((sa.bottom || 0) + (ca.bottom || 0)) + 'px'); } catch (e) {} }
    addEventListener('resize', fit); fit();
    let s; try { s = await A.getState(); } catch (e) { toast(e.message === 'NO_HOST' ? 'Open High Flyer from the app' : e.message === 'disabled' ? 'High Flyer is temporarily closed' : 'Cannot connect - try again', true); setStatus('Offline'); requestAnimationFrame(loop); return; }
    st.crashM = s.crash || 1; st.nextAt = s.nextAt || 0; st.myBet = s.myBet; st.cashed = s.cashed; if (s.myBet && s.myBet.auto) st.auto = st.auto || s.myBet.auto;
    st.balance = s.balance; shownBal = s.balance; st.hist = s.history.slice(-30); st.phase = s.phase; st.roundId = s.roundId; st.startedAt = s.startedAt; st.endsAt = s.endsAt; st.k = s.k; if (s.players && s.players.length) { st.players = s.players; buildRows(); }
    setBal(st.balance); setBet(st.bet); refreshDrawer(); bonusDot();
    if (st.phase === 'waiting') { bl.mode = 'enter'; bl.ex = 0; } else { bl.mode = 'fly'; bl.x = 218; bl.y = FY(); bl.sc = 1; }
    document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
    requestAnimationFrame(loop);
  }
  boot();
  window.__LB = { st, bl, A };
})();
