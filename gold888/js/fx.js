/* =====================================================================
   Aztec Gold — particle effects on a full-screen canvas
   coins, confetti, sparkles, ambient dust, coin-fly to wallet
   ===================================================================== */
window.FX = (function () {
  const cv = document.getElementById('fx');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, running = false, last = 0;
  const parts = [];
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  const K = lowEnd ? .6 : 1;
  const MAX = lowEnd ? 260 : 520;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  /* pre-rendered coin sprite */
  const spr = document.createElement('canvas'); spr.width = spr.height = 72;
  (function () {
    const c = spr.getContext('2d'), r = 34;
    let g = c.createRadialGradient(28, 26, 4, 36, 36, r);
    g.addColorStop(0, '#fffbd0'); g.addColorStop(.35, '#ffd83c'); g.addColorStop(.8, '#e08a00'); g.addColorStop(1, '#a85600');
    c.fillStyle = g; c.beginPath(); c.arc(36, 36, r, 0, 7); c.fill();
    c.strokeStyle = '#a85a00'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#c77a00'; c.lineWidth = 3; c.beginPath(); c.arc(36, 36, 25, 0, 7); c.stroke();
    c.fillStyle = '#fff3a0'; c.strokeStyle = '#c77a00'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 5 * i - Math.PI / 2, rad = i % 2 ? 6.5 : 15; c.lineTo(36 + Math.cos(a) * rad, 36 + Math.sin(a) * rad); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(26, 20, 10, 4, -.6, 0, 7); c.fill();
  })();

  const confCols = ['#ff4a6a', '#ffd83c', '#4ad7ff', '#5dff7a', '#c07aff', '#ff9a2a', '#ffffff'];

  function add(p) { if (parts.length < MAX) { parts.push(p); start(); } }
  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  function coin(x, y, vx, vy, o) {
    o = o || {};
    add({ t: 'coin', x, y, vx, vy, g: o.g == null ? 1500 : o.g, s: o.s || (.34 + Math.random() * .3), spin: Math.random() * 6, sv: 8 + Math.random() * 10, life: o.life || 2.6, age: 0, bounce: o.bounce !== false, fade: true });
  }
  function conf(x, y, vx, vy) {
    add({ t: 'conf', x, y, vx, vy, g: 520, w: 6 + Math.random() * 7, h: 10 + Math.random() * 8, rot: Math.random() * 6, rv: (Math.random() - .5) * 12, sw: Math.random() * 6, sv: 3 + Math.random() * 5, col: confCols[(Math.random() * confCols.length) | 0], life: 3.6 + Math.random(), age: 0, drag: .985 });
  }
  function spark(x, y, vx, vy, o) {
    o = o || {};
    add({ t: 'spark', x, y, vx: vx || 0, vy: vy || 0, g: o.g || 0, s: o.s || (6 + Math.random() * 12), rot: Math.random() * 3, life: o.life || (.5 + Math.random() * .6), age: 0, col: o.col || '#fff6b0', drag: .96 });
  }

  const api = {
    coinBurst(x, y, n, power) {
      n = Math.round(n * K); power = power || 1;
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.1, v = (500 + Math.random() * 700) * power; coin(x, y, Math.cos(a) * v, Math.sin(a) * v); }
    },
    coinRain(n) {
      n = Math.round(n * K);
      for (let i = 0; i < n; i++) setTimeout(() => coin(Math.random() * W, -40, (Math.random() - .5) * 120, 100 + Math.random() * 200, { g: 900, bounce: false, life: 4 }), Math.random() * 1800);
    },
    fountain(x, y, ms, power) {
      const t0 = performance.now(); power = power || 1;
      (function tick() {
        const el = performance.now() - t0; if (el > ms) return;
        for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * .9, v = (800 + Math.random() * 500) * power; coin(x, y, Math.cos(a) * v, Math.sin(a) * v, { life: 2.4 }); }
        for (let i = 0; i < 2; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.4, v = (600 + Math.random() * 600) * power; conf(x, y, Math.cos(a) * v, Math.sin(a) * v); }
        setTimeout(tick, 55);
      })();
    },
    confetti(n) {
      n = Math.round(n * K);
      for (let i = 0; i < n; i++) { const side = i % 2; conf(side ? W + 10 : -10, H * (.15 + Math.random() * .3), (side ? -1 : 1) * (350 + Math.random() * 700), -300 - Math.random() * 600); }
      for (let i = 0; i < n * .6; i++) conf(Math.random() * W, -20, (Math.random() - .5) * 160, 40 + Math.random() * 160);
    },
    sparkBurst(x, y, n, col) {
      n = Math.round(n * K);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * 360; spark(x, y, Math.cos(a) * v, Math.sin(a) * v, { col, g: 240 }); }
    },
    sparkle(x, y, col) { spark(x, y, (Math.random() - .5) * 30, (Math.random() - .5) * 30, { col, life: .7 + Math.random() * .5, s: 8 + Math.random() * 14 }); },
    /* coins that fly in an arc from (x0,y0) to (x1,y1); cb fires per arrival */
    fly(x0, y0, x1, y1, n, cb) {
      n = Math.round(n * Math.max(K, .7));
      for (let i = 0; i < n; i++) {
        const d = i * 45 + Math.random() * 60;
        setTimeout(() => add({ t: 'fly', x: x0, y: y0, x0: x0 + (Math.random() - .5) * 60, y0: y0 + (Math.random() - .5) * 40, x1, y1, cx: (x0 + x1) / 2 + (Math.random() - .5) * 300, cy: Math.min(y0, y1) - 120 - Math.random() * 160, p: 0, dur: .75 + Math.random() * .3, s: .32 + Math.random() * .14, spin: 0, sv: 10, age: 0, life: 9, cb: cb && (i === n - 1 ? () => cb(true) : () => cb(false)) }), d);
      }
    },
    clear() { parts.length = 0; }
  };

  /* ambient floating dust, always on (very light) */
  const dust = [];
  const DN = lowEnd ? 16 : 34;
  for (let i = 0; i < DN; i++) dust.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, sp: .008 + Math.random() * .02, ph: Math.random() * 6.28, col: Math.random() > .5 ? '255,236,150' : '190,160,255' });
  start();

  function drawSpark(p, a) {
    const s = p.s * (.6 + .4 * Math.sin(p.age / p.life * Math.PI));
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.age * 2); ctx.globalAlpha = a; ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .12, -s * .12, s, 0); ctx.quadraticCurveTo(s * .12, s * .12, 0, s); ctx.quadraticCurveTo(-s * .12, s * .12, -s, 0); ctx.quadraticCurveTo(-s * .12, -s * .12, 0, -s); ctx.fill();
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, W, H);

    /* dust */
    const tt = now / 1000;
    for (const d of dust) {
      d.y -= d.sp * dt; if (d.y < -.02) { d.y = 1.02; d.x = Math.random(); }
      const x = (d.x + Math.sin(tt * .6 + d.ph) * .01) * W, y = d.y * H, a = .25 + .35 * Math.sin(tt * 1.6 + d.ph);
      ctx.fillStyle = `rgba(${d.col},${Math.max(0, a)})`; ctx.beginPath(); ctx.arc(x, y, d.r, 0, 7); ctx.fill();
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt;
      if (p.t === 'fly') {
        p.p += dt / p.dur; const t = Math.min(1, p.p), e = t * t * (3 - 2 * t), u = 1 - e;
        p.x = u * u * p.x0 + 2 * u * e * p.cx + e * e * p.x1; p.y = u * u * p.y0 + 2 * u * e * p.cy + e * e * p.y1; p.spin += p.sv * dt;
        const sx = Math.max(.2, Math.abs(Math.cos(p.spin)));
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.s * sx * (1 - e * .4), p.s * (1 - e * .4)); ctx.drawImage(spr, -36, -36); ctx.restore();
        if (t >= 1) { if (p.cb) p.cb(); parts.splice(i, 1); }
        continue;
      }
      if (p.age > p.life) { parts.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt;
      if (p.drag) { p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60); }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const fade = p.age > p.life - .5 ? Math.max(0, (p.life - p.age) / .5) : 1;
      if (p.t === 'coin') {
        p.spin += p.sv * dt;
        if (p.bounce && p.y > H - 30 && p.vy > 0) { p.y = H - 30; p.vy *= -.5; p.vx *= .8; if (Math.abs(p.vy) < 90) p.bounce = false; }
        const sx = Math.max(.18, Math.abs(Math.cos(p.spin)));
        ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.scale(p.s * sx, p.s);
        ctx.drawImage(spr, -36, -36); ctx.restore();
      } else if (p.t === 'conf') {
        p.rot += p.rv * dt; p.sw += p.sv * dt;
        ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.sw)); ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      } else if (p.t === 'spark') {
        drawSpark(p, fade * (1 - p.age / p.life * .3));
      }
    }
    requestAnimationFrame(loop);
  }
  return api;
})();
