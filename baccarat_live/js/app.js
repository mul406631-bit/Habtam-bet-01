/* Baccarat Live Game — frontend only. Every result comes from window.BaccaratAdapter. */
(function () {
  'use strict';
  const C = window.BACCARAT_CONFIG, A = window.BaccaratAdapter, Sfx = window.Sfx;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
  const DW = 836, DH = 470; let S = 1, DPR = 1, rotated = false;
  const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tg = (function () { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } })();
  const sget = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const sset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const K = 'baccarat.';
  const st = { balance: 0, amount: Math.max(C.minBet, parseFloat(sget(K + 'amount', C.defaultBet)) || C.defaultBet), haptic: sget(K + 'haptic', '1') !== '0', bets: { player: 0, banker: 0, tie: 0 }, last: null, hist: [] };
  const G = { phase: 'bet', t: 12, cards: [], res: null, hl: null, endAt: 0, resEnd: 0, shake: 0, flash: 0, lean: 0, tickN: 99 };
  let shownBal = st.balance, lastT = performance.now(), particles = [], flights = [], bokeh = [], bg = null;
  const sum = () => st.bets.player + st.bets.banker + st.bets.tie;
  const SIDE = { P: 'player', B: 'banker', T: 'tie' };

  /* ---------- sprites ---------- */
  const IMG = {};['dealer', 'shoeL', 'shoeR', 'c10', 'c25', 'c50', 'c100', 'c500', 'coin'].forEach(n => { const i = new Image(); let tries = 0; i.onerror = () => { if (tries++ < 6) setTimeout(() => { i.src = 'assets/img/' + n + '.png?r=' + tries; }, 600 * tries); }; i.src = 'assets/img/' + n + '.png'; IMG[n] = i; });
  const cache = {};
  function pre(name, w) {
    const im = IMG[name]; if (!im.complete || !im.naturalWidth) return null; const px = Math.max(8, Math.ceil(w * S * DPR / 8) * 8), key = name + '|' + px; if (cache[key]) return cache[key];
    let src = im, cw = im.naturalWidth, ch = im.naturalHeight;
    while (cw / 2 >= px) { const nw = Math.round(cw / 2), nh = Math.round(ch / 2), c = document.createElement('canvas'); c.width = nw; c.height = nh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh; }
    return (cache[key] = src);
  }
  const asp = n => IMG[n].naturalHeight / IMG[n].naturalWidth;

  /* ---------- layout (design px, 836 x 470) ---------- */
  const POLY = { P: [[160, 298], [345, 316], [333, 378], [75, 352]], T: [[358, 320], [485, 320], [493, 380], [350, 380]], B: [[495, 316], [720, 299], [762, 358], [515, 378]] };
  const ZC = { P: { fill: '30,100,255', line: '#38b0ff', glow: '#38b0ff' }, T: { fill: '20,170,70', line: '#34ff74', glow: '#34ff74' }, B: { fill: '230,40,40', line: '#ff5a46', glow: '#ff5a46' } };
  const ANCH = { P: [306, 350], T: [421, 308], B: [702, 342] };
  const CHIPX = [270, 333, 396, 458, 520], CHIPV = C.chips;
  const HAND = { P: { x: 246, y: 290, from: [118, 252] }, B: { x: 548, y: 290, from: [738, 272] } };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  function polyPath(g, pts, r) { const n = pts.length; g.beginPath(); for (let i = 0; i < n; i++) { const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], d1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), a = [p1[0] + (p0[0] - p1[0]) * r / d1, p1[1] + (p0[1] - p1[1]) * r / d1], b = [p1[0] + (p2[0] - p1[0]) * r / d2, p1[1] + (p2[1] - p1[1]) * r / d2]; i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]); g.quadraticCurveTo(p1[0], p1[1], b[0], b[1]); } g.closePath(); }

  function fit() {
    const vw = innerWidth, vh = innerHeight; rotated = vh > vw * 1.05; const aw = rotated ? vh : vw, ah = rotated ? vw : vh;
    S = Math.min(ah / DH, aw / DW);
    if (rotated) stage.style.transform = 'translate(' + (vw - (vw - DH * S) / 2) + 'px,' + ((vh - DW * S) / 2) + 'px) rotate(90deg) scale(' + S + ')'; else stage.style.transform = 'translate(' + ((vw - DW * S) / 2) + 'px,' + ((vh - DH * S) / 2) + 'px) scale(' + S + ')';
    DPR = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(DW * S * DPR); cv.height = Math.round(DH * S * DPR);
    buildBg();
  }
  function buildBg() {
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const g = bg.getContext('2d'); g.scale(S * DPR, S * DPR);
    const w = DW, h = DH, sky = g.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, '#0e0420'); sky.addColorStop(.5, '#2a0e3a'); sky.addColorStop(1, '#5a2a1c'); g.fillStyle = sky; g.fillRect(0, 0, w, 270);
    // golden wall panels
    for (let x = 0; x < w; x += 104) { const gr = g.createLinearGradient(x, 0, x + 104, 0); gr.addColorStop(0, 'rgba(255,190,80,.0)'); gr.addColorStop(.5, 'rgba(255,190,80,.16)'); gr.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = gr; g.fillRect(x, 30, 104, 230); g.fillStyle = 'rgba(255,200,100,.35)'; g.fillRect(x, 30, 2, 230); }
    // back sign
    g.save(); rr(g, 521, 76, 128, 74, 8); g.fillStyle = '#0a0612'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#c8962a'; g.stroke(); g.fillStyle = '#ffd23a'; g.font = '800 19px Georgia, serif'; g.textAlign = 'center'; g.fillText('BACCARAT', 585, 135);
    g.beginPath(); g.moveTo(560, 112); g.lineTo(566, 92); g.lineTo(575, 106); g.lineTo(585, 88); g.lineTo(595, 106); g.lineTo(604, 92); g.lineTo(610, 112); g.closePath(); const cg = g.createLinearGradient(0, 88, 0, 112); cg.addColorStop(0, '#fff3a0'); cg.addColorStop(1, '#d08a10'); g.fillStyle = cg; g.fill(); g.restore();
    // far tables / chairs silhouettes
    for (const [x, y, r] of [[245, 175, 20], [300, 182, 17], [545, 180, 19], [690, 178, 17]]) { g.fillStyle = 'rgba(150,20,30,.55)'; g.beginPath(); g.ellipse(x, y, r, r * 1.2, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,200,100,.2)'; g.fillRect(x - r, y + r, r * 2, 3); }
    // marble floor
    const fl = g.createLinearGradient(0, 200, 0, 330); fl.addColorStop(0, '#2a1208'); fl.addColorStop(1, '#8a5a1a'); g.fillStyle = fl; g.fillRect(0, 205, w, 130);
    for (let i = 0; i < 18; i++) { const x = (i * 53 + 17) % w; const gg = g.createLinearGradient(x, 205, x + 20, 330); gg.addColorStop(0, 'rgba(255,220,140,0)'); gg.addColorStop(1, 'rgba(255,220,140,.22)'); g.fillStyle = gg; g.fillRect(x, 205, 14, 125); }
    // table
    g.beginPath(); g.moveTo(-20, 318); g.quadraticCurveTo(418, 186, 856, 318); g.lineTo(856, 480); g.lineTo(-20, 480); g.closePath(); const gold = g.createLinearGradient(0, 240, 0, 340); gold.addColorStop(0, '#fff0a8'); gold.addColorStop(.35, '#d89a20'); gold.addColorStop(1, '#6a3c06'); g.fillStyle = gold; g.fill();
    g.beginPath(); g.moveTo(-20, 332); g.quadraticCurveTo(418, 204, 856, 332); g.lineTo(856, 480); g.lineTo(-20, 480); g.closePath(); const fe = g.createLinearGradient(0, 0, w, 0); [[0, '#06206a'], [.34, '#1648b6'], [.47, '#12805a'], [.53, '#12805a'], [.66, '#b01c1c'], [1, '#5a0808']].forEach(([o, c]) => fe.addColorStop(o, c)); g.fillStyle = fe; g.fill();
    g.save(); g.clip(); const dk = g.createLinearGradient(0, 260, 0, 470); dk.addColorStop(0, 'rgba(255,255,255,.12)'); dk.addColorStop(.5, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = dk; g.fillRect(0, 250, w, 230); const sp = g.createRadialGradient(418, 330, 0, 418, 330, 360); sp.addColorStop(0, 'rgba(255,255,255,.16)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sp; g.fillRect(0, 250, w, 230); g.restore();
    g.strokeStyle = 'rgba(255,245,190,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-20, 318); g.quadraticCurveTo(418, 186, 856, 318); g.stroke(); g.strokeStyle = 'rgba(80,40,0,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-20, 332); g.quadraticCurveTo(418, 204, 856, 332); g.stroke();
    bokeh = Array.from({ length: 40 }, () => ({ x: rnd(0, w), y: rnd(20, 250), r: rnd(5, 17), vx: rnd(-4, 4), vy: rnd(-3, 3), ph: rnd(0, 6.3), c: pick(['255,190,70', '255,150,60', '170,110,255', '255,90,170', '90,170,255']) }));
  }
  const pick = a => a[Math.random() * a.length | 0];

  /* ---------- cards ---------- */
  const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SU = ['♠', '♥', '♦', '♣'], RED = [0, 1, 1, 0], CW = 30, CH = 42;
  function drawCard(x, y, card, fl, rot, back) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(.03, Math.abs(Math.cos(fl * Math.PI))), 1); const face = fl >= .5;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; rr(ctx, -CW / 2, -CH / 2, CW, CH, 3.5);
    if (face) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#c8c8d0'; ctx.lineWidth = .8; ctx.stroke(); const col = RED[card.s] ? '#d01818' : '#14141c'; ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 ' + (card.r === 10 ? 11 : 13) + 'px Mont, sans-serif'; ctx.fillText(RK[card.r], -CW / 2 + 7, -CH / 2 + 9); ctx.font = '12px serif'; ctx.fillText(SU[card.s], -CW / 2 + 7, -CH / 2 + 20); ctx.font = '24px serif'; ctx.fillText(SU[card.s], 2, 5); }
    else { const gr = ctx.createLinearGradient(-CW / 2, -CH / 2, CW / 2, CH / 2); if (back === 'B') { gr.addColorStop(0, '#e04a5a'); gr.addColorStop(1, '#8a1020'); } else { gr.addColorStop(0, '#5a7aff'); gr.addColorStop(1, '#1a2a9a'); } ctx.fillStyle = gr; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; rr(ctx, -CW / 2 + 2.5, -CH / 2 + 2.5, CW - 5, CH - 5, 2); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = .7; ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(-CW / 2 + 3, i * 5); ctx.lineTo(CW / 2 - 3, i * 5 + 8); ctx.moveTo(i * 4, -CH / 2 + 3); ctx.lineTo(i * 4 + 6, CH / 2 - 3); } ctx.stroke(); }
    ctx.restore();
  }
  const cval = c => c.r >= 10 ? 0 : c.r;

  /* ---------- round flow ---------- */
  function addBet(side) {
    Sfx.unlock(); if (G.phase !== 'bet') { toast('Betting is closed', true); return; }
    const amt = st.amount; if (sum() + amt > st.balance) { Sfx.error(); toast('Not enough balance — tap + to top up', true); return; }
    const k = SIDE[side]; if (sum() + amt > C.maxBet) { toast('Max bet reached (' + fmt(C.maxBet) + ')', true); return; }
    st.bets[k] += amt; Sfx.chip(); buzz(10); const ci = Math.max(0, CHIPV.findIndex(v => v === amt)), sx = ci >= 0 && CHIPV[ci] === amt ? CHIPX[ci] : 400; flights.push({ x0: sx, y0: 421, x1: ANCH[side][0] + rnd(-8, 8), y1: ANCH[side][1] + rnd(-4, 4), t0: performance.now(), n: nearestChip(amt) }); updateUi();
  }
  const nearestChip = v => { let b = CHIPV[0]; for (const c of CHIPV) if (c <= v) b = c; return b; };
  function clearBets() { if (G.phase !== 'bet') return; if (!sum()) return; st.bets = { player: 0, banker: 0, tie: 0 }; Sfx.click(); updateUi(); }
  function rebet() { if (G.phase !== 'bet') return; if (!st.last) { toast('No previous bet', true); return; } const t = st.last.player + st.last.banker + st.last.tie; if (t > st.balance) { toast('Not enough balance', true); return; } st.bets = Object.assign({}, st.last); Sfx.chip(); updateUi(); }
  function dealErr(e) { const m = (e && e.message) || ''; if (m === 'insufficient') return 'Not enough balance — tap + to deposit'; if (m === 'recovered') return 'Previous round was settled — please bet again'; if (/^min:/.test(m)) return 'Minimum total bet is ' + fmt(+m.slice(4)); if (/^max:/.test(m)) return 'Maximum total bet is ' + fmt(+m.slice(4)); if (/disabled/i.test(m)) return 'Baccarat is temporarily unavailable'; return m && m.length < 80 ? m : 'Deal failed'; }
  async function startDeal() {
    if (G.phase !== 'bet') return; if (!sum()) { G.t = 12; return; }
    if (sum() < C.minBet) { toast('Minimum total bet is ' + fmt(C.minBet), true); G.t = 12; return; }
    G.phase = 'deal'; updateUi(); const b = Object.assign({}, st.bets); let res;
    try { res = await A.deal(b); } catch (e) { Sfx.error(); toast(dealErr(e), true); G.phase = 'bet'; G.t = 12; updateUi(); return; }
    G.res = res; st.last = b; G.hl = null; const ev = [['P', res.player[0]], ['B', res.banker[0]], ['P', res.player[1]], ['B', res.banker[1]]]; if (res.player[2]) ev.push(['P', res.player[2]]); if (res.banker[2]) ev.push(['B', res.banker[2]]);
    G.cards = []; const cnt = { P: 0, B: 0 }; let t = performance.now() + 450; Sfx.shuffle(); G.lean = 1;
    ev.forEach((e, i) => { if (i >= 4) t += 550; const c = { side: e[0], card: e[1], idx: cnt[e[0]]++, t0: t, a: 0 }; G.cards.push(c); setTimeout(() => { Sfx.deal(); G.lean = 1; buzz(8); }, t - performance.now()); setTimeout(() => Sfx.flip(), t - performance.now() + 380); t += 700; });
    G.endAt = t - 700 + 380 + 260 + 450; status('Dealing…');
  }
  function finishRound() {
    const r = G.res; G.phase = 'result'; st.balance = r.balance; G.hl = r.winner; G.resEnd = performance.now() + 4200; st.hist.push(r.winner); renderRoad(true); renderRecent(true);
    const names = { P: 'PLAYER WINS', B: 'BANKER WINS', T: 'TIE' }; const stake = r.stake; let line = '';
    if (r.net > 0) line = '<span class="w">+' + fmt(r.net) + ' ETB</span>'; else if (r.net < 0) line = '<span class="l">-' + fmt(-r.net) + ' ETB</span>'; else line = stake ? 'Bet returned' : '';
    status(names[r.winner] + ' <small>' + r.pt + ' – ' + r.bt + '  ' + line + '</small>', 'res ' + r.winner);
    if (r.winner === 'T') Sfx.tie(); else if (r.net > 0) { Sfx.win(); if (r.net >= 500) Sfx.big(); } else if (stake) Sfx.lose(); else Sfx.click();
    if (r.net > 0) { const a = ANCH[r.winner === 'T' ? 'T' : r.winner]; for (let i = 0; i < Math.min(40, 14 + r.net / 20); i++) particles.push({ k: 'c', x: a[0] + rnd(-20, 20), y: a[1] - 10, vx: rnd(-180, 180), vy: rnd(-380, -140), life: rnd(1.1, 1.8), age: 0, r: rnd(8, 12), rot: rnd(0, 6), vr: rnd(-9, 9) }); for (let i = 0; i < 8; i++) setTimeout(() => Sfx.coin(i), i * 70); G.flash = .35; }
    buzz(r.net > 0 ? 40 : 20);
  }
  function newRound() { st.bets = { player: 0, banker: 0, tie: 0 }; G.cards = []; G.res = null; G.hl = null; G.phase = 'bet'; G.t = 12; G.tickN = 99; updateUi(); }

  /* ---------- update ---------- */
  function update(dt, now) {
    G.shake = Math.max(0, G.shake - dt * 2.4); G.flash = Math.max(0, G.flash - dt * 2.2); G.lean = Math.max(0, G.lean - dt * 5);
    if (G.phase === 'bet') { G.t -= dt; const n = Math.ceil(G.t); if (n !== G.tickN) { G.tickN = n; if (n <= 3 && n > 0 && sum()) Sfx.tick(); statusTimer(); } if (G.t <= 0) { if (sum()) startDeal(); else { G.t = 12; toast('Place a bet to start the round'); } } }
    else if (G.phase === 'deal' && G.res && now > G.endAt) finishRound();
    else if (G.phase === 'result' && now > G.resEnd) newRound();
    for (let i = flights.length - 1; i >= 0; i--) if (now - flights[i].t0 > 320) flights.splice(i, 1);
    for (let i = particles.length - 1; i >= 0; i--) { const p = particles[i]; p.age += dt; if (p.age > p.life) { particles.splice(i, 1); continue; } p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    for (const b of bokeh) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < -20) b.x = DW + 20; if (b.x > DW + 20) b.x = -20; if (b.y < 10) b.y = 250; if (b.y > 255) b.y = 15; }
    const target = st.balance - ((G.phase === 'bet' || G.phase === 'deal') ? sum() : 0); if (shownBal !== target) { shownBal += (target - shownBal) * Math.min(1, dt * 7); if (Math.abs(target - shownBal) < .01) shownBal = target; $('balance').textContent = fmt(shownBal); }
  }

  /* ---------- drawing ---------- */
  function drawZone(k, t) {
    const pts = POLY[k], col = ZC[k], win = G.hl === k, pulse = win ? .5 + .5 * Math.sin(t * 10) : 0, has = st.bets[SIDE[k]] > 0;
    ctx.save(); polyPath(ctx, pts, 12); ctx.fillStyle = 'rgba(' + col.fill + ',' + (.2 + pulse * .4 + (has ? .12 : 0)).toFixed(3) + ')'; ctx.fill(); ctx.shadowColor = col.glow; ctx.shadowBlur = 8 + pulse * 22 + (has ? 6 : 0); ctx.strokeStyle = col.line; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    if (k === 'P') { ctx.translate(232, 330); ctx.rotate(.075); ctx.font = 'italic 900 33px Georgia, "Times New Roman", serif'; ctx.fillText('PLAYER', 0, 0); }
    else if (k === 'B') { ctx.translate(612, 326); ctx.rotate(-.075); ctx.font = 'italic 900 33px Georgia, "Times New Roman", serif'; ctx.fillText('BANKER', 0, 0); }
    else { ctx.font = 'italic 900 27px Georgia, "Times New Roman", serif'; ctx.fillText('TIE', 421, 344); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(366, 357, 110, 1.5); ctx.fillStyle = '#fff'; ctx.font = 'italic 900 22px Georgia, serif'; ctx.fillText(fmt(C.payouts.tie - 1).replace(/\.?0+$/, '') + ' : 1', 421, 368); }
    ctx.restore();
  }
  function decompose(v) { const out = []; for (const c of CHIPV.slice().reverse()) { while (v >= c && out.length < 40) { out.push(c); v -= c; } } return out; }
  function drawStack(k, now) {
    const total = st.bets[SIDE[k]]; if (!total) return; const a = ANCH[k], list = decompose(total), n = Math.min(list.length, 7); let alpha = 1, dy = 0;
    if (G.phase === 'result') { const lose = G.res && G.res.winner !== k && !(G.res.winner === 'T' && k !== 'T'); if (lose) { const u = clamp((now - (G.resEnd - 4200) - 900) / 700, 0, 1); alpha = 1 - u; dy = -u * 50; } }
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { const s = pre('c' + list[i], 28); if (s) ctx.drawImage(s, a[0] - 14, a[1] - 14 - i * 3.2 + dy, 28, 28); }
    const lab = fmt(total).replace('.00', ''); ctx.font = '800 10px Mont, sans-serif'; const tw = ctx.measureText(lab).width + 10; ctx.fillStyle = 'rgba(8,4,24,.85)'; rr(ctx, a[0] - tw / 2, a[1] + 14 + dy, tw, 14, 7); ctx.fill(); ctx.fillStyle = '#ffd23a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, a[0], a[1] + 21.5 + dy);
    ctx.restore();
  }
  function cardPos(c, now) {
    const h = HAND[c.side], u = clamp((now - c.t0) / 380, 0, 1), e = 1 - Math.pow(1 - u, 3), x1 = h.x + c.idx * 30, y1 = h.y + (c.idx === 2 ? 4 : 0);
    return { x: lerp(h.from[0], x1, e), y: lerp(h.from[1], y1, e) - Math.sin(Math.PI * u) * 16, rot: lerp(c.side === 'P' ? -.9 : .9, c.idx === 2 ? .08 : 0, e), fl: clamp((now - c.t0 - 380) / 260, 0, 1), vis: now >= c.t0, u };
  }
  function draw(now) {
    const t = now / 1000; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    const sk = G.shake * 3 * S * DPR; ctx.setTransform(S * DPR, 0, 0, S * DPR, sk ? rnd(-sk, sk) : 0, sk ? rnd(-sk, sk) : 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bokeh) { const a = .16 + .1 * Math.sin(t * 1.3 + b.ph), gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); gr.addColorStop(0, 'rgba(' + b.c + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + b.c + ',0)'); ctx.fillStyle = gr; ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
    for (const x of [228, 598]) { const a = .5 + .25 * Math.sin(t * 2 + x), gr = ctx.createLinearGradient(x - 14, 0, x + 14, 0); gr.addColorStop(0, 'rgba(120,90,255,0)'); gr.addColorStop(.5, 'rgba(150,120,255,' + a + ')'); gr.addColorStop(1, 'rgba(120,90,255,0)'); ctx.fillStyle = gr; ctx.fillRect(x - 14, 60, 28, 190); }
    ctx.globalCompositeOperation = 'source-over';
    // dealer
    const dw = 263.5, ds = pre('dealer', dw), dh = dw * asp('dealer');
    if (ds) { ctx.save(); ctx.translate(266.5 + dw / 2, 38 + dh + 2 + G.lean * 3); ctx.rotate(Math.sin(t * .7) * .004 + G.lean * .006); ctx.scale(1, 1 + Math.sin(t * 1.6) * .004); ctx.drawImage(ds, -dw / 2, -dh, dw, dh); ctx.restore(); }
    const sl = pre('shoeL', 125), sr = pre('shoeR', 115); if (sl) ctx.drawImage(sl, 45.5, 211.8, 125, 125 * asp('shoeL')); if (sr) ctx.drawImage(sr, 673, 240, 115, 115 * asp('shoeR'));
    for (const k of ['P', 'T', 'B']) drawZone(k, t);
    for (const k of ['P', 'T', 'B']) drawStack(k, now);
    // flying chips
    for (const f of flights) { const u = clamp((now - f.t0) / 300, 0, 1), e = 1 - Math.pow(1 - u, 3), s = pre('c' + f.n, 28); if (s) ctx.drawImage(s, lerp(f.x0, f.x1, e) - 14, lerp(f.y0, f.y1, e) - 14 - Math.sin(Math.PI * u) * 30, 28, 28); }
    // cards + totals
    const tot = { P: null, B: null };
    for (const c of G.cards) { const p = cardPos(c, now); if (!p.vis) continue; drawCard(p.x, p.y, c.card, p.fl, p.rot, c.side); if (p.fl >= 1) tot[c.side] = ((tot[c.side] || 0) + cval(c.card)) % 10; }
    for (const side of ['P', 'B']) { if (tot[side] === null) continue; const n = G.cards.filter(c => c.side === side && now >= c.t0).length, x = side === 'P' ? 222 : HAND.B.x + (n - 1) * 30 + 28, y = 290; ctx.fillStyle = side === 'P' ? '#1f5cff' : '#e01c1c'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '900 14px Mont, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tot[side], x, y + 1); }
    // particles
    for (const p of particles) if (p.k === 'c') { const u = p.age / p.life, cs = pre('coin', p.r * 2); if (cs) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * .3); ctx.scale(1, Math.abs(Math.cos(p.rot)) * .8 + .2); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.drawImage(cs, -p.r, -p.r * asp('coin'), p.r * 2, p.r * 2 * asp('coin')); ctx.restore(); } }
    ctx.globalAlpha = 1;
    if (G.flash > 0) { ctx.fillStyle = 'rgba(255,225,120,' + (G.flash * .4).toFixed(3) + ')'; ctx.fillRect(-20, -20, DW + 40, DH + 40); }
  }

  /* ---------- HUD ---------- */
  const statusEl = $('status');
  function status(html, cls) { statusEl.className = 'status' + (cls ? ' ' + cls : ''); statusEl.innerHTML = html; }
  function statusTimer() { if (G.phase !== 'bet') return; const n = Math.max(0, Math.ceil(G.t)); status(sum() ? 'Deal <b>' + n + 's</b> · tap to deal now' : 'Place your bets <b>' + n + 's</b>'); }
  function updateUi() {
    const open = G.phase === 'bet'; $('amVal').textContent = fmt(st.amount);
    for (const id of ['bP', 'bB', 'bT', 'clear', 'rebet', 'amMinus', 'amPlus']) $(id).classList.toggle('dis', !open); document.querySelectorAll('.chip').forEach((el, i) => { el.classList.toggle('dis', !open); el.classList.toggle('sel', CHIPV[i] === st.amount); });
    document.querySelectorAll('#zones .zone').forEach(z => { z.style.pointerEvents = open ? 'auto' : 'none'; }); statusTimer(); $('sndTxt').textContent = Sfx.on ? 'Sound' : 'Muted';
  }
  function toast(msg, err) { const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.textContent = msg; $('toastRoot').appendChild(d); setTimeout(() => d.remove(), 2500); }
  function buzz(ms) { if (!st.haptic) return; try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(ms > 30 ? 'heavy' : 'light'); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  /* roadmap + recent results */
  const beadsEl = $('beads');
  function renderRoad(anim) { const n = st.hist.length, start = n > 78 ? Math.ceil((n - 78) / 6) * 6 : 0, vis = st.hist.slice(start); beadsEl.innerHTML = ''; for (let i = 0; i < 78; i++) { const d = document.createElement('i'); d.className = 'bead ' + (vis[i] || 'e'); if (anim && i === vis.length - 1) d.classList.add('new'); beadsEl.appendChild(d); } }
  const NM = { P: 'Player', B: 'Banker', T: 'Tie' };
  function renderRecent(anim) { const l = $('rlist'); l.innerHTML = ''; st.hist.slice(-6).reverse().forEach((w, i) => { const d = document.createElement('div'); d.className = 'rr' + (anim && i === 0 ? ' new' : ''); d.innerHTML = '<i class="bd ' + w + '">' + w + '</i><span>' + NM[w] + '</span>'; l.appendChild(d); }); }
  /* controls */
  const clampAmt = v => Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100));
  function setAmount(v) { st.amount = clampAmt(v); sset(K + 'amount', st.amount); updateUi(); }
  function stepAmount(d) { const L = C.ladder; let i; if (d > 0) { i = L.findIndex(x => x > st.amount); if (i < 0) i = L.length - 1; } else { i = L.length - 1 - L.slice().reverse().findIndex(x => x < st.amount); if (i >= L.length) i = 0; } setAmount(L[i]); }
  $('amMinus').onclick = () => { Sfx.click(); stepAmount(-1); }; $('amPlus').onclick = () => { Sfx.click(); stepAmount(1); }; $('amBox').onclick = () => { Sfx.click(); openAmount(); };
  const chipsEl = $('chips'); CHIPV.forEach((v, i) => { const b = document.createElement('button'); b.className = 'chip'; b.style.left = (CHIPX[i] - 29) + 'px'; b.innerHTML = '<img alt="' + v + '" src="assets/img/c' + v + '.png">'; b.onclick = () => { Sfx.chip(); setAmount(v); }; chipsEl.appendChild(b); });
  $('bP').onclick = () => addBet('P'); $('bB').onclick = () => addBet('B'); $('bT').onclick = () => addBet('T'); $('clear').onclick = clearBets; $('rebet').onclick = rebet;
  statusEl.onclick = () => { Sfx.unlock(); if (G.phase === 'bet') { if (sum()) startDeal(); else toast('Place a bet first', true); } };
  const zs = { P: $('zP'), T: $('zT'), B: $('zB') };
  for (const k in zs) { const pts = POLY[k], xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), z = zs[k]; z.style.cssText = 'position:absolute;left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px;clip-path:polygon(' + pts.map(p => (p[0] - x0) + 'px ' + (p[1] - y0) + 'px').join(',') + ')'; z.onclick = () => addBet(k); }

  /* ---------- modals / drawer ---------- */
  const scrim = $('scrim'), drawer = $('drawer'), root = $('modalRoot');
  function closeDrawer() { drawer.classList.remove('on'); if (!root.children.length) scrim.classList.remove('on'); }
  function closeModal() { const m = root.firstChild; if (!m) return; m.classList.remove('on'); setTimeout(() => m.remove(), 230); scrim.classList.remove('on'); }
  scrim.onclick = () => { closeDrawer(); closeModal(); };
  function modal(title, html, bind) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<button class="x" aria-label="Close">✕</button><h2>' + title + '</h2>' + html; root.appendChild(m); scrim.classList.add('on'); drawer.classList.remove('on'); requestAnimationFrame(() => m.classList.add('on')); m.querySelector('.x').onclick = () => { Sfx.click(); closeModal(); }; if (bind) bind(m); return m; }
  function refreshDrawer() { $('swSound').classList.toggle('on', Sfx.on); $('swHaptic').classList.toggle('on', st.haptic); $('sndTxt').textContent = Sfx.on ? 'Sound' : 'Muted'; }
  $('menu').onclick = () => { Sfx.click(); refreshDrawer(); drawer.classList.add('on'); scrim.classList.add('on'); };
  $('bSound').onclick = () => { Sfx.set(!Sfx.on); Sfx.click(); refreshDrawer(); toast(Sfx.on ? 'Sound on' : 'Sound off'); };
  function openWallet() { A.openWallet(); }   // real Wallet / Deposit page of the platform (no demo top-up)
  $('wallet').onclick = () => { Sfx.click(); openWallet(); };
  async function openRanking() { let L = []; try { L = await A.getLeaderboard(); } catch (e) { toast('Ranking unavailable', true); return; } modal('Ranking', '<div class="body">' + (L.length ? L.map((r, i) => '<div class="hrow"><span><b style="color:#ffd23a">' + (i + 1) + '</b> &nbsp;' + String(r.name).replace(/[<>&]/g, '') + '</span><span class="win">' + fmt(r.win) + ' ETB</span></div>').join('') : '<p style="text-align:center">No winners yet this week.</p>') + '</div>'); }
  $('bRank').onclick = () => { Sfx.click(); openRanking(); };
  $('bBonus').onclick = () => { Sfx.click(); A.openWallet(); };   // Bonuses live in the real Wallet
  function openHistory() { const h = A.getRounds().slice().reverse(); modal('Round History', '<div class="body">' + (h.length ? h.map(b => '<div class="hrow"><span>' + new Date(b.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' <small>· ' + NM[b.w] + ' ' + b.pt + '-' + b.bt + '</small></span><span>' + fmt(b.stake) + '</span><span class="' + (b.ret > b.stake ? 'win' : b.ret < b.stake ? 'lose' : '') + '">' + (b.stake ? (b.ret - b.stake >= 0 ? '+' : '') + fmt(b.ret - b.stake) : '—') + '</span></div>').join('') : '<p style="text-align:center">No rounds yet.</p>') + '</div>'); }
  function openRules() { const P = C.payouts, o = v => (v - 1).toFixed(2).replace(/\.?0+$/, ''); modal('How to Play', '<div class="body"><p>1. Pick a chip, then tap <b>Player</b>, <b>Banker</b> or <b>Tie</b> (table or buttons) to place bets before the timer ends. Tap the timer to deal now.</p><p>2. Closest hand to <b>9</b> wins. A–9 count face value, 10/J/Q/K = 0, totals use the last digit.</p><p>3. Pays (real, after the house edge): Player ' + o(P.player) + ':1 · Banker ' + o(P.banker) + ':1 · Tie ' + o(P.tie) + ':1. Player/Banker bets are returned on a Tie.</p><p>4. The third card is drawn automatically by standard baccarat rules (8 decks, dealt by the server).</p><p>5. Total bet: ' + fmt(C.minBet) + ' – ' + fmt(C.maxBet) + ' ETB.</p></div>'); }
  function openAmount() { if (G.phase !== 'bet') { toast('Bet amount is locked during the round', true); return; } modal('Bet Amount', '<input class="in" id="bi" type="number" inputmode="decimal" value="' + st.amount + '"><div class="grid">' + [10, 25, 50, 100, 500, 1000].map(v => '<button class="cc" data-v="' + v + '">' + v + '</button>').join('') + '</div><button class="mbtn" id="ok">OK</button>', m => { const i = m.querySelector('#bi'); m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { i.value = b.dataset.v; }); const go = () => { const v = parseFloat(i.value); if (!isFinite(v)) return; setAmount(v); closeModal(); }; m.querySelector('#ok').onclick = go; i.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
  $('logo').onclick = () => { Sfx.click(); openRules(); };
  function fullscreen() { try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not supported', true); } }
  drawer.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    Sfx.click(); const a = b.dataset.act;
    if (a === 'sound') { Sfx.set(!Sfx.on); refreshDrawer(); } else if (a === 'haptic') { st.haptic = !st.haptic; sset(K + 'haptic', st.haptic ? '1' : '0'); refreshDrawer(); }
    else if (a === 'history') openHistory(); else if (a === 'ranking') openRanking(); else if (a === 'rules') openRules(); else if (a === 'fullscreen') { closeDrawer(); fullscreen(); }
    else if (a === 'exit') { A.exit('lobby'); }
  });
  A.on('balance', d => { if (G.phase !== 'deal') st.balance = d.balance; });

  /* ---------- boot ---------- */
  function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; try { update(dt, now); draw(now); } catch (e) { console.error(e); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } requestAnimationFrame(loop); }
  async function boot() {
    if (tg) { try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); tg.setHeaderColor && tg.setHeaderColor('#14041f'); tg.setBackgroundColor && tg.setBackgroundColor('#14041f'); } catch (e) {} }
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { for (const k in cache) delete cache[k]; fit(); }, 120); }); fit();
    const s = await A.getState(); st.balance = s.balance; shownBal = s.balance; st.hist = s.history.slice(); $('balance').textContent = fmt(shownBal);
    renderRoad(); renderRecent(); updateUi(); document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true }); requestAnimationFrame(loop);
  }
  boot(); window.__BC = { st, G, A };
})();
