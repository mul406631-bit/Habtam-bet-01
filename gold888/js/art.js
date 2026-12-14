/* =====================================================================
   Gold 888 — vector art drawn in code (icons, scenery, ornaments)
   Character and symbol artwork lives in assets/img (cut from the reference)
   ===================================================================== */
window.Art = (function () {
  const sp = (R, r, n) => { let p = []; for (let i = 0; i < n * 2; i++) { const a = Math.PI / n * i - Math.PI / 2, d = i % 2 ? r : R; p.push((Math.cos(a) * d).toFixed(1) + ',' + (Math.sin(a) * d).toFixed(1)); } return p.join(' '); };
  const rnd = (() => { let s = 7; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();

  const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff9b8"/><stop offset=".3" stop-color="#ffd83c"/><stop offset=".7" stop-color="#f39c00"/><stop offset="1" stop-color="#b85a00"/></linearGradient>
    <linearGradient id="gGoldD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf4a"/><stop offset=".5" stop-color="#c77200"/><stop offset="1" stop-color="#6e3200"/></linearGradient>
    <linearGradient id="gGoldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b85a00"/><stop offset=".3" stop-color="#ffe56a"/><stop offset=".5" stop-color="#fff9c0"/><stop offset=".75" stop-color="#f6a80c"/><stop offset="1" stop-color="#a64c00"/></linearGradient>
    <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6ff8a"/><stop offset=".5" stop-color="#2fc23a"/><stop offset="1" stop-color="#0b7a22"/></linearGradient>
    <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd0ff"/><stop offset=".5" stop-color="#2f84f0"/><stop offset="1" stop-color="#143fa0"/></linearGradient>
    <symbol id="ic-trophy" viewBox="-40 -40 80 80">
      <path d="M-22,-30 L22,-30 L22,-6 C22,8 12,16 0,16 C-12,16 -22,8 -22,-6Z" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M-22,-24 C-40,-26 -38,-4 -20,-2 M22,-24 C40,-26 38,-4 20,-2" fill="none" stroke="url(#gGold)" stroke-width="5" stroke-linecap="round"/>
      <rect x="-5" y="14" width="10" height="12" fill="url(#gGold)"/><rect x="-18" y="26" width="36" height="9" rx="3" fill="url(#gGoldD)" stroke="#6e3200" stroke-width="2"/>
      <path d="M-14,-24 C-16,-12 -12,0 -6,6" stroke="#fff" stroke-width="4" fill="none" opacity=".6" stroke-linecap="round"/></symbol>
    <symbol id="ic-gift" viewBox="-40 -40 80 80">
      <rect x="-28" y="-6" width="56" height="38" rx="3" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5"/><rect x="-32" y="-16" width="64" height="15" rx="3" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5"/>
      <rect x="-7" y="-16" width="14" height="48" fill="#e2540a"/><path d="M0,-16 C-6,-34 -28,-34 -22,-22 C-20,-16 -6,-16 0,-16Z" fill="#ff7a18" stroke="#a63a00" stroke-width="2"/><path d="M0,-16 C6,-34 28,-34 22,-22 C20,-16 6,-16 0,-16Z" fill="#ff7a18" stroke="#a63a00" stroke-width="2"/>
      <circle cx="0" cy="-17" r="5" fill="#ff7a18" stroke="#a63a00" stroke-width="2"/></symbol>
    <symbol id="ic-speaker" viewBox="-40 -40 80 80">
      <path d="M-30,-12 L-14,-12 L6,-30 L6,30 L-14,12 L-30,12Z" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M16,-14 C26,-6 26,6 16,14" fill="none" stroke="#ffe56a" stroke-width="5" stroke-linecap="round"/><path d="M24,-26 C42,-12 42,12 24,26" fill="none" stroke="#ffe56a" stroke-width="5" stroke-linecap="round"/></symbol>
    <symbol id="ic-mute" viewBox="-40 -40 80 80">
      <path d="M-30,-12 L-14,-12 L6,-30 L6,30 L-14,12 L-30,12Z" fill="url(#gGoldD)" stroke="#6e3200" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M16,-14 L36,14 M36,-14 L16,14" stroke="#ff5a6a" stroke-width="6" stroke-linecap="round"/></symbol>
    <symbol id="ic-coin" viewBox="-40 -40 80 80"><circle r="35" fill="url(#gGold)" stroke="#8a4400" stroke-width="3"/><circle r="26" fill="none" stroke="#c77a00" stroke-width="3"/>
      <text y="14" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="900" font-size="40" fill="#b86500" stroke="#fff3a0" stroke-width="1.2">$</text></symbol>
    <symbol id="ic-play" viewBox="-20 -20 40 40"><path d="M-9,-16 L16,0 L-9,16Z" fill="#fff" stroke="#3a1a8a" stroke-width="3" stroke-linejoin="round"/></symbol>
    <symbol id="ic-auto" viewBox="-30 -30 60 60"><path d="M-20,-2 A21,21 0 0 1 14,-16" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M20,2 A21,21 0 0 1 -14,16" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M8,-26 L22,-12 L4,-8Z" fill="#fff"/><path d="M-8,26 L-22,12 L-4,8Z" fill="#fff"/></symbol>
    <symbol id="ic-gear" viewBox="-40 -40 80 80"><path fill="#fff" stroke="#9ad0ff" stroke-width="2" d="M-8,-36 L8,-36 L10,-26 Q16,-24 21,-20 L30,-26 L38,-12 L30,-6 Q31,0 30,6 L38,12 L30,26 L21,20 Q16,24 10,26 L8,36 L-8,36 L-10,26 Q-16,24 -21,20 L-30,26 L-38,12 L-30,6 Q-31,0 -30,-6 L-38,-12 L-30,-26 L-21,-20 Q-16,-24 -10,-26Z"/><circle r="13" fill="#1a56d6"/></symbol>
    <symbol id="ic-spin" viewBox="-30 -30 60 60"><path d="M20,-14 A24,24 0 1 0 22,8" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M26,-26 L26,-6 L6,-8Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></symbol>
    <symbol id="ic-stack" viewBox="-40 -40 80 80">
      ${[24, 12, 0, -12, -24].map((y, i) => `<rect x="-26" y="${y - 2}" width="52" height="13" rx="6.5" fill="${i % 2 ? '#fff' : '#e8e4ff'}" stroke="#3a1a8a" stroke-width="2"/><rect x="-18" y="${y + 2}" width="36" height="3" rx="1.5" fill="#8a6af0"/>`).join('')}</symbol>
    <symbol id="ic-star" viewBox="-40 -40 80 80"><polygon points="${sp(37, 16, 5)}" fill="url(#gGold)" stroke="#8a4400" stroke-width="3" stroke-linejoin="round"/></symbol>
    <symbol id="ic-crown" viewBox="-40 -40 80 80"><path d="M-34,22 L-38,-18 L-17,3 L0,-28 L17,3 L38,-18 L34,22 Z" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5" stroke-linejoin="round"/><rect x="-34" y="16" width="68" height="12" rx="4" fill="url(#gGoldD)" stroke="#6e3200" stroke-width="2"/></symbol>
    <symbol id="ic-user" viewBox="-40 -40 80 80"><circle cx="0" cy="-14" r="16" fill="url(#gGreen)" stroke="#0b6a1b" stroke-width="2"/><path d="M-30,34 C-30,10 -16,6 0,6 C16,6 30,10 30,34Z" fill="url(#gGreen)" stroke="#0b6a1b" stroke-width="2"/></symbol>
    <symbol id="ic-sparkle" viewBox="-20 -20 40 40"><path d="M0,-20 C2,-6 6,-2 20,0 C6,2 2,6 0,20 C-2,6 -6,2 -20,0 C-6,-2 -2,-6 0,-20Z" fill="#fff"/></symbol>
  </defs></svg>`;

  /* ----------------------------- scenery ----------------------------- */
  function lights(x, y, cols, rows, sz, gap) {
    let o = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o += `<rect class="lt" style="animation-delay:${(((r * 7 + c * 3) % 9) * .35).toFixed(2)}s" x="${x + c * (sz + gap)}" y="${y + r * (sz + gap)}" width="${sz}" height="${sz}" rx="4" fill="#fff"/>`;
    return `<g filter="url(#glow)">${o}</g>`;
  }
  function scene() {
    let crowd = '';
    const pal = ['#ff4a8a', '#ffb02a', '#7a3af0', '#2a8aff', '#ff6a3a', '#e8e8ff', '#ff2a5a'];
    for (let b = 0; b < 7; b++) {
      const y0 = 120 + b * 52, curve = 70 - b * 6;
      crowd += `<path d="M-20,${y0 + curve} Q836,${y0 - curve * .6} 1692,${y0 + curve}" fill="none" stroke="#1a1060" stroke-width="40" opacity=".55"/>`;
      for (let i = 0; i < 90; i++) {
        const t = i / 89, x = -20 + t * 1712, y = (1 - t) * (1 - t) * (y0 + curve) + 2 * t * (1 - t) * (y0 - curve * .6) + t * t * (y0 + curve);
        crowd += `<circle cx="${x.toFixed(0)}" cy="${(y + (rnd() - .5) * 26).toFixed(0)}" r="${(3 + rnd() * 3).toFixed(1)}" fill="${pal[(rnd() * pal.length) | 0]}" opacity="${(.45 + rnd() * .5).toFixed(2)}"/>`;
      }
    }
    return `<svg class="sceneSvg" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <radialGradient id="spot" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9ab8ff" stop-opacity=".55"/><stop offset="1" stop-color="#4a3aff" stop-opacity="0"/></radialGradient>
      <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe0ff" stop-opacity=".5"/><stop offset="1" stop-color="#cfe0ff" stop-opacity="0"/></linearGradient></defs>
      <ellipse cx="836" cy="260" rx="700" ry="300" fill="url(#spot)"/>
      ${crowd}
      <g class="beams"><path d="M80,40 L-60,500 L220,500Z" fill="url(#beam)"/><path d="M300,30 L190,480 L420,480Z" fill="url(#beam)"/><path d="M1590,40 L1450,500 L1730,500Z" fill="url(#beam)"/><path d="M1380,30 L1260,480 L1500,480Z" fill="url(#beam)"/></g>
      ${lights(30, 70, 4, 3, 22, 10)}${lights(230, 24, 3, 3, 22, 10)}${lights(1380, 24, 3, 3, 22, 10)}${lights(1560, 70, 3, 3, 22, 10)}${lights(120, 190, 2, 2, 22, 10)}${lights(1500, 200, 2, 2, 22, 10)}
    </svg>`;
  }

  /* heaps of gold coins, procedural */
  function drawFloor(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = (a, b) => a + rnd() * (b - a);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#a86a10'); g.addColorStop(1, '#6a3a04'); c.fillStyle = g; c.fillRect(0, h * .3, w, h);
    const contour = x => h * (.22 + .13 * Math.sin(x / w * 7 + .5) + .1 * Math.sin(x / w * 17 + 1) + .26 * Math.pow(Math.abs(Math.cos(x / w * 3.14159)), 3));
    const n = Math.round(w * h / 520), coins = [];
    for (let i = 0; i < n; i++) { const x = R(-20, w + 20), y = R(h * .04, h + 10); if (y > contour(x) - 6) coins.push([x, y]); }
    coins.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of coins) {
      const t = y / h, rw = (22 + t * 34) * R(.8, 1.15), rh = rw * R(.42, .6), th = rw * .16, br = .75 + t * .35 + R(-.12, .12), a = R(-.5, .5);
      const L = (r, gg, b) => `rgb(${Math.min(255, r * br) | 0},${Math.min(255, gg * br) | 0},${Math.min(255, b * br) | 0})`;
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = L(150, 80, 0); c.beginPath(); c.ellipse(0, th, rw, rh, 0, 0, 7); c.fill();
      const cg = c.createLinearGradient(0, -rh, 0, rh); cg.addColorStop(0, L(255, 240, 130)); cg.addColorStop(.55, L(250, 190, 40)); cg.addColorStop(1, L(210, 130, 10));
      c.fillStyle = cg; c.strokeStyle = L(140, 80, 0); c.lineWidth = 1.4; c.beginPath(); c.ellipse(0, 0, rw, rh, 0, 0, 7); c.fill(); c.stroke();
      c.strokeStyle = L(255, 235, 140); c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, rw * .72, rh * .7, 0, 0, 7); c.stroke();
      c.fillStyle = L(200, 120, 0); c.beginPath(); c.ellipse(0, 0, rw * .16, rh * .3, 0, 0, 7); c.fill();
      c.restore();
    }
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(20,10,80,.35)'); v.addColorStop(.35, 'rgba(20,10,80,0)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  }

  const icon = (n, cls) => `<svg class="${cls || ''}"><use href="#ic-${n}" width="100%" height="100%"/></svg>`;
  return { sprite, scene, drawFloor, icon };
})();
