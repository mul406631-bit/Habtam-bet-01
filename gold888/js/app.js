/* =====================================================================
   Gold 888 — game UI script (presentation layer for REAL server rounds: it only animates what the host returns)
   ===================================================================== */
(function () {
  'use strict';
  const C = window.GOLD_CONFIG, AD = () => window.GoldAdapter;
  if (!C) return;   // opened outside Tolo Birr: config.js already showed a notice, nothing to run
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);   // visual sparkle placement only
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt0 = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const NCs = '<span class="nc">' + C.currency + '</span>';
  const SYM = Object.fromEntries(C.symbols.map(s => [s.id, s]));
  const R = C.rows, PL = R + 2;

  document.body.insertAdjacentHTML('afterbegin', Art.sprite);
  $('#sceneHost').innerHTML = Art.scene();
  

  const stage = $('#stage'), ui = $('#ui');
  let portrait = false;
  const tgw = () => { try { return (window.Telegram && window.Telegram.WebApp) || (window.parent && window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) { return null; } };

  /* ------------------------------------------------------------------ */
  /*  Layout                                                             */
  /* ------------------------------------------------------------------ */
  function safeInsets() {
    let top = 0, bottom = 0;
    const w = tgw();
    if (w) { const a = w.safeAreaInset || {}, b = w.contentSafeAreaInset || {}; top = (a.top || 0) + (b.top || 0); bottom = (a.bottom || 0) + (b.bottom || 0); }
    const p = document.createElement('div');
    p.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
    document.body.appendChild(p); const cs = getComputedStyle(p);
    top = Math.max(top, parseFloat(cs.paddingTop) || 0); bottom = Math.max(bottom, parseFloat(cs.paddingBottom) || 0); p.remove();
    return { top, bottom };
  }
  let CH = 112, CWpx = 186;
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    portrait = vh > vw;
    const s = portrait ? Math.min(vw / 540, vh / 900) : Math.min(vw / 1672, vh / 941);
    stage.style.width = (vw / s) + 'px'; stage.style.height = (vh / s) + 'px'; stage.style.transform = 'scale(' + s + ')';
    stage.className = portrait ? 'port' : 'land';
    const si = safeInsets();
    stage.style.setProperty('--sat', (portrait ? si.top / s : 0) + 'px'); stage.style.setProperty('--sab', (portrait ? si.bottom / s : 0) + 'px');
    Art.drawFloor($('#floor'));
    measure();
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 120));
  ['gesturestart', 'dblclick', 'contextmenu'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));

  /* ------------------------------------------------------------------ */
  /*  Telegram                                                           */
  /* ------------------------------------------------------------------ */
  let soundOn = Sfx.enabled, hapticOn = true;
  try { hapticOn = localStorage.getItem('gold888.haptic') !== '0'; } catch (e) {}
  function initTelegram() {   // the Tolo Birr host already did ready/expand/fullscreen; the stage only follows safe-area / viewport changes
    const w = tgw(); if (!w) return;
    try { if (!initTelegram.bound && w.onEvent) { initTelegram.bound = true; ['safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged', 'fullscreenChanged'].forEach(ev => w.onEvent(ev, layout)); } } catch (e) {}
  }
  initTelegram(); window.addEventListener('load', () => setTimeout(() => { initTelegram(); layout(); }, 300));
  function haptic(kind) {
    if (!hapticOn) return;
    try {
      const w = tgw(), h = w && w.HapticFeedback;
      if (h) { if (kind === 'tick') h.selectionChanged(); else if (kind === 'success') h.notificationOccurred('success'); else if (kind === 'error') h.notificationOccurred('error'); else h.impactOccurred(kind || 'light'); }
      else if (navigator.vibrate) navigator.vibrate(kind === 'tick' ? 6 : kind === 'success' ? [30, 40, 60] : kind === 'error' ? [60, 40, 60] : kind === 'heavy' ? 40 : 14);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /*  State                                                              */
  /* ------------------------------------------------------------------ */
  let balance = 0, dispBalance = 0;
  let betIdx = Math.max(0, C.bets.indexOf(C.defaultBet)), bet = C.bets[betIdx];
  let busy = false, stopping = false, result = null, modalEl = null;
  const auto = { on: false, left: 0 };
  const sess = { bet: 0, won: 0 };   // this visit only: total staked / total paid by the server

  function renderBalance() { $('#balance').textContent = fmt(dispBalance); $('#balance2').textContent = fmt(dispBalance); }
  function renderBet() {
    $('#betVal').textContent = fmt(bet);
    $('#betMinus').disabled = busy || betIdx === 0; $('#betPlus').disabled = busy || betIdx === C.bets.length - 1;
    const b = $('.betBox'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); renderPanels();
  }
  function tweenBalance(to, ms) {
    const from = dispBalance, t0 = performance.now(); ms = ms || 800;
    (function f(now) { const p = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - p, 3); dispBalance = from + (to - from) * e; renderBalance(); if (p < 1) requestAnimationFrame(f); else { dispBalance = to; renderBalance(); } })(t0);
    const w = $('#wallet'); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump');
  }
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toastRoot').appendChild(t); setTimeout(() => t.remove(), 2700); }

  /* ------------------------------------------------------------------ */
  /*  Reels                                                              */
  /* ------------------------------------------------------------------ */
  const bag = C.strip.length ? C.strip.slice() : C.symbols.map(s => s.id);   // the server's strip: only fills the blur while spinning
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; };
  const reels = [];
  const imgCache = {};
  C.symbols.forEach(s => { const im = new Image(); im.src = s.img; imgCache[s.id] = im; });
  ['hero', 'title', 'trophyP', 'trophyJ', 'crown', 'fcoin1'].forEach(n => { new Image().src = 'assets/img/' + n + '.png'; });

  const IDLE = ['crown', 'eight', 'crown'];
  function buildReels() {
    const root = $('#reels'); root.innerHTML = '';
    for (let c = 0; c < C.cols; c++) {
      const el = document.createElement('div'); el.className = 'reel';
      const strip = document.createElement('div'); strip.className = 'strip'; el.appendChild(strip);
      const r = { c, el, strip, p: 0, v: 0, mode: 'idle', ov: {}, seed: c * 7 + 3, cells: [] };
      for (let k = 0; k < PL; k++) { const ce = document.createElement('div'); ce.className = 'cell'; const im = document.createElement('img'); im.alt = ''; im.draggable = false; ce.appendChild(im); strip.appendChild(ce); r.cells.push({ el: ce, img: im, i: null }); }
      root.appendChild(el); reels.push(r);
      setGrid(r, 0, [IDLE[c % IDLE.length]]);   // fixed resting line before the first spin (not a result)
    }
  }
  function symAt(r, i) { return r.ov[i] || bag[hash(i * 7919 + r.seed * 104729) % bag.length]; }
  function setGrid(r, p, col) { for (let k = 0; k < R; k++) r.ov[p + k] = col[R - 1 - k]; }
  function measure() {
    const w = $('#reelWin'); if (!w) return;
    CH = w.clientHeight / C.rows; CWpx = w.clientWidth / C.cols;
    reels.forEach(r => r.cells.forEach(c => { c.el.style.height = CH + 'px'; c.i = null; }));
    reels.forEach(renderReel);
    const sv = $('#lineSvg'); sv.setAttribute('viewBox', `0 0 ${w.clientWidth} ${w.clientHeight}`);
  }
  function renderReel(r) {
    const base = Math.floor(r.p);
    for (let k = -1; k <= R; k++) {
      const i = base + k, cell = r.cells[((i % PL) + PL) % PL];
      if (cell.i !== i) { cell.i = i; const s = symAt(r, i); cell.el.dataset.s = s; cell.img.src = imgCache[s].src; cell.el.classList.remove('win', 'dim'); }
      cell.el.style.transform = 'translateY(' + (((r.p - i) + (R - 1)) * CH).toFixed(2) + 'px)';
    }
  }
  const easeBack = k => { const c1 = .9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const VMAX = 24;
  let lastTs = performance.now();
  function frame(ts) {
    const dt = clamp((ts - lastTs) / 1000, .001, .05); lastTs = ts;
    for (const r of reels) {
      if (r.mode === 'spin') {
        r.v = Math.min(VMAX, r.v + dt * 150); r.p += r.v * dt;
        r.strip.style.filter = 'blur(' + (clamp(r.v / VMAX, 0, 1) * 2.2).toFixed(2) + 'px)'; renderReel(r);
      } else if (r.mode === 'stopping') {
        const k = (ts - r.t0) / r.dur;
        if (k >= 1) { r.p = r.pEnd; r.mode = 'idle'; r.strip.style.filter = ''; renderReel(r); onReelStopped(r); }
        else { r.p = r.p0 + (r.pEnd - r.p0) * easeBack(k); r.strip.style.filter = 'blur(' + (Math.max(0, 1 - k * 1.6) * 2).toFixed(2) + 'px)'; renderReel(r); }
      }
    }
    requestAnimationFrame(frame);
  }
  buildReels(); layout(); requestAnimationFrame(frame);

  function beginStop(i) {
    const r = reels[i]; if (r.mode !== 'spin') return;
    r.p0 = r.p; r.pEnd = Math.ceil(r.p0 + 6); setGrid(r, r.pEnd, result.grid[i]);
    r.dur = clamp(3.9 * (r.pEnd - r.p0) / Math.max(r.v, 10), .55, 1.1) * 1000; r.t0 = performance.now(); r.mode = 'stopping';
  }
  let stoppedCount = 0, onAllStopped = null;
  function onReelStopped(r) {
    Sfx.reelStop(); haptic('light');
    const wr = $('#reelWin').getBoundingClientRect(), x = wr.left + wr.width * (r.c + .5) / C.cols;
    FX.sparkBurst(x, wr.bottom - 6, 5, '#ffe9a0');
    if (++stoppedCount >= C.cols && onAllStopped) { const f = onAllStopped; onAllStopped = null; f(); }
  }

  /* ------------------------------------------------------------------ */
  /*  Win presentation                                                   */
  /* ------------------------------------------------------------------ */
  let cycleTimer = null;
  function cellEl(c, row) { const r = reels[c], idx = r.pEnd + (R - 1) - row; return r.cells[((idx % PL) + PL) % PL].el; }
  function clearWinFx() {
    clearInterval(cycleTimer); cycleTimer = null;
    $$('.cell.win,.cell.dim').forEach(e => e.classList.remove('win', 'dim'));
    $('#lineSvg').innerHTML = ''; const b = $('#winBanner'); b.classList.remove('show'); b.innerHTML = '';
    
  }
  function showWins(wins) {
    $$('.cell.win,.cell.dim').forEach(e => e.classList.remove('win', 'dim'));
    const keys = new Set(wins.flatMap(w => w.cells.map(c => c[0] + ',' + c[1])));
    for (let c = 0; c < C.cols; c++) for (let r = 0; r < C.rows; r++) cellEl(c, r).classList.add(keys.has(c + ',' + r) ? 'win' : 'dim');
    const w = $('#reelWin').getBoundingClientRect(), sc = $('#reelWin').clientWidth / w.width;
    $('#lineSvg').innerHTML = wins.filter(x => x.line >= 0).map(x => '<polyline points="' + x.cells.map(([c, r]) => ((c + .5) * CWpx).toFixed(1) + ',' + ((r + .5) * CH).toFixed(1)).join(' ') + '"/>').join('');
  }
  function startCycle(wins) {
    if (wins.length < 2) return; let k = -1;
    cycleTimer = setInterval(() => { k = (k + 1) % (wins.length + 1); showWins(k === wins.length ? wins : [wins[k]]); }, 1500);
  }
  function banner(text) { const b = $('#winBanner'); b.innerHTML = '<span>' + text + '</span>'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

  function countUp(el, to, ms, fmtf) {
    const t0 = performance.now(); let lastC = 0;
    (function f(now) { const p = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - p, 2.2); el.textContent = (fmtf || fmt)(to * e); if (now - lastC > 90 && p < 1) { lastC = now; Sfx.coin(); } if (p < 1 && el.isConnected) requestAnimationFrame(f); else el.textContent = (fmtf || fmt)(to); })(t0);
  }

  async function celebrate(res) {
    const win = res.win, ratio = win / bet, wr = $('#reelWin').getBoundingClientRect(), cx = wr.left + wr.width / 2, cy = wr.top + wr.height / 2;
    showWins(res.wins); startCycle(res.wins);
    Sfx.win(ratio >= 15 ? 2 : ratio >= 5 ? 1 : 0); haptic('success');
    const span = document.createElement('span'); span.textContent = '0.00';
    banner('WIN '); $('#winBanner span').append(span, ' ', ...(() => { const n = document.createElement('span'); n.className = 'nc'; n.textContent = C.currency; return [n]; })());
    countUp(span, win, 900 + Math.min(1500, ratio * 40));
    FX.coinBurst(cx, cy + 40, 10 + Math.min(30, Math.round(ratio * 2)), 1);
    FX.sparkBurst(cx, cy, 20, '#ffe56a');
    tweenBalance(balance, 900);
    if (ratio >= 15) { await bigWinModal(win, ratio); } else { await sleep(ratio >= 5 ? 1800 : 1200); }
  }

  function bigWinModal(win, ratio) {
    return new Promise(resolve => {
      const title = ratio >= 100 ? 'EPIC WIN!' : ratio >= 50 ? 'MEGA WIN!' : 'BIG WIN!';
      const m = openModal(`<div class="rays2"></div><div class="winCard"><img class="winBook" src="assets/img/trophyP.png" alt=""><div class="winTitle">${title}</div><div class="winAmt"><span id="bwNum">0.00</span> ${NCs}</div><div class="hint">Tap to continue</div></div>`, { cls: 'winModal', plain: true, noBackdropClose: true });
      Sfx.big(); haptic('heavy');
      FX.fountain(innerWidth / 2, innerHeight + 10, 1600 + (ratio >= 50 ? 1200 : 0), 1); FX.confetti(60); if (ratio >= 50) FX.coinRain(40);
      countUp($('#bwNum', m), win, 1800);
      ui.classList.add('shake'); setTimeout(() => ui.classList.remove('shake'), 600);
      let done = false; const end = () => { if (done) return; done = true; closeModal(); resolve(); };
      m.addEventListener('pointerdown', end); setTimeout(end, 4800);
    });
  }
  /* ------------------------------------------------------------------ */
  /*  Spin flow                                                          */
  /* ------------------------------------------------------------------ */
  const lastWins = [];
  function renderCrowns(anim) {
    $('#crowns').innerHTML = [0, 1, 2].map(i => { const v = lastWins[i]; return `<div class="lwc ${v > 0 ? 'on' : ''}" ${anim && i === 0 ? '' : 'style="animation:none"'}><img src="assets/img/crown.png" alt=""><small>${v > 0 ? fmt0(v) : ''}</small></div>`; }).join('');
  }
  function setLastWin(v) { lastWins.unshift(v); lastWins.length = Math.min(lastWins.length, 3); renderCrowns(true); }
  function top3(i) { const x = C.symbols[i]; return x ? Math.min(bet * x.mult, C.maxPayout || Infinity) : 0; }
  function renderPanels() {   // all numbers are real: server multipliers x the current bet (capped by the server's max payout) and this visit's totals
    $('#jpNum').textContent = fmt(top3(0)); $('#prizeVal').textContent = fmt(top3(1));
    $('#tgtVal').textContent = fmt(sess.won); $('#tgtBar').style.width = (sess.bet > 0 ? clamp(sess.won / sess.bet, 0, 1) * 100 : 0) + '%';
  }
  function setSpinUI(b, label) {
    $('#spinBtn').classList.toggle('busy', b); $('#spinLbl').textContent = label || 'SPIN';
    $('#maxBtn').style.pointerEvents = b ? 'none' : '';
    $('#betMinus').disabled = b || betIdx === 0; $('#betPlus').disabled = b || betIdx === C.bets.length - 1;
  }
  function insufficient() {
    const w = $('#wallet'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
    toast('Not enough ' + C.currency + ' — lower your bet or deposit'); Sfx.error(); haptic('error'); stopAuto();
  }
  const errText = e => { const m = String((e && e.message) || ''); return m && m.length < 90 ? m : 'Connection error — please try again'; };
  function quickStop() {
    if (!result || stopping) return; stopping = true;
    reels.forEach((r, i) => { if (r.mode === 'spin') setTimeout(() => beginStop(i), i * 70); });
    $('#spinLbl').textContent = 'SPIN';
  }

  async function doSpin(fromAuto) {
    if (busy) { quickStop(); return; }
    if (modalEl) return;
    Sfx.unlock();
    if (bet > balance) { insufficient(); return; }
    if (fromAuto === true) { auto.left--; updateAutoUI(); }
    busy = true; stopping = false; result = null; stoppedCount = 0; clearWinFx(); closeAutoMenu();
    setSpinUI(true, 'STOP'); haptic('medium'); Sfx.reelStart();
    dispBalance = balance - bet; renderBalance(); const w = $('#wallet'); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump');
    const t0 = performance.now();
    reels.forEach((r, i) => setTimeout(() => { r.mode = 'spin'; r.v = 0; }, i * 70));
    let res;
    try { res = await AD().spin(bet); }
    catch (e) {
      reels.forEach(r => { r.mode = 'idle'; r.strip.style.filter = ''; r.p = Math.round(r.p); renderReel(r); });
      busy = false; setSpinUI(false); dispBalance = balance; renderBalance();
      if (e && e.message === 'insufficient') insufficient(); else { toast(errText(e)); stopAuto(); } return;
    }
    result = res; balance = res.balance; sess.bet += bet; sess.won += res.win; renderPanels();
    await new Promise(resolve => { onAllStopped = resolve; const wait = Math.max(0, 900 - (performance.now() - t0)); reels.forEach((r, i) => setTimeout(() => { if (!stopping) beginStop(i); }, wait + i * 340)); });
    setSpinUI(true, 'SPIN');
    setLastWin(res.win);
    if (res.win > 0) {
      await celebrate(res);
    } else { dispBalance = balance; tweenBalance(balance, 300); await sleep(250); }
    busy = false; stopping = false; setSpinUI(false); renderBet();
    if (auto.on) { if (auto.left > 0 && bet <= balance) setTimeout(() => { if (auto.on && !busy && !modalEl) doSpin(true); }, 700); else stopAuto(); }
  }
  $('#spinBtn').addEventListener('click', () => doSpin());
  document.addEventListener('keydown', e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !/BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); doSpin(); } });

  /* ------------------------------------------------------------------ */
  /*  Bet / chips / auto                                                 */
  /* ------------------------------------------------------------------ */
  function setBet(v) { if (busy) return; const i = C.bets.indexOf(v); bet = v; betIdx = i >= 0 ? i : betIdx; renderBet(); }
  function stepBet(d) { if (busy) return; const n = clamp(betIdx + d, 0, C.bets.length - 1); if (n === betIdx) { Sfx.error(); return; } betIdx = n; bet = C.bets[n]; renderBet(); d > 0 ? Sfx.plus() : Sfx.minus(); haptic('tick'); Sfx.unlock(); }
  function hold(el, d) { let t1, t2; const stop = () => { clearTimeout(t1); clearInterval(t2); }; el.addEventListener('pointerdown', e => { e.preventDefault(); stepBet(d); t1 = setTimeout(() => { t2 = setInterval(() => stepBet(d), 130); }, 380); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, stop)); }
  hold($('#betMinus'), -1); hold($('#betPlus'), 1);
  $('#maxBtn').addEventListener('click', () => {
    if (busy) return; Sfx.unlock(); Sfx.click();
    const opts = C.bets.filter(b => b <= C.maxBet && b <= balance); if (!opts.length) { insufficient(); return; }
    bet = opts[opts.length - 1]; betIdx = C.bets.indexOf(bet); renderBet(); doSpin();
  });
  const autoMenu = $('#autoMenu');
  autoMenu.innerHTML = [10, 25, 50, 100].map(n => `<button data-n="${n}">${n} spins</button>`).join('');
  function closeAutoMenu() { autoMenu.classList.remove('show'); }
  function updateAutoUI() { $('#autoBtn').classList.toggle('on', auto.on); $('#autoLbl').innerHTML = auto.on ? 'Stop ' + auto.left : 'Auto Play'; }
  function stopAuto() { auto.on = false; auto.left = 0; updateAutoUI(); }
  $('#autoBtn').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); if (auto.on) { stopAuto(); return; } autoMenu.classList.toggle('show'); });
  $$('#autoMenu button').forEach(b => b.addEventListener('click', () => { Sfx.click(); closeAutoMenu(); auto.on = true; auto.left = +b.dataset.n; updateAutoUI(); if (!busy) doSpin(true); }));
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#autoMenu,#autoBtn')) closeAutoMenu(); });

  /* ------------------------------------------------------------------ */
  /*  Back                                                               */
  /* ------------------------------------------------------------------ */
  function leave(page) { if (busy) { toast('Wait for the spin to finish'); return; } stopAuto(); closeModal(true); AD().exit(page); }
  $('#btnBack').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); leave(); });

  /* ------------------------------------------------------------------ */
  /*  Modals                                                             */
  /* ------------------------------------------------------------------ */
  const modalRoot = $('#modalRoot');
  function openModal(html, o) {
    o = o || {}; closeModal(true);
    const m = document.createElement('div'); m.className = 'modal ' + (o.cls || ''); m.innerHTML = html; modalRoot.appendChild(m); modalEl = m;
    if (!o.noBackdropClose) m.addEventListener('pointerdown', e => { if (e.target === m) closeModal(); });
    const x = $('.xBtn', m); if (x) x.addEventListener('click', () => { Sfx.click(); closeModal(); });
    Sfx.click(); return m;
  }
  function closeModal(instant) { if (!modalEl) return; const m = modalEl; modalEl = null; if (instant) { m.remove(); return; } m.style.transition = 'opacity .22s'; m.style.opacity = 0; setTimeout(() => m.remove(), 230); }
  const card = (title, body) => `<div class="card gpanel"><button class="xBtn" aria-label="Close">×</button><h2 class="gold">${title}</h2><div class="body">${body}</div></div>`;
  const icn = n => `<svg><use href="#ic-${n}" width="100%" height="100%"/></svg>`;

  const x2 = n => (+n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  function infoModal() {   // the real paytable: the multipliers the server pays (house edge already applied), shown for the current bet
    const rows = C.symbols.map(s => `<div class="prow"><img class="sy" src="${s.img}" alt=""><div class="grow">${s.name}<small>3 in a row pays ×${x2(s.mult)} · ${fmt(Math.min(bet * s.mult, C.maxPayout || Infinity))} ${C.currency} at your bet</small></div></div>`).join('');
    const pr = (id, text, m) => { const s = SYM[id]; return `<div class="prow"><img class="sy" src="${s.img}" alt=""><div class="grow">${text}<small>pays ×${x2(m)} · ${fmt(Math.min(bet * m, C.maxPayout || Infinity))} ${C.currency} at your bet</small></div></div>`; };
    const rtp = C.rtp ? ` Return to player: ${x2(C.rtp * 100)}%.` : '';
    openModal(card('Game Info', `<p class="center muted" style="margin:0 0 12px">${C.cols} reels · 1 payline. Three matching symbols on the line win; two Golden 8s from the left, or exactly two Gold Coins, also pay.${rtp} Every spin is decided by the server.</p>${rows}${pr('eight', 'Two ' + SYM.eight.name + 's from the left', C.pairs.two_eights)}${pr('coin', 'Two ' + SYM.coin.name + 's anywhere', C.pairs.two_coins)}
      <p class="center muted" style="font-size:.8em;margin:10px 0 0">18+ · Play responsibly.</p>`));
  }
  const targetInfo = infoModal, jackpotInfo = infoModal;
  function walletModal() {
    const m = openModal(card('Wallet', `<div class="center"><div class="gold" style="font-size:64px;line-height:1.1">${fmt(balance)} ${NCs}</div><p class="muted">Available balance</p><div style="display:flex;gap:16px;justify-content:center;margin-top:16px"><button class="pill2" id="depBtn">Deposit</button><button class="pill2 blue" id="wdBtn">Withdraw</button></div></div>`));
    $('#depBtn', m).onclick = () => { if (busy) { toast('Wait for the spin to finish'); return; } stopAuto(); closeModal(true); AD().openWallet('deposit'); };
    $('#wdBtn', m).onclick = () => { if (busy) { toast('Wait for the spin to finish'); return; } stopAuto(); closeModal(true); AD().openWallet('withdraw'); };
  }

  /* ------------------------------------------------------------------ */
  /*  Top buttons, drawer                                                */
  /* ------------------------------------------------------------------ */
  const drawer = $('#drawer'), scrim = $('#scrim'), menuBtn = $('#btnMenu');
  function hideMenus() { drawer.classList.remove('show'); scrim.classList.remove('show'); menuBtn.classList.remove('open'); }
  function syncSound() { $('#swSound').classList.toggle('on', soundOn); $('#swHaptic').classList.toggle('on', hapticOn); }
  function toggleSound() { soundOn = !soundOn; Sfx.setEnabled(soundOn); if (soundOn) { Sfx.unlock(); Sfx.click(); } syncSound(); }
  syncSound();
  $('#wallet').addEventListener('click', () => { Sfx.unlock(); walletModal(); });
  $('#jackpot').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); jackpotInfo(); });
  $('#bannerBtn').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); targetInfo(); });
  $('#prizePanel').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); targetInfo(); });
  menuBtn.addEventListener('click', () => { Sfx.unlock(); Sfx.click(); const open = !drawer.classList.contains('show'); hideMenus(); if (open) { drawer.classList.add('show'); scrim.classList.add('show'); menuBtn.classList.add('open'); } });
  scrim.addEventListener('click', hideMenus);
  $$('#drawer button').forEach(b => b.addEventListener('click', async () => {
    const a = b.dataset.act; Sfx.click();
    if (a === 'sound') toggleSound();
    else if (a === 'haptic') { hapticOn = !hapticOn; try { localStorage.setItem('gold888.haptic', hapticOn ? '1' : '0'); } catch (e) {} haptic('light'); syncSound(); }
    else if (a === 'fullscreen') { hideMenus(); try { const w = tgw(); if (w && w.requestFullscreen) w.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not available'); } }
    else if (a === 'paytable') { hideMenus(); infoModal(); }
    else if (a === 'rank') { hideMenus(); leave('leaderboard'); }
    else if (a === 'bonus') { hideMenus(); leave('invite'); }
  }));

  /* ------------------------------------------------------------------ */
  /*  Boot + ambient                                                     */
  /* ------------------------------------------------------------------ */
  $('.pName').textContent = C.playerName;
  AD().getBalance().then(r => { balance = dispBalance = Number(r.balance) || 0; renderBalance(); }).catch(renderBalance);
  renderBalance(); renderBet(); updateAutoUI(); renderCrowns(); renderPanels();
  setInterval(() => {
    if (document.hidden) return;
    const pick = sel => { const e = $(sel); return e && e.getBoundingClientRect(); };
    const t = pick('#title'); if (t && t.width) FX.sparkle(t.left + Math.random() * t.width, t.top + Math.random() * t.height * .8, '#fff6b0');
    if (Math.random() > .5) { const c = pick('.hero'); if (c && c.width) FX.sparkle(c.left + c.width * (.25 + Math.random() * .5), c.top + c.height * (.1 + Math.random() * .5), '#ffffff'); }
    if (!busy && Math.random() > .5) { const f = pick('#machine'); if (f && f.width) FX.sparkle(f.left + Math.random() * f.width, f.top + (Math.random() > .5 ? 0 : f.height), '#ffe9a0'); }
  }, 380);

  window.Gold888 = { spin: () => doSpin(), layout, state: () => ({ balance, bet, busy, auto: auto.on }) };
})();
