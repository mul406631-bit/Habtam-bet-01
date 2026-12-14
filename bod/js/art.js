/* =====================================================================
   Book of Dunes — vector art drawn in code (icons, scenery, ornaments)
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
    <symbol id="ic-spin" viewBox="-30 -30 60 60"><path d="M20,-14 A24,24 0 1 0 22,8" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M26,-26 L26,-6 L6,-8Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></symbol>
    <symbol id="ic-stack" viewBox="-40 -40 80 80">
      ${[24, 12, 0, -12, -24].map((y, i) => `<rect x="-26" y="${y - 2}" width="52" height="13" rx="6.5" fill="${i % 2 ? '#fff' : '#e8e4ff'}" stroke="#3a1a8a" stroke-width="2"/><rect x="-18" y="${y + 2}" width="36" height="3" rx="1.5" fill="#8a6af0"/>`).join('')}</symbol>
    <symbol id="ic-star" viewBox="-40 -40 80 80"><polygon points="${sp(37, 16, 5)}" fill="url(#gGold)" stroke="#8a4400" stroke-width="3" stroke-linejoin="round"/></symbol>
    <symbol id="ic-crown" viewBox="-40 -40 80 80"><path d="M-34,22 L-38,-18 L-17,3 L0,-28 L17,3 L38,-18 L34,22 Z" fill="url(#gGold)" stroke="#8a4400" stroke-width="2.5" stroke-linejoin="round"/><rect x="-34" y="16" width="68" height="12" rx="4" fill="url(#gGoldD)" stroke="#6e3200" stroke-width="2"/></symbol>
    <symbol id="ic-user" viewBox="-40 -40 80 80"><circle cx="0" cy="-14" r="16" fill="url(#gGreen)" stroke="#0b6a1b" stroke-width="2"/><path d="M-30,34 C-30,10 -16,6 0,6 C16,6 30,10 30,34Z" fill="url(#gGreen)" stroke="#0b6a1b" stroke-width="2"/></symbol>
    <symbol id="ic-sparkle" viewBox="-20 -20 40 40"><path d="M0,-20 C2,-6 6,-2 20,0 C6,2 2,6 0,20 C-2,6 -6,2 -20,0 C-6,-2 -2,-6 0,-20Z" fill="#fff"/></symbol>
  </defs></svg>`;

  const wing = `<svg viewBox="0 0 120 60" class="wingSvg"><g fill="url(#gGold)" stroke="#8a4400" stroke-width="2" stroke-linejoin="round">
    <path d="M118,34 C90,14 50,10 4,24 C30,26 56,30 118,34Z"/><path d="M112,40 C86,26 52,24 14,36 C40,36 66,38 112,40Z"/><path d="M104,46 C80,38 54,38 26,48 C50,46 74,46 104,46Z"/></g></svg>`;

  /* hieroglyph-ish side panel for the reel frame */
  function sidePanel() {
    let g = '';
    for (let i = 0; i < 9; i++) {
      const y = 22 + i * 38, k = i % 3;
      g += `<g transform="translate(26 ${y})" fill="none" stroke="#ffd34a" stroke-width="2.6" stroke-linecap="round">`
        + (k === 0 ? '<ellipse rx="9" ry="6"/><circle r="2.6" fill="#ffd34a"/><path d="M-9,8 q9,8 18,0"/>'
          : k === 1 ? '<path d="M0,-12 v26 M-8,-4 h16"/><circle cy="-14" r="5"/>'
            : '<path d="M-9,10 L0,-10 L9,10 Z"/><path d="M-5,4 h10"/>') + '</g>';
    }
    return `<svg viewBox="0 0 52 360" preserveAspectRatio="none" class="sideSvg"><defs><linearGradient id="spBg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a1c58"/><stop offset=".5" stop-color="#14307f"/><stop offset="1" stop-color="#0a1c58"/></linearGradient></defs>
      <rect width="52" height="360" fill="url(#spBg)"/><rect x="2" y="2" width="48" height="356" fill="none" stroke="#c88a1a" stroke-width="2"/>${g}</svg>`;
  }

  /* ----------------------------- scenery ----------------------------- */
  function palm(x, y, s, flip) {
    let f = '';
    for (let i = 0; i < 9; i++) {
      const a = -160 + i * 40 + (rnd() - .5) * 12, len = (70 + rnd() * 30) * s;
      f += `<path d="M0,0 Q${len * .5},${-len * .5} ${len},${len * .25} Q${len * .5},${-len * .15} 0,0Z" transform="rotate(${a})" fill="url(#palmG)" opacity=".95"/>`;
    }
    return `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)"><path d="M0,${150 * s} C${10 * s},${70 * s} ${-6 * s},${30 * s} 0,0" fill="none" stroke="#3a2410" stroke-width="${9 * s}" stroke-linecap="round"/>${f}</g>`;
  }
  function pyramid(ax, ay, bl, br, by, id) {
    return `<g><polygon points="${ax},${ay} ${bl},${by} ${(ax + 22)},${by} " fill="url(#pyL)"/><polygon points="${ax},${ay} ${ax + 22},${by} ${br},${by}" fill="url(#pyD)"/>
      <polygon points="${ax},${ay} ${bl},${by} ${br},${by}" fill="url(#pyHaze)"/></g>`;
  }
  function scene() {
    let stars = '';
    for (let i = 0; i < 110; i++) { const x = rnd() * 1672, y = rnd() * 330, r = .6 + rnd() * 1.6; stars += `<circle class="star" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" style="animation-delay:${(rnd() * 4).toFixed(2)}s"/>`; }
    return `<svg class="sceneSvg" viewBox="0 0 1672 941" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
      <linearGradient id="pyL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#e08e24"/></linearGradient>
      <linearGradient id="pyD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8661a"/><stop offset="1" stop-color="#7a3a0c"/></linearGradient>
      <linearGradient id="pyHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf80" stop-opacity="0"/><stop offset="1" stop-color="#ffb050" stop-opacity=".55"/></linearGradient>
      <radialGradient id="moonG" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#f1dfa0"/></radialGradient>
      <radialGradient id="moonGlow" r=".5"><stop offset="0" stop-color="#ffeaa0" stop-opacity=".7"/><stop offset="1" stop-color="#ffeaa0" stop-opacity="0"/></radialGradient>
      <linearGradient id="palmG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1f5a22"/><stop offset="1" stop-color="#4aa83a"/></linearGradient>
      <linearGradient id="duneG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcb62"/><stop offset="1" stop-color="#c8781a"/></linearGradient>
      <radialGradient id="horizon" cx=".5" cy="1" r=".7"><stop offset="0" stop-color="#ffb347" stop-opacity=".95"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
    </defs>
    ${stars}
    <circle cx="590" cy="120" r="130" fill="url(#moonGlow)"/><circle cx="590" cy="120" r="50" fill="url(#moonG)"/><circle cx="574" cy="108" r="9" fill="#e6d28a" opacity=".5"/><circle cx="606" cy="134" r="6" fill="#e6d28a" opacity=".5"/>
    <ellipse cx="836" cy="470" rx="900" ry="200" fill="url(#horizon)"/>
    ${pyramid(1030, 58, 790, 1270, 470)}${pyramid(608, 150, 470, 752, 470)}${pyramid(1292, 168, 1190, 1400, 470)}
    <path d="M-20,470 C200,410 420,430 640,462 C900,430 1100,420 1300,452 C1450,430 1600,436 1700,452 L1700,560 L-20,560Z" fill="url(#duneG)"/>
    <path d="M-20,520 C300,470 560,500 900,520 C1200,490 1500,500 1700,520 L1700,700 L-20,700Z" fill="#e8a43a" opacity=".85"/>
    <g opacity=".9">${palm(1250, 300, 1)}${palm(1378, 340, .85, true)}${palm(1560, 330, .7)}</g>
    <g><rect x="-6" y="0" width="108" height="440" fill="#c98a32"/><rect x="-6" y="0" width="108" height="440" fill="url(#pyD)" opacity=".25"/>
      ${Array.from({ length: 9 }, (_, i) => `<rect x="${12 + (i % 3) * 28}" y="${30 + i * 44}" width="14" height="22" rx="3" fill="#7a4a10" opacity=".55"/>`).join('')}</g>
    <g>${palm(112, 30, 1)}</g></svg>`;
  }

  /* gold coin floor drawn procedurally */
  function drawFloor(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c2761a'); g.addColorStop(.4, '#e8a62e'); g.addColorStop(1, '#ffd05a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const R = (a, b) => a + rnd() * (b - a);
    for (let i = 0; i < Math.round(w * h / 420); i++) {
      const x = R(-10, w + 10), y = R(0, h), rr = R(9, 20), t = y / h;
      c.save(); c.translate(x, y);
      const cg = c.createRadialGradient(-rr * .3, -rr * .2, 1, 0, 0, rr);
      cg.addColorStop(0, '#fff6b0'); cg.addColorStop(.5, '#ffc92e'); cg.addColorStop(1, '#a85600');
      c.globalAlpha = .55 + t * .45; c.fillStyle = '#7a3c00'; c.beginPath(); c.ellipse(0, rr * .22, rr, rr * .6, 0, 0, 7); c.fill();
      c.fillStyle = cg; c.beginPath(); c.ellipse(0, 0, rr, rr * .6, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,60,0,.6)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, rr * .66, rr * .38, 0, 0, 7); c.stroke();
      c.restore();
    }
    const v = c.createLinearGradient(0, 0, 0, h * .35); v.addColorStop(0, 'rgba(60,20,0,.6)'); v.addColorStop(1, 'rgba(60,20,0,0)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  }

  const icon = (n, cls) => `<svg class="${cls || ''}"><use href="#ic-${n}" width="100%" height="100%"/></svg>`;
  return { sprite, wing, sidePanel, scene, drawFloor, icon };
})();
