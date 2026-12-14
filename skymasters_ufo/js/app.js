/* Sky Masters (UFO design) — REAL betting. Frontend only: all outcomes come from window.LuckBirrAdapter (live_adapter.js -> server engine "skymasters"). */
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
  const K = 'skymasters.';

  /* ---------------- state ---------------- */
  const st = {
    phase: 'waiting', roundId: 0, startedAt: 0, endsAt: 0, k: 0.12, balance: C.startBalance || 0,
    bet: Math.max(C.minBet, parseFloat(sget(K + 'bet', C.defaultBet)) || C.defaultBet), myBet: null, queued: false, cashed: null, auto: null,
    hist: [], mult: 1, crashM: 1, haptic: sget(K + 'haptic', '1') !== '0', myBets: [], players: []
  };
  try { st.myBets = JSON.parse(sget('skm.bets.' + UID, '[]')); } catch (e) {}
  let shownBal = st.balance;
  const panelTop = () => H - 269;

  /* ---------------- scene assets (cutouts from the reference) ---------------- */
  const IMG = {}; const names = ['ufo', 'planetL', 'moon', 'planetB', 'ast1', 'ast2', 'ast3', 'ast4'];
  names.forEach(n => { const i = new Image(); i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, wDesign) {                          // pre-scaled copy at device resolution -> no shimmer
    const im = IMG[name]; if (!im.naturalWidth) return null; const px = Math.max(4, Math.round(wDesign * S * DPR)), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, w = im.naturalWidth, h = im.naturalHeight;
    while (w / 2 >= px) { const nw = Math.round(w / 2), nh = Math.round(h / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; w = nw; h = nh; }
    return (cache[key] = src);
  }
  const UW = 245, UH = 128.75, ENG = { x: .60, y: .72 };
  // trail path (design px, y relative to the panel top) – the golden swirl from the reference
  const PATH = [[20, -40], [28, -26], [60, -10], [130, -14], [205, -45], [262, -100], [290, -160], [296, -182]];
  function spline(u) {                                    // Catmull-Rom through PATH, u in [0,1]
    const n = PATH.length - 1, f = Math.min(.9999, Math.max(0, u)) * n, i = Math.floor(f), t = f - i, p = j => PATH[Math.max(0, Math.min(n, j))];
    const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), q = k => .5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t);
    return [q(0), q(1) + panelTop()];
  }
  let bgCv = null, stars = [], clouds = [], rocks = [];
  function mkCloud(w, h, tone) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), n = 30 + (w / 7 | 0);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = w * (.1 + .8 * t) + rnd(-8, 8), bell = Math.sin(Math.PI * t) * .5 + .5, r = h * rnd(.13, .32) * bell + 6, y = h * .68 - r * rnd(.1, .8);
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.72, 'rgba(255,255,255,.92)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-atop'; const lg = g.createLinearGradient(0, 0, 0, h);
    if (tone === 'p') { lg.addColorStop(0, '#c9a0ff'); lg.addColorStop(.45, '#7a46e0'); lg.addColorStop(1, '#2a1a8a'); } else { lg.addColorStop(0, '#5a8cff'); lg.addColorStop(.5, '#2f48c8'); lg.addColorStop(1, '#141a78'); }
    g.fillStyle = lg; g.fillRect(0, 0, w, h); return c;
  }
  function buildWorld() {
    const pt = panelTop();
    bgCv = document.createElement('canvas'); bgCv.width = Math.round(W * S * DPR); bgCv.height = Math.round(H * S * DPR); const g = bgCv.getContext('2d'); g.scale(S * DPR, S * DPR);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#06093a'); sky.addColorStop(.35, '#0a1470'); sky.addColorStop(.7, '#16106a'); sky.addColorStop(1, '#0a0a4a'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const blob = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    blob(430, 90, 230, 'rgba(140,60,235,.55)'); blob(380, 250, 160, 'rgba(90,60,230,.35)'); blob(40, 330, 200, 'rgba(20,100,240,.4)'); blob(250, pt - 120, 260, 'rgba(110,50,220,.35)'); blob(60, pt - 40, 200, 'rgba(60,40,200,.4)'); blob(240, 40, 180, 'rgba(30,60,220,.35)');
    const vg = g.createRadialGradient(W / 2, H * .45, H * .25, W / 2, H * .45, H * .8); vg.addColorStop(0, 'rgba(0,0,10,0)'); vg.addColorStop(1, 'rgba(0,0,16,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    stars = Array.from({ length: 150 }, () => ({ x: rnd(0, W), y: rnd(0, pt), r: rnd(.4, 1.5), p: rnd(0, 7) }));
    const P = [mkCloud(320, 130, 'p'), mkCloud(260, 110, 'p'), mkCloud(220, 90, 'b')]; clouds = [];
    [[-90, pt - 80, 1.2, .8, P[0]], [90, pt - 64, 1.25, .9, P[1]], [230, pt - 78, 1.2, 1, P[2]], [330, pt - 70, 1.1, .85, P[0]], [10, pt - 40, 1.1, 1, P[1]], [190, pt - 42, 1.3, 1.1, P[2]], [350, pt - 36, 1.2, 1, P[0]]].forEach(([x, y, s, z, spr]) => clouds.push({ spr, x, y, y0: y, s, z }));
    rocks = [['ast1', .7, 233.7, 43, 49.3, 8], ['ast2', 108, 255.3, 21.3, 21.2, -14], ['ast3', 29.7, 348.8, 45, 44.5, 6], ['ast4', 224.8, pt - 77, 28.5, 28.5, -9], ['ast2', 12, 318, 11, 11, 20], ['ast2', 318, pt - 127, 16, 16, -12], ['ast2', 22, pt - 130, 14, 14, 18]].map(([n, x, y, w, h, v], i) => ({ n, x, y, w, h, v, p: i * 1.7, rot: rnd(0, 6) }));
  }
  function fit() {
    const vw = innerWidth, vh = innerHeight; S = Math.min(vw / W, vh / 760); H = Math.min(Math.round(vh / S), 1100);
    const left = (vw - W * S) / 2, top = Math.max(0, (vh - H * S) / 2);
    stage.style.cssText = 'width:' + W + 'px;height:' + H + 'px;transform:scale(' + S + ');left:' + left + 'px;top:' + top + 'px';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * S * DPR); cv.height = Math.round(H * S * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px'; buildWorld();
  }

  /* ---------------- flight model ---------------- */
  const uf = { x: 130, y: 430, rot: 0, sc: .6, vis: 1, mode: 'idle', fly: 0, ex: 0, a: 1, u: 0, vx: 0, vy: 0 };
  const FS = ['255,235,160', '255,175,40', '255,95,10', '170,20,5'].map(c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(' + c + ',1)'); r.addColorStop(.45, 'rgba(' + c + ',.5)'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k; });
  let fAcc = 0, shake = 0, particles = [], flash = 0, lastT = performance.now(), spAcc = 0, bmAcc = 0, camDrop = 0, warp = 0;
  function curMult() { return st.phase === 'flying' ? Math.exp(st.k * Math.max(0, (Date.now() - st.startedAt) / 1000)) : st.phase === 'crashed' ? st.crashM : 1; }
  const ang = () => uf.rot * Math.PI / 180;
  function local(nx, ny) { const w = UW * uf.sc, h = UH * uf.sc, a = ang(), dx = (nx - .5) * w, dy = (ny - .5) * h; return [uf.x + dx * Math.cos(a) - dy * Math.sin(a), uf.y + dx * Math.sin(a) + dy * Math.cos(a)]; }
  function emit(o) { if (particles.length < 900) particles.push(o); }

  function update(dt, now) {
    const t = now / 1000, m = curMult(); st.mult = m; const flying = st.phase === 'flying';
    const secs = flying ? (Date.now() - st.startedAt) / 1000 : 0, qq = flying ? 1 - Math.exp(-secs / 3.4) : 0;
    camDrop += ((flying ? 14 : 0) - camDrop) * Math.min(1, dt * .6);
    if (st.phase === 'crashed') {
      uf.fly += dt; uf.vx += 900 * dt; uf.vy -= 700 * dt; uf.x += (uf.vx) * dt; uf.y += uf.vy * dt; uf.sc = Math.max(.05, uf.sc * (1 - dt * 2.4)); uf.rot += dt * 40; uf.a = Math.max(0, 1 - uf.fly * 1.5); if (uf.a <= 0) uf.vis = 0; warp = Math.max(0, 1 - uf.fly * 1.3);
    } else if (uf.mode === 'enter') {
      uf.ex += dt / 1.2; const e = 1 - Math.pow(1 - Math.min(1, uf.ex), 3), pe = spline(0), tx = Math.max(125, pe[0] + 40), ty = pe[1] - 98;
      uf.x = -160 + (tx + 160) * e; uf.y = ty; uf.sc = .6; uf.rot = (1 - e) * -10; uf.a = 1; uf.vis = 1; if (uf.ex >= 1) uf.mode = 'idle'; uf.u = 0;
    } else {
      uf.u = qq; const pe = spline(Math.max(.03, qq)), tx = Math.max(125, Math.min(pe[0] - 78, W - 138)), ty = pe[1] - 70 + Math.sin(t * 1.5) * (flying ? 5 : 4);
      uf.x += (tx + Math.sin(t * .8) * 4 - uf.x) * Math.min(1, dt * 8); uf.y += (ty - uf.y) * Math.min(1, dt * 8);
      uf.sc += ((.6 + .4 * Math.min(1, qq * 1.05)) - uf.sc) * Math.min(1, dt * 4); uf.rot = Math.sin(t * 1.2) * 2.2 + Math.sin(t * .5) * 1.2 + (flying ? 6 + Math.sin(t * 2.4) * 3 : 0); uf.a = 1; uf.vis = 1; uf.vx = 0; uf.vy = 0; warp = 0;
    }
    if (uf.vis && st.phase !== 'crashed') {
      spAcc += dt * (flying ? 80 : 24); const u1 = Math.max(.03, uf.u);
      while (spAcc > 1) { spAcc--; const p = spline(u1 * rnd(.55, 1)); emit({ k: 's', x: p[0] + rnd(-6, 6), y: p[1] + rnd(-6, 6), vx: rnd(-14, 14), vy: rnd(-26, 6), life: rnd(.6, 1.5), age: 0, r: rnd(.8, 2.2) }); }
      bmAcc += dt * 40; while (bmAcc > 1) { bmAcc--; const [ex, ey] = local(ENG.x, ENG.y + .08); emit({ k: 'b', x: ex + rnd(-18, 18) * uf.sc, y: ey + rnd(0, 20), vx: rnd(-26, 10), vy: rnd(90, 180), life: rnd(.35, .8), age: 0, r: rnd(.8, 1.8) }); }
    }
    if (st.phase === 'crashed' && uf.vis) for (let i = 0; i < 2; i++) emit({ k: 'w', x: rnd(0, W), y: rnd(0, H * .8), vx: rnd(-700, -300), vy: rnd(200, 450), life: rnd(.25, .5), age: 0, r: rnd(18, 40) });
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const c of clouds) { c.x -= (flying ? 12 : 5) * c.z * dt; c.y = c.y0 + camDrop * c.z * .6; const w = c.spr.width * c.s; if (c.x < -w) c.x = W + rnd(0, 60); }
    for (const r of rocks) { r.rot += dt * r.v * .01; r.x += Math.sin(t * .2 + r.p) * dt * 1.5; }
    const sp = flying ? 14 + Math.min(m, 30) * 5 : 4;
    for (const q of stars) { q.x -= sp * .5 * q.r * dt; q.y += sp * q.r * dt; if (q.y > panelTop() || q.x < 0) { q.y = rnd(-10, 20); q.x = rnd(0, W + 80); } q.sp = flying ? Math.min(m, 30) : 0; }
    if (uf.vis && st.phase !== 'crashed') { fAcc += dt * (flying ? 120 : 60); const pw = flying ? 1 + Math.min(.9, Math.log(Math.max(1, m)) / 2.5) : .55, ca = Math.cos(ang()), sa = Math.sin(ang());
      while (fAcc > 1) { fAcc--; const o = [-.16, 0, .16][Math.random() * 3 | 0], [fx, fy] = local(.5 + o, .76), sp = rnd(150, 300) * pw * (o ? .8 : 1) * uf.sc / .6 * .6, dx = rnd(-.18, .18) + .12;
        emit({ k: 'f', x: fx + rnd(-4, 4), y: fy, vx: (-sa * 0 + dx * sp) - (flying ? 30 : 0), vy: sp * ca, life: rnd(.35, .75) * (.8 + .3 * pw), age: 0, r: rnd(6, 11) * (o ? .75 : 1) }); } }
    shake = flying ? Math.min(2.2, Math.max(0, m - 2) * .12) : 0;
    flash = Math.max(0, flash - dt * 2.2);
    if (shownBal !== st.balance) { shownBal += (st.balance - shownBal) * Math.min(1, dt * 7); if (Math.abs(st.balance - shownBal) < .01) shownBal = st.balance; setBal(shownBal); }
  }

  /* ---------------- drawing ---------------- */
  function drawSpr(name, x, y, w, h, rot, alpha) {
    const spr = pre(name, w); if (!spr) return; ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (rot) ctx.rotate(rot); if (alpha != null) ctx.globalAlpha = alpha; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(spr, -w / 2, -h / 2, w, h); ctx.restore();
  }
  function draw(now) {
    const t = now / 1000, pt = panelTop();
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (bgCv) ctx.drawImage(bgCv, 0, 0); ctx.setTransform(S * DPR, 0, 0, S * DPR, shake ? rnd(-shake, shake) * S * DPR : 0, shake ? rnd(-shake, shake) * S * DPR : 0);
    for (const s of stars) { const a = (.25 + .75 * Math.abs(Math.sin(t * 1.3 + s.p))).toFixed(3); if (s.sp > 2 && s.r > .8) { ctx.strokeStyle = 'rgba(190,215,255,' + a + ')'; ctx.lineWidth = s.r * .9; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.sp * .5 * s.r, s.y - s.sp * s.r); ctx.stroke(); } else { ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(s.x, s.y, s.r, s.r); } }
    // planets + moon (real cutouts, gentle float)
    drawSpr('planetL', 0, 117.5 + Math.sin(t * .3) * 2, 102.5, 237.5); drawSpr('moon', 390, 113 + Math.sin(t * .4 + 1) * 2, 56, 56.5, t * .02);
    drawSpr('planetB', 260, pt - 107 + camDrop * .5, 92.5, 102.5);
    for (const r of rocks) drawSpr(r.n, r.x, r.y + Math.sin(t * .6 + r.p) * 3 + camDrop * .3, r.w, r.h, r.rot);
    // trail
    if (uf.vis || st.phase === 'crashed') {
      const fade = st.phase === 'crashed' ? Math.max(0, 1 - uf.fly * 1.2) : 1, end = st.phase === 'crashed' ? 1 : Math.max(.03, uf.u), pts = []; for (let i = 0; i <= 50; i++) pts.push(spline(end * i / 50));
      if (fade > 0) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const a = pts[0], b = pts[pts.length - 1];
        [[26, .13, '255,170,30'], [13, .4, '255,190,40'], [5, 1, '255,244,160'], [1.8, 1, '255,255,255']].forEach(([w, al, col]) => {
          const lg = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); lg.addColorStop(0, 'rgba(' + col + ',0)'); lg.addColorStop(.3, 'rgba(' + col + ',' + (al * fade * .8) + ')'); lg.addColorStop(1, 'rgba(' + col + ',' + (al * fade) + ')');
          ctx.strokeStyle = lg; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
        });
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) if (p.k === 's') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(255,215,110,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    // tractor beam
    if (uf.vis && st.phase !== 'crashed') {
      const [ex, ey] = local(ENG.x, ENG.y), sc = uf.sc, len = 210 * sc, fl = (st.phase === 'flying' ? .32 : .8) + Math.sin(t * 22) * .06 + Math.sin(t * 9) * .05, bx = ex - 10 * sc;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(.1 + ang() * .5);
      let g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(255,255,255,' + .95 * fl + ')'); g.addColorStop(.12, 'rgba(120,220,255,' + .6 * fl + ')'); g.addColorStop(.6, 'rgba(40,120,255,' + .25 * fl + ')'); g.addColorStop(1, 'rgba(40,80,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-28 * sc, 0); ctx.lineTo(28 * sc, 0); ctx.lineTo(78 * sc, len); ctx.lineTo(-78 * sc, len); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 9; i++) { const o = (i - 4) / 4, w = (Math.sin(t * 3 + i * 1.7) * .5 + .5); ctx.strokeStyle = 'rgba(190,240,255,' + (.18 + .3 * w) * fl + ')'; ctx.lineWidth = 1 + w * 1.4; ctx.beginPath(); ctx.moveTo(o * 22 * sc, 0); ctx.lineTo(o * 74 * sc, len * (.7 + .3 * w)); ctx.stroke(); }
      ctx.restore();
      g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 50 * sc); g.addColorStop(0, 'rgba(255,230,160,' + .7 * fl + ')'); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 50 * sc, 0, 7); ctx.fill();
      // FIRE: soft additive particle flames (turbulent, colour shifts white -> yellow -> orange -> red)
      { ctx.globalCompositeOperation = 'lighter'; const pw = st.phase === 'flying' ? 1 + Math.min(.9, Math.log(Math.max(1, st.mult)) / 2.5) : .55;
        const [gx, gy] = local(.5, .76), gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, 80 * uf.sc * pw); gr.addColorStop(0, 'rgba(255,170,60,.28)'); gr.addColorStop(1, 'rgba(255,70,10,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, 80 * uf.sc * pw, 0, 7); ctx.fill();
        for (const p of particles) if (p.k === 'f') { const u = p.age / p.life, spr = FS[u < .08 ? 0 : u < .3 ? 1 : u < .65 ? 2 : 3], r = p.r * uf.sc * (1.6 - u * .9) * 1.7 * pw ** .5; ctx.globalAlpha = Math.min(1, (1 - u) * 1.15) * (u < .18 ? .55 : u < .72 ? .42 : .28); ctx.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2); }
        ctx.globalAlpha = 1; }
      for (const p of particles) if (p.k === 'b') { const a = 1 - p.age / p.life; ctx.fillStyle = 'rgba(170,230,255,' + a + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'source-over';
    // UFO
    if (uf.vis && IMG.ufo.naturalWidth) {
      const w = UW * uf.sc, h = UH * uf.sc, spr = pre('ufo', w);
      if (spr) { ctx.save(); ctx.translate(uf.x, uf.y); ctx.rotate(ang()); ctx.globalAlpha = uf.a; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(spr, -w / 2, -h / 2, w, h); ctx.restore(); ctx.globalAlpha = 1; }
      ctx.globalCompositeOperation = 'lighter'; const [ex, ey] = local(.5, .5), g = ctx.createRadialGradient(ex, ey, 10, ex, ey, w * .8); g.addColorStop(0, 'rgba(90,150,255,' + .16 * uf.a + ')'); g.addColorStop(1, 'rgba(90,150,255,0)'); ctx.fillStyle = g; ctx.fillRect(ex - w, ey - w, w * 2, w * 2); ctx.globalCompositeOperation = 'source-over';
    }
    // warp streaks on exit
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const p of particles) if (p.k === 'w') { const a = 1 - p.age / p.life; ctx.strokeStyle = 'rgba(190,220,255,' + a * .8 + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * .06, p.y - p.vy * .06); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    // foreground clouds
    for (const c of clouds) { ctx.globalAlpha = .96; ctx.drawImage(c.spr, c.x, c.y, c.spr.width * c.s, c.spr.height * c.s); }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(200,225,255,' + (flash * .6).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------------- live players ---------------- */
  const lrows = $('lrows'), rowEls = {}, RH = 32.5, ME = { avatar: 5, name: 'You', me: true };
  function buildRows() {
    lrows.innerHTML = ''; const all = [ME].concat(st.players.slice(0, 9)); Object.keys(rowEls).forEach(k => delete rowEls[k]);
    all.forEach((p, i) => { const d = document.createElement('div'); d.className = 'lp' + (p.me ? ' me' : ''); d.innerHTML = '<img alt="" src="assets/img/av' + p.avatar + '.png"><b>0.00x</b>'; d.style.transform = 'translateY(' + i * RH + 'px)'; lrows.appendChild(d); rowEls[p.me ? 'me' : p.name] = { el: d, p, b: d.querySelector('b'), last: '' }; });
  }
  function updateRows() {
    const m = st.mult, fl = st.phase === 'flying', cr = st.phase === 'crashed', meVal = st.cashed ? st.cashed.multiplier : (fl ? m : cr ? st.crashM : 1);
    const items = Object.values(rowEls).map(r => { const p = r.p; if (p.me) return { r, v: meVal, hit: !!st.cashed, me: true }; return { r, v: p.target, hit: true, me: false, out: false }; });
    items.sort((a, b) => b.v - a.v);
    items.forEach((it, i) => { const txt = it.v.toFixed(2) + 'x'; if (it.r.last !== txt) { it.r.b.textContent = txt; it.r.last = txt; } if (it.r.idx !== i) { it.r.idx = i; it.r.el.style.transform = 'translateY(' + i * RH + 'px)'; } it.r.el.classList.toggle('hit', it.hit && !it.me); it.r.el.classList.toggle('top', i === 0 && !it.me); it.r.el.classList.toggle('out', !!it.out); });
  }
  A.on('players', d => { st.players = d.players; buildRows(); const h = $('liveHead'); if (h && d.count != null) h.setAttribute('data-count', d.count); });
  A.on('error', d => { Sfx.error(); toast(d.message || 'Bet failed', true); });
  A.on('conn', d => toast(d.ok ? 'Reconnected' : 'Connection lost - reconnecting...', !d.ok));

  /* ---------------- HUD ---------------- */
  function setBal(v) { $('balance').textContent = fmt(v); $('balance2').textContent = fmt(v); }
  const multEl = $('mult'), multT = $('multT'), multV = $('multV'), statusEl = $('status');
  function setMultText(s, size) { multV.textContent = s; multT.dataset.t = s; multEl.style.fontSize = size + 'px'; }
  const chipClass = m => m < 2 ? 'c1' : m < 4 ? 'c3' : m < 10 ? 'c2' : 'c4';
  function renderChips(newOne) { const el = $('chips'); el.innerHTML = ''; st.hist.slice(-3).forEach((m, i, a) => { const d = document.createElement('span'); d.className = 'chp ' + chipClass(m) + (newOne && i === a.length - 1 ? ' new' : ''); d.textContent = m.toFixed(2) + 'x'; el.appendChild(d); }); }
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
    if (now - rowT > 120) { rowT = now; updateRows(); Sfx.engineSet(st.phase === 'flying' ? m : 1); }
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
  function setBet(v) { st.bet = clampBet(v); $('betVal').textContent = fmtBet(st.bet); [...$('chipRow').children].forEach(b => b.classList.toggle('sel', +b.dataset.v === st.bet)); sset(K + 'bet', st.bet); }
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
  $('cashBtn').onclick = async () => { try { await A.cashOut(); } catch (e) { Sfx.error(); toast(e.message === 'crashed' ? 'Too late — UFO warped away' : 'Cash out not available', true); } };

  /* ---------------- adapter events ---------------- */
  A.on('phase', d => {
    st.phase = d.phase; st.roundId = d.roundId; ctlKey = ''; lastTxt = '';
    if (d.phase === 'waiting') { st.endsAt = d.endsAt; st.myBet = null; st.cashed = null; uf.mode = 'enter'; uf.ex = 0; uf.fly = 0; uf.vis = 1; uf.vx = 0; uf.vy = 0; uf.a = 1; uf.sc = .6; particles.length = 0; setTimeout(() => { if (!st.myBet) st.queued = false; ctlKey = ''; }, 30); Sfx.engineStart(true); }
    else if (d.phase === 'flying') { st.startedAt = d.startedAt; st.k = d.k; uf.mode = 'fly'; Sfx.launch(); Sfx.engineStart(false); buzz(25); }
    else if (d.phase === 'crashed') {
      st.crashM = d.multiplier; st.nextAt = d.nextAt || 0; st.crashedAt = Date.now(); st.hist.push(d.multiplier); uf.fly = 0; uf.vx = 60; uf.vy = -40; flash = 1; Sfx.engineStop(); Sfx.crash();
      setMultText(d.multiplier.toFixed(2) + 'x', 96); multEl.className = 'crash'; lastTxt = 'x'; setStatus(st.myBet && !st.cashed ? 'UFO warped away! <b class="r">-' + fmtBet(st.myBet.amount) + '</b>' : 'UFO <b class="r">warped away!</b>'); renderChips(true); buzz(80);
    }
  });
  A.on('bet', d => { st.myBet = { amount: d.amount }; st.queued = false; st.balance = d.balance; ctlKey = ''; });
  A.on('balance', d => { st.balance = d.balance; });
  A.on('cashed', d => { st.cashed = d; st.balance = d.balance; ctlKey = ''; Sfx.cash(); buzz(40); logBet(d.amount, d.multiplier, d.win); pop('+' + fmt(d.win) + ' Birr', d.multiplier.toFixed(2) + 'x' + (d.auto ? ' · auto' : '')); for (let i = 0; i < 26; i++) emit({ k: 's', x: uf.x, y: uf.y + 30, vx: rnd(-170, 170), vy: rnd(-300, -60), life: rnd(.8, 1.4), age: 0, r: rnd(1.5, 3.2) }); });
  A.on('lost', d => { logBet(d.amount, d.multiplier, 0); pop('-' + fmtBet(d.amount) + ' Birr', '', true); });
  A.on('recent', d => { const f = $('feed'), e = document.createElement('div'); e.innerHTML = d.name + ' <b>' + d.mult.toFixed(2) + 'x</b>'; f.appendChild(e); setTimeout(() => e.remove(), 2700); while (f.children.length > 2) f.firstChild.remove(); });
  function pop(t, sm, lose) { const p = $('pop'); p.innerHTML = ''; const d = document.createElement('div'); if (lose) d.className = 'l'; d.innerHTML = t + (sm ? '<small>' + sm + '</small>' : ''); p.appendChild(d); }
  function logBet(amount, mult, win) { st.myBets.unshift({ t: Date.now(), amount, mult, win }); st.myBets.length = Math.min(st.myBets.length, 30); sset('skm.bets.' + UID, JSON.stringify(st.myBets)); }

  /* ---------------- modals / drawer / nav ---------------- */
  const scrim = $('scrim'), drawer = $('drawer'), root = $('modalRoot');
  function setNav(n) { document.querySelectorAll('#nav [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === n)); }
  function closeDrawer() { drawer.classList.remove('on'); if (!root.children.length) { scrim.classList.remove('on'); setNav('home'); } }
  function closeModal() { const m = root.firstChild; if (!m) return; m.classList.remove('on'); setTimeout(() => m.remove(), 250); scrim.classList.remove('on'); setNav('home'); }
  scrim.onclick = () => { closeDrawer(); closeModal(); };
  function modal(title, html, bind, nav) {
    closeModal(); const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<button class="x" aria-label="Close"><svg><use href="#ic-close"/></svg></button><h2>' + title + '</h2>' + html;
    root.appendChild(m); scrim.classList.add('on'); drawer.classList.remove('on'); setNav(nav || 'home'); requestAnimationFrame(() => m.classList.add('on'));
    m.querySelector('.x').onclick = () => { Sfx.click(); closeModal(); }; if (bind) bind(m); return m;
  }
  function openMenu() { refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); setNav('settings'); }
  $('btnMenu').onclick = () => { Sfx.click(); openMenu(); };
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); $('autoTag').textContent = st.auto ? st.auto.toFixed(2) + 'x' : 'Off'; }
  const bonusDot = () => { $('bonusDot').classList.remove('on'); $('navDot').classList.remove('on'); };
  function openDeposit() { if (HOST && HOST.openWallet) HOST.openWallet(); else toast('Open the wallet from the main app', true); }
  $('plusBtn').onclick = e => { e.stopPropagation(); Sfx.click(); openDeposit(); }; $('wallet').onclick = () => { Sfx.click(); openDeposit(); }; $('logo').onclick = () => { Sfx.click(); toast('Sky Masters — fly high, cash out in time!'); };
  $('balance2').parentNode.onclick = () => { Sfx.click(); openDeposit(); };
  function openHistory() { modal('Round History', '<div class="body"><div class="hchips">' + st.hist.slice().reverse().map(m => '<span class="chp ' + chipClass(m) + '">' + m.toFixed(2) + 'x</span>').join('') + '</div></div>', null, 'history'); }
  $('rounds').onclick = () => { Sfx.click(); openHistory(); }; $('liveHead').onclick = () => { Sfx.click(); openHistory(); };
  function openBets() { modal('My Bets', '<div class="body">' + (st.myBets.length ? st.myBets.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + fmtBet(b.amount) + ' Birr</small></span><span>' + b.mult.toFixed(2) + 'x</span><span class="' + (b.win ? 'win' : 'lose') + '">' + (b.win ? '+' + fmt(b.win) : '-' + fmtBet(b.amount)) + '</span></div>').join('') : '<p style="text-align:center">No bets yet.</p>') + '</div>', null, 'history'); }
  async function openLeader() {
    let L = []; try { L = A.getLeaderboard ? await A.getLeaderboard() : []; } catch (e) {}
    modal('Leaderboard', '<div class="body"><p style="text-align:center;color:#9fb0ee;margin:0 0 6px">Top cash-outs this round</p>' + (L.length ? L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + r.name + '</span><span>' + Number(r.mult).toFixed(2) + 'x</span><span class="win">' + fmt(r.win) + '</span></div>').join('') : '<p style="text-align:center">No cash-outs yet in this round.</p>') + '</div>', null, 'leaderboard');
  }
  function openRules() { modal('How to Play', '<div class="body"><p>1. Choose your bet (10 – 10,000 Birr) and tap <b>BET</b> before the round starts.</p><p>2. The UFO climbs along the golden path and the multiplier grows.</p><p>3. Tap <b>CASH OUT</b> before the UFO warps away — you win bet × multiplier.</p><p>4. If it warps away first, the bet is lost. Use <b>Auto Cash Out</b> to cash out automatically.</p><p>5. <b>Live Players</b> shows pilots who already cashed out this round; your row follows the live multiplier.</p></div>'); }
  function openBonus() { if (HOST && HOST.openBonus) HOST.openBonus(); else openDeposit(); }
  function openAuto() { modal('Auto Cash Out', '<div class="grid">' + C.autoOptions.map(x => '<button class="cc' + (st.auto === x ? ' sel' : '') + '" data-x="' + x + '">' + x.toFixed(2) + 'x</button>').join('') + '<button class="cc' + (!st.auto ? ' sel' : '') + '" data-x="0">Off</button></div>', m => { m.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Sfx.click(); st.auto = +b.dataset.x || null; A.setAutoCashout(st.auto); toast(st.auto ? 'Auto cash out at ' + st.auto.toFixed(2) + 'x' : 'Auto cash out off'); closeModal(); }); }, 'settings'); }
  function openBetModal() { if ((st.myBet && !st.cashed) || st.queued) { toast('Bet is locked', true); return; } modal('Bet Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.bet + '"><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); setTimeout(() => i.select(), 300); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setBet(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset(K + 'haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'auto') openAuto(); else if (a === 'history') openHistory(); else if (a === 'mybets') openBets(); else if (a === 'leaderboard') openLeader(); else if (a === 'bonus') openBonus(); else if (a === 'rules') openRules();
    else if (a === 'fullscreen') { closeDrawer(); fullscreen(); } else if (a === 'lobby') { closeDrawer(); if (HOST && HOST.exit) HOST.exit('lobby'); }
  });
  document.querySelectorAll('#nav [data-nav]').forEach(b => b.onclick = () => {
    Sfx.click(); const n = b.dataset.nav; closeDrawer();
    if (n === 'home') { closeModal(); setNav('home'); } else if (n === 'history') openHistory(); else if (n === 'leaderboard') openLeader(); else if (n === 'bonus') openBonus(); else if (n === 'settings') openMenu();
  });

  /* ---------------- boot ---------------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; update(dt, now); draw(now); hud(now); requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { const sa = tg.safeAreaInset || {}, ca = tg.contentSafeAreaInset || {}; stage.style.setProperty('--sab', ((sa.bottom || 0) + (ca.bottom || 0)) + 'px'); } catch (e) {} }
    addEventListener('resize', fit); fit();
    let s; try { s = await A.getState(); } catch (e) { toast(e.message === 'NO_HOST' ? 'Open Sky Masters from the app' : e.message === 'disabled' ? 'Sky Masters is temporarily closed' : 'Cannot connect - try again', true); setStatus('Offline'); requestAnimationFrame(loop); return; }
    st.crashM = s.crash || 1; st.nextAt = s.nextAt || 0; st.myBet = s.myBet; st.cashed = s.cashed; if (s.myBet && s.myBet.auto) st.auto = st.auto || s.myBet.auto;
    st.balance = s.balance; shownBal = s.balance; st.hist = s.history.slice(-30); st.phase = s.phase; st.roundId = s.roundId; st.startedAt = s.startedAt; st.endsAt = s.endsAt; st.k = s.k; if (s.players && s.players.length) { st.players = s.players; buildRows(); }
    setBal(st.balance); renderChips(false); setBet(st.bet); refreshDrawer(); bonusDot();
    if (st.phase === 'waiting') { uf.mode = 'enter'; uf.ex = 0; } else { uf.mode = 'fly'; uf.x = 215; uf.y = panelTop() - 250; uf.sc = 1; }
    document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
    requestAnimationFrame(loop);
  }
  boot();
  window.__LB = { st, uf, A };
})();
