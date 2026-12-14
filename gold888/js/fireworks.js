/* Ambient fireworks over the Ethiopian New Year sky (canvas #fw). Purely decorative. */
(function () {
  const cv = document.getElementById('fw'); if (!cv) return;
  const c = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, parts = [], rockets = [], last = 0, next = 0;
  const COLS = ['#ffd21a', '#ff4a3a', '#3aff6a', '#ffffff', '#ff9a1a', '#5ac8ff'];
  function size() { dpr = Math.min(window.devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function launch(x) { rockets.push({ x: x ?? (W * (.12 + Math.random() * .76)), y: H * .62, vy: -(H * (.55 + Math.random() * .25)), ty: H * (.1 + Math.random() * .22), col: COLS[Math.random() * COLS.length | 0] }); }
  function burst(x, y, col) {
    const n = 46 + (Math.random() * 24 | 0), sp = 90 + Math.random() * 120;
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .1, v = sp * (.55 + Math.random() * .45); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: .55 + Math.random() * .4, col: Math.random() < .25 ? '#fff' : col }); }
  }
  window.Fireworks = { launch, burst: (x, y) => burst(x ?? W / 2, y ?? H * .25, COLS[Math.random() * COLS.length | 0]) };
  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    c.clearRect(0, 0, W, H);
    if (t > next && !document.hidden) { launch(); next = t + 900 + Math.random() * 1800; }
    c.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.y += r.vy * dt; r.vy *= .985;
      c.fillStyle = r.col; c.beginPath(); c.arc(r.x, r.y, 2.4, 0, 7); c.fill();
      c.globalAlpha = .35; c.fillRect(r.x - 1, r.y, 2, 22); c.globalAlpha = 1;
      if (r.y <= r.ty || r.vy > -40) { burst(r.x, r.y, r.col); return false; } return true;
    });
    parts = parts.filter(p => {
      p.vy += 90 * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.dec * dt;
      if (p.life <= 0) return false;
      c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, 2.2 * p.life + .6, 0, 7); c.fill(); return true;
    });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize', size); size(); requestAnimationFrame(tick);
})();
