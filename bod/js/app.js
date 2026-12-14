/* =====================================================================
   Book of Dunes — game UI script (front-end presentation layer)
   ===================================================================== */
(function () {
  'use strict';
  const C = window.BOOK_CONFIG, AD = () => window.BookAdapter;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt0 = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const NCs = '<span class="nc">' + C.currency + '</span>';
  const SYM = Object.fromEntries(C.symbols.map(s => [s.id, s]));

  document.body.insertAdjacentHTML('afterbegin', Art.sprite);
  $('#sceneHost').innerHTML = Art.scene();
  $('#frame .fSide.l').innerHTML = Art.sidePanel(); $('#frame .fSide.r').innerHTML = Art.sidePanel();

  const stage = $('#stage'), ui = $('#ui');
  let portrait = false;
  const tg = window.Telegram && window.Telegram.WebApp;

  /* ------------------------------------------------------------------ */
  /*  Layout                                                             */
  /* ------------------------------------------------------------------ */
  function safeInsets() {
    let top = 0, bottom = 0;
    const w = window.Telegram && window.Telegram.WebApp;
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
  try { hapticOn = localStorage.getItem('bookofdunes.haptic') !== '0'; } catch (e) {}
  function initTelegram() {
    const w = window.Telegram && window.Telegram.WebApp; if (!w) return;
    try {
      w.ready(); w.expand();
      if (w.setHeaderColor) w.setHeaderColor('#0a1840'); if (w.setBackgroundColor) w.setBackgroundColor('#0a1840'); if (w.setBottomBarColor) w.setBottomBarColor('#0a1840');
      if (w.disableVerticalSwipes) w.disableVerticalSwipes();
      if (w.requestFullscreen && w.isVersionAtLeast && w.isVersionAtLeast('8.0') && /android|iphone|ipad/i.test(navigator.userAgent)) w.requestFullscreen();
      if (!initTelegram.bound && w.onEvent) { initTelegram.bound = true; ['safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged', 'fullscreenChanged'].forEach(ev => w.onEvent(ev, layout)); }
    } catch (e) {}
  }
  initTelegram(); window.addEventListener('load', () => setTimeout(() => { initTelegram(); layout(); }, 300));
  function haptic(kind) {
    if (!hapticOn) return;
    try {
      const w = window.Telegram && window.Telegram.WebApp, h = w && w.HapticFeedback;
      if (h) { if (kind === 'tick') h.selectionChanged(); else if (kind === 'success') h.notificationOccurred('success'); else if (kind === 'error') h.notificationOccurred('error'); else h.impactOccurred(kind || 'light'); }
      else if (navigator.vibrate) navigator.vibrate(kind === 'tick' ? 6 : kind === 'success' ? [30, 40, 60] : kind === 'error' ? [60, 40, 60] : kind === 'heavy' ? 40 : 14);
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /*  State                                                              */
  /* ------------------------------------------------------------------ */
  let balance = C.startBalance, dispBalance = balance;
  let betIdx = Math.max(0, C.bets.indexOf(C.defaultBet)), bet = C.bets[betIdx];
  let busy = false, stopping = false, result = null, modalEl = null;
  const auto = { on: false, left: 0 };
  const store = (() => { const K = 'bookofdunes.stats.v1'; let s = { spins: 0, won: 0, best: 0 }; try { Object.assign(s, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) {} return { s, save() { try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} } }; })();

  function renderBalance() { $('#balance').textContent = fmt(dispBalance); }
  function renderBet() {
    if (typeof renderJp === 'function') renderJp();
    $('#betVal').textContent = fmt(bet);
    $('#betMinus').disabled = busy || betIdx === 0; $('#betPlus').disabled = busy || betIdx === C.bets.length - 1;
    $$('.chip').forEach(c => c.classList.toggle('sel', +c.dataset.v === bet));
    const b = $('.betBox'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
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
  const bag = []; C.symbols.forEach(s => { for (let i = 0; i < s.w; i++) bag.push(s.id); });
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; };
  const reels = [];
  const imgCache = {};
  C.symbols.forEach(s => { const im = new Image(); im.src = s.img; imgCache[s.id] = im; });
  ['cleo', 'falcon', 'title', 'chest', 'crest'].forEach(n => { new Image().src = 'assets/img/' + n + '.png'; });

  function buildReels() {
    const root = $('#reels'); root.innerHTML = '';
    for (let c = 0; c < C.cols; c++) {
      const el = document.createElement('div'); el.className = 'reel';
      const strip = document.createElement('div'); strip.className = 'strip'; el.appendChild(strip);
      const r = { c, el, strip, p: 0, v: 0, mode: 'idle', ov: {}, seed: c * 7 + 3, cells: [] };
      for (let k = 0; k < 5; k++) { const ce = document.createElement('div'); ce.className = 'cell'; const im = document.createElement('img'); im.alt = ''; im.draggable = false; ce.appendChild(im); strip.appendChild(ce); r.cells.push({ el: ce, img: im, i: null }); }
      root.appendChild(el); reels.push(r);
      const col = Array.from({ length: C.rows }, () => bag[(Math.random() * bag.length) | 0]);
      setGrid(r, 0, col);
    }
  }
  function symAt(r, i) { return r.ov[i] || bag[hash(i * 7919 + r.seed * 104729) % bag.length]; }
  function setGrid(r, p, col) { r.ov[p] = col[2]; r.ov[p + 1] = col[1]; r.ov[p + 2] = col[0]; }
  function measure() {
    const w = $('#reelWin'); if (!w) return;
    CH = w.clientHeight / C.rows; CWpx = w.clientWidth / C.cols;
    reels.forEach(r => r.cells.forEach(c => { c.el.style.height = CH + 'px'; c.i = null; }));
    reels.forEach(renderReel);
    const sv = $('#lineSvg'); sv.setAttribute('viewBox', `0 0 ${w.clientWidth} ${w.clientHeight}`);
  }
  function renderReel(r) {
    const base = Math.floor(r.p);
    for (let k = -1; k <= 3; k++) {
      const i = base + k, cell = r.cells[((i % 5) + 5) % 5];
      if (cell.i !== i) { cell.i = i; const s = symAt(r, i); cell.el.dataset.s = s; cell.img.src = imgCache[s].src; cell.el.classList.remove('win', 'dim'); }
      cell.el.style.transform = 'translateY(' + (((r.p - i) + 2) * CH).toFixed(2) + 'px)';
    }
  }
  const easeBack = k => { const c1 = .9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  const VMAX = 30;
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
  function cellEl(c, row) { const r = reels[c], idx = r.pEnd + 2 - row; return r.cells[((idx % 5) + 5) % 5].el; }
  function clearWinFx() {
    clearInterval(cycleTimer); cycleTimer = null;
    $$('.cell.win,.cell.dim').forEach(e => e.classList.remove('win', 'dim'));
    $('#lineSvg').innerHTML = ''; const b = $('#winBanner'); b.classList.remove('show'); b.innerHTML = '';
    $$('.jp.hit').forEach(e => e.classList.remove('hit'));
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
    const hasBook = res.wins.some(w => w.tag === 'scatter');
    showWins(res.wins); startCycle(res.wins);
    Sfx.win(ratio >= 15 ? 2 : ratio >= 5 ? 1 : 0); haptic('success');
    const span = document.createElement('span'); span.textContent = '0.00';
    banner(hasBook && res.wins.length === 1 ? 'BOOK BONUS ' : 'WIN '); $('#winBanner span').append(span, ' ', ...(() => { const n = document.createElement('span'); n.className = 'nc'; n.textContent = C.currency; return [n]; })());
    countUp(span, win, 900 + Math.min(1500, ratio * 40));
    FX.coinBurst(cx, cy + 40, 10 + Math.min(30, Math.round(ratio * 2)), 1);
    FX.sparkBurst(cx, cy, 20, '#ffe56a');
    tweenBalance(balance, 900);
    if (res.jackpot) { await jackpotModal(res.jackpot, C.jackpots[res.jackpot]); return; }
    if (ratio >= 15) { await bigWinModal(win, ratio); } else { await sleep(ratio >= 5 ? 1800 : 1200); }
  }

  function bigWinModal(win, ratio) {
    return new Promise(resolve => {
      const title = ratio >= 100 ? 'EPIC WIN!' : ratio >= 50 ? 'MEGA WIN!' : 'BIG WIN!';
      const m = openModal(`<div class="rays2"></div><div class="winCard"><img class="winBook" src="assets/img/sym_book.png" alt=""><div class="winTitle">${title}</div><div class="winAmt"><span id="bwNum">0.00</span> ${NCs}</div><div class="hint">Tap to continue</div></div>`, { cls: 'winModal', plain: true, noBackdropClose: true });
      Sfx.big(); haptic('heavy');
      FX.fountain(innerWidth / 2, innerHeight + 10, 1600 + (ratio >= 50 ? 1200 : 0), 1); FX.confetti(60); if (ratio >= 50) FX.coinRain(40);
      countUp($('#bwNum', m), win, 1800);
      ui.classList.add('shake'); setTimeout(() => ui.classList.remove('shake'), 600);
      let done = false; const end = () => { if (done) return; done = true; closeModal(); resolve(); };
      m.addEventListener('pointerdown', end); setTimeout(end, 4800);
    });
  }
  function jackpotModal(name, amount) {
    return new Promise(resolve => {
      const m = openModal(`<div class="rays2"></div><div class="winCard"><img class="winBook" src="assets/img/crest.png" alt="" style="width:340px"><div class="winTitle">${name} JACKPOT!</div><div class="winAmt"><span id="bwNum">0.00</span> ${NCs}</div><div class="hint">Tap to continue</div></div>`, { cls: 'winModal', plain: true, noBackdropClose: true });
      Sfx.big(); haptic('heavy'); FX.fountain(innerWidth / 2, innerHeight + 10, 3600, 1.1); FX.confetti(90); FX.coinRain(60);
      countUp($('#bwNum', m), amount, 2400);
      const jp = $('.jp[data-k="' + name + '"]'); jp && jp.classList.add('hit');
      let done = false; const end = () => { if (done) return; done = true; closeModal(); resolve(); };
      m.addEventListener('pointerdown', end); setTimeout(end, 6500);
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Spin flow                                                          */
  /* ------------------------------------------------------------------ */
  function setSpinUI(b, label) {
    $('#spinBtn').classList.toggle('busy', b); $('#spinLbl').textContent = label || 'Spin';
    $$('.chip').forEach(c => c.style.pointerEvents = b ? 'none' : ''); $('#maxBtn').style.pointerEvents = b ? 'none' : '';
    $('#betMinus').disabled = b || betIdx === 0; $('#betPlus').disabled = b || betIdx === C.bets.length - 1;
  }
  function insufficient() {
    const w = $('#wallet'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
    toast('Not enough ' + C.currency + ' — lower your bet or deposit'); Sfx.error(); haptic('error'); stopAuto();
  }
  function quickStop() {
    if (!result || stopping) return; stopping = true;
    reels.forEach((r, i) => { if (r.mode === 'spin') setTimeout(() => beginStop(i), i * 70); });
    $('#spinLbl').textContent = 'Spin';
  }

  async function runReels(grid) {
    stoppedCount = 0; result = { grid }; stopping = false;
    reels.forEach((r, i) => setTimeout(() => { r.mode = 'spin'; r.v = 0; }, i * 70));
    await new Promise(resolve => { onAllStopped = resolve; reels.forEach((r, i) => setTimeout(() => { if (!stopping) beginStop(i); }, 800 + i * 300)); });
  }
  async function playFree(res) {
    clearWinFx(); banner('FREE SPINS ×' + res.freeSpins.length); try { Sfx.bonus(); } catch (e) {} haptic('success');
    if (res.wins.length) showWins(res.wins);
    await sleep(1600);
    let run = 0, last = [];
    for (let i = 0; i < res.freeSpins.length; i++) {
      const f = res.freeSpins[i]; clearWinFx();
      $('#spinLbl').textContent = 'Free ' + (i + 1) + '/' + res.freeSpins.length;
      await runReels(f.grid);
      if (f.wins.length) { run += f.win; showWins(f.wins); banner('WIN ' + fmt(run) + ' ' + C.currency); Sfx.win(0); haptic('light'); await sleep(1300); } else await sleep(450);
      last = f.wins;
    }
    clearWinFx(); return Object.assign({}, res, { wins: last });
  }

  async function doSpin(fromAuto) {
    if (busy) { quickStop(); return; }
    if (modalEl) return;
    Sfx.unlock();
    if (bet > balance) { insufficient(); return; }
    if (fromAuto === true) { auto.left--; updateAutoUI(); }
    busy = true; stopping = false; result = null; stoppedCount = 0; clearWinFx(); closeAutoMenu();
    setSpinUI(true, 'Stop'); haptic('medium'); Sfx.reelStart();
    dispBalance = balance - bet; renderBalance(); const w = $('#wallet'); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump');
    const t0 = performance.now();
    reels.forEach((r, i) => setTimeout(() => { r.mode = 'spin'; r.v = 0; }, i * 70));
    let res;
    try { res = await AD().spin(bet); }
    catch (e) {
      reels.forEach(r => { r.mode = 'idle'; r.strip.style.filter = ''; r.p = Math.round(r.p); renderReel(r); });
      busy = false; setSpinUI(false); dispBalance = balance; renderBalance();
      if (e && e.message === 'insufficient') insufficient(); else toast('Connection error — please try again'); return;
    }
    result = res; balance = res.balance;
    store.s.spins++; store.s.won += res.win; store.s.best = Math.max(store.s.best, res.win); store.save();
    await new Promise(resolve => { onAllStopped = resolve; const wait = Math.max(0, 900 - (performance.now() - t0)); reels.forEach((r, i) => setTimeout(() => { if (!stopping) beginStop(i); }, wait + i * 340)); });
    setSpinUI(true, 'Spin');
    if (res.freeSpins && res.freeSpins.length) res = await playFree(res);
    if (res.win > 0) {
      addWinner(res.win >= bet * 3 ? 'You' : null, res.win, true);
      await celebrate(res);
    } else { dispBalance = balance; tweenBalance(balance, 300); await sleep(250); }
    busy = false; stopping = false; setSpinUI(false); renderBet();
    if (auto.on) { if (auto.left > 0 && bet <= balance && !res.jackpot) setTimeout(() => { if (auto.on && !busy && !modalEl) doSpin(true); }, 700); else stopAuto(); }
  }
  $('#spinBtn').addEventListener('click', () => doSpin());
  document.addEventListener('keydown', e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !/BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); doSpin(); } });

  /* ------------------------------------------------------------------ */
  /*  Bet / chips / auto                                                 */
  /* ------------------------------------------------------------------ */
  const chipLeft = [466, 590, 714, 835, 956];
  $('#chips').innerHTML = C.chips.map((v, i) => `<button class="chip c${v}" data-v="${v}" style="left:${chipLeft[i]}px" aria-label="Bet ${v}"><span>${v}</span></button>`).join('');
  function setBet(v) { if (busy) return; const i = C.bets.indexOf(v); bet = v; betIdx = i >= 0 ? i : betIdx; renderBet(); }
  $$('.chip').forEach(c => c.addEventListener('click', () => { Sfx.unlock(); Sfx.plus(); haptic('tick'); setBet(+c.dataset.v); }));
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
  function updateAutoUI() { $('#autoBtn').classList.toggle('on', auto.on); $('#autoLbl').textContent = auto.on ? 'Stop ' + auto.left : 'Auto Play'; }
  function stopAuto() { auto.on = false; auto.left = 0; updateAutoUI(); }
  $('#autoBtn').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); if (auto.on) { stopAuto(); return; } autoMenu.classList.toggle('show'); });
  $$('#autoMenu button').forEach(b => b.addEventListener('click', () => { Sfx.click(); closeAutoMenu(); auto.on = true; auto.left = +b.dataset.n; updateAutoUI(); if (!busy) doSpin(true); }));
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#autoMenu,#autoBtn')) closeAutoMenu(); });

  /* ------------------------------------------------------------------ */
  /*  Jackpots, winners feed                                             */
  /* ------------------------------------------------------------------ */
  /* real "max win" panel: top prizes of the server pay table (x bet), no fake progressive jackpots */
  const JP = (function () {
    const t = C.table; if (!t) return [];
    const arr = [{ n: '5 BOOKS', m: +t.scatter['5'] }];
    ['e', 'd', 'c', 'b'].forEach(k => arr.push({ n: '5 ' + C.tierName[k], m: t.pay[k]['5'] / 10 }));
    arr.sort((a, b) => b.m - a.m); return arr.slice(0, 4);
  })();
  function renderJp() {
    const ks = ['GRAND', 'MAJOR', 'MINOR', 'MINI'];
    $$('.jp').forEach(e => { const j = JP[ks.indexOf(e.dataset.k)]; if (!j) return; $('b', e).textContent = j.n; $('.num', e).textContent = fmt(j.m * bet); });
  }
  renderJp();

  const names = ['Player123', 'LuckyFan', 'Dreamer', 'Winner77', 'SafariPro', 'Habesha_K', 'Tigist77', 'Dagi_Pro', 'Nati_K', 'Selam_B', 'Biruk_X', 'Meron_K', 'Yoni_G', 'Liya07', 'Eyob_77', 'Hana2020'];
  const winData = [], mine = [];
  function renderWinners(first) {
    $('#winList').innerHTML = winData.slice(0, 5).map((w, i) => `<li class="${w[3] ? 'me' : ''}" ${i === 0 && first ? '' : 'style="animation:none"'}><span class="av"><img src="assets/img/av${w[2]}.png" alt=""></span><span class="tx"><b class="nm">${w[0]}</b><span class="amt">${fmt(w[1])} ${NCs}</span></span></li>`).join('');
  }
  function addWinner(name, amount, me) { if (!me) return; mine.unshift(['You', amount, 1, true]); mine.length = Math.min(mine.length, 3); winData.unshift(['You', amount, 1, true]); winData.length = Math.min(winData.length, 8); renderWinners(true); }
  function loadRecent() { const a = AD(); if (!a.recent) return; a.recent().then(l => { winData.length = 0; mine.concat(l.slice(0, 8).map(x => [x.name, x.amount, 1 + ((String(x.name).charCodeAt(0) || 0) % 5), false])).forEach(w => winData.push(w)); renderWinners(false); }).catch(() => {}); }
  renderWinners(false);
  loadRecent(); setInterval(() => { if (!document.hidden) loadRecent(); }, 30000);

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

  function infoModal() {
    const t = C.table; if (!t) return;
    const rows = ['e', 'd', 'c', 'b', 'a'].map(k => { const id = C.tierSym[k], p = t.pay[k]; return `<div class="prow"><img class="sy" src="${SYM[id].img}" alt=""><div class="grow">${C.tierName[k]}<small>3× ${fmt(p['3'] / 10)} · 4× ${fmt(p['4'] / 10)} · 5× ${fmt(p['5'] / 10)} (× bet)</small></div></div>`; }).join('');
    openModal(card('Game Info', `<p class="center muted" style="margin:0 0 12px">5 reels · 3 rows · 10 paylines. Match 3 or more from the left. Prizes are multiples of your total bet.</p>
      <div class="prow"><img class="sy" src="${SYM.book.img}" alt=""><div class="grow">Book — Scatter<small>3 / 4 / 5 books anywhere pay ${fmt0(t.scatter['3'])}× / ${fmt0(t.scatter['4'])}× / ${fmt0(t.scatter['5'])}× and 3+ give ${t.free_spins} FREE SPINS (wins ×${t.fs_mult})</small></div></div>
      <div class="prow"><img class="sy" src="${SYM.cat.img}" alt=""><div class="grow">Cat — Wild<small>Substitutes for every symbol except the Book, on reels 2–4</small></div></div>${rows}
      <p class="center muted" style="font-size:.8em;margin:10px 0 0">All results are decided by the server. 18+ · Play responsibly.</p>`));
  }
  function rankingModal() {
    const base = names.slice(0, 10).map((n, i) => ({ n, v: 58700 - i * 4300 + Math.round(Math.random() * 900), a: 1 + (i % 5) }));
    const draw = k => base.map((p, i) => `<div class="prow"><span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><span class="av"><img src="assets/img/av${p.a}.png" alt=""></span><div class="grow">${p.n}</div><span class="v">${fmt0(p.v * k)}</span></div>`).join('');
    const m = openModal(card('Ranking', `<div class="tabs"><button class="on" data-k="1">Today</button><button data-k="3.4">Week</button><button data-k="11">Month</button></div><div id="rkList">${draw(1)}</div>`));
    $$('.tabs button', m).forEach(b => b.onclick = () => { $$('.tabs button', m).forEach(x => x.classList.remove('on')); b.classList.add('on'); $('#rkList', m).innerHTML = draw(+b.dataset.k); Sfx.click(); });
  }
  function bonusReady() { const a = AD(); return !a.bonusReadyAt || Date.now() >= a.bonusReadyAt(); }
  function updateBonusDot() { $('#bonusDot').classList.toggle('off', !bonusReady()); }
  updateBonusDot(); setInterval(updateBonusDot, 30000);
  function bonusModal() {
    const left = () => { const ms = Math.max(0, (AD().bonusReadyAt ? AD().bonusReadyAt() : 0) - Date.now()); return [Math.floor(ms / 36e5), Math.floor(ms % 36e5 / 6e4), Math.floor(ms % 6e4 / 1e3)].map(v => String(v).padStart(2, '0')).join(':'); };
    const m = openModal(card('Bonuses', `<div class="prow">${icn('gift')}<div class="grow">Daily bonus<small>Come back every day</small></div><button class="pill2" id="claimBtn">Claim 50</button></div>
      <div class="prow">${icn('star')}<div class="grow">Invite a friend<small>Earn 100 ${C.currency} per friend</small></div><button class="pill2 blue" data-task="invite">Invite</button></div>`));
    const btn = $('#claimBtn', m); const refresh = () => { const ok = bonusReady(); btn.disabled = !ok; btn.textContent = ok ? 'Claim 50' : left(); };
    refresh(); const iv = setInterval(() => { if (!m.isConnected) clearInterval(iv); else refresh(); }, 1000);
    btn.onclick = async () => { try { const r = await AD().claimBonus(); Sfx.bonus(); haptic('success'); balance = r.balance; const b = btn.getBoundingClientRect(); FX.coinBurst(b.left + b.width / 2, b.top, 18, .8); tweenBalance(balance, 700); refresh(); updateBonusDot(); toast('+' + fmt0(r.amount) + ' ' + C.currency + ' daily bonus!'); } catch (e) { toast('Bonus not ready yet'); Sfx.error(); } };
    $$('[data-task]', m).forEach(b => b.onclick = () => { Sfx.click(); const url = 'https://t.me/share/url?url=' + encodeURIComponent(location.href) + '&text=' + encodeURIComponent('Play Book of Dunes with me!'); const w = window.Telegram && window.Telegram.WebApp; try { if (w && w.openTelegramLink) { w.openTelegramLink(url); return; } } catch (e) {} toast('Connect this task to your backend'); });
  }
  function walletModal() {
    const a = AD();
    const m = openModal(card('Wallet', `<div class="center"><div class="gold" style="font-size:64px;line-height:1.1">${fmt(balance)} ${NCs}</div><p class="muted">Available balance</p><div style="display:flex;gap:16px;justify-content:center;margin-top:12px"><button class="pill2" id="depBtn">Deposit / Withdraw</button></div></div>`));
    $('#depBtn', m).onclick = () => { if (a.openWallet) a.openWallet(); };
  }

  /* ------------------------------------------------------------------ */
  /*  Top buttons, drawer                                                */
  /* ------------------------------------------------------------------ */
  const drawer = $('#drawer'), scrim = $('#scrim'), menuBtn = $('#btnMenu');
  function hideMenus() { drawer.classList.remove('show'); scrim.classList.remove('show'); menuBtn.classList.remove('open'); }
  function syncSound() { $('#soundLbl').textContent = soundOn ? 'Sound' : 'Muted'; $('#soundIco').innerHTML = `<use href="#ic-${soundOn ? 'speaker' : 'mute'}" width="100%" height="100%"/>`; $('#swSound').classList.toggle('on', soundOn); $('#swHaptic').classList.toggle('on', hapticOn); }
  function toggleSound() { soundOn = !soundOn; Sfx.setEnabled(soundOn); if (soundOn) { Sfx.unlock(); Sfx.click(); } syncSound(); }
  syncSound();
  $('#btnSound').addEventListener('click', () => { Sfx.unlock(); toggleSound(); });
  $('#btnRank').addEventListener('click', () => { Sfx.unlock(); rankingModal(); });
  $('#btnBonus').addEventListener('click', () => { Sfx.unlock(); bonusModal(); });
  $('#wallet').addEventListener('click', () => { Sfx.unlock(); walletModal(); });
  menuBtn.addEventListener('click', () => { Sfx.unlock(); Sfx.click(); const open = !drawer.classList.contains('show'); hideMenus(); if (open) { drawer.classList.add('show'); scrim.classList.add('show'); menuBtn.classList.add('open'); } });
  scrim.addEventListener('click', hideMenus);
  $$('#drawer button').forEach(b => b.addEventListener('click', async () => {
    const a = b.dataset.act; Sfx.click();
    if (a === 'sound') toggleSound();
    else if (a === 'haptic') { hapticOn = !hapticOn; try { localStorage.setItem('bookofdunes.haptic', hapticOn ? '1' : '0'); } catch (e) {} haptic('light'); syncSound(); }
    else if (a === 'fullscreen') { hideMenus(); try { const w = window.Telegram && window.Telegram.WebApp; if (w && w.requestFullscreen) w.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not available'); } }
    else if (a === 'paytable') { hideMenus(); infoModal(); }
    else if (a === 'lobby') { if (AD().exit) AD().exit(); }
    else if (a === 'reset') { hideMenus(); const r = await AD().reset(); balance = r.balance; tweenBalance(balance, 600); store.s.spins = store.s.won = store.s.best = 0; store.save(); updateBonusDot(); toast('Demo balance reset'); }
  }));

  /* ------------------------------------------------------------------ */
  /*  Boot + ambient                                                     */
  /* ------------------------------------------------------------------ */
  AD().getBalance().then(r => { balance = dispBalance = r.balance; renderBalance(); }).catch(renderBalance);
  renderBalance(); renderBet(); updateAutoUI();
  setInterval(() => {
    if (document.hidden) return;
    const pick = sel => { const e = $(sel); return e && e.getBoundingClientRect(); };
    const t = pick('#title'); if (t && t.width) FX.sparkle(t.left + Math.random() * t.width, t.top + Math.random() * t.height * .8, '#fff6b0');
    if (Math.random() > .5) { const c = pick('.cleo'); if (c && c.width) FX.sparkle(c.left + c.width * (.25 + Math.random() * .4), c.top + c.height * (.2 + Math.random() * .5), '#ffffff'); }
    if (Math.random() > .6) { const c = pick('.chest'); if (c && c.width) FX.sparkle(c.left + c.width * Math.random(), c.top + c.height * (.2 + Math.random() * .6), '#fff3a0'); }
    if (!busy && Math.random() > .5) { const f = pick('#frame'); if (f && f.width) FX.sparkle(f.left + Math.random() * f.width, f.top + (Math.random() > .5 ? 0 : f.height), '#ffe9a0'); }
  }, 380);

  ['#btnRank', '#btnBonus'].forEach(q => { const e = $(q); if (e) e.style.display = 'none'; });   // no real backend for these in Tolo Birr
  window.BookOfDunes = { spin: () => doSpin(), layout, state: () => ({ balance, bet, busy, auto: auto.on }) };
})();
