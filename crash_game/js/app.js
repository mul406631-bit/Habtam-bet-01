/* Crash (Tolo Birr) — UI + canvas game renderer. Visual layer only: all outcomes, balances and bets come from the server via window.CrashAdapter (adapter.js). */
(() => {
  'use strict';
  const C = window.CRASH_CONFIG, AD = () => window.CrashAdapter;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const fmt = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fx = n => Number(n).toFixed(2) + 'x';
  const stage = $('#stage'), ui = $('#ui');

  /* ---------------- state ---------------- */
  const S = { phase: 'waiting', roundId: 0, startedAt: 0, endsAt: 0, waitTotal: 15000, k: .12, bet: C.defaultBet, myBet: null, queued: false, auto: { on: true, val: C.defaultAuto }, balance: 0, shown: 0, mult: 1, crashMult: 1, history: [], myBets: [], cashPt: null, hapticOn: true };
  try { S.hapticOn = localStorage.getItem('crash.haptic') !== '0'; } catch (e) {}
  let port = false, scale = 1;

  /* ---------------- telegram ---------------- */
  let tg = null; try { tg = (window.Telegram && window.Telegram.WebApp) || (window.parent && window.parent.Telegram && window.parent.Telegram.WebApp) || null; } catch (e) {}
  function tgInit() {
    if (!tg) return;
        const safe = () => { try { const a = (tg.contentSafeAreaInset || {}), b = (tg.safeAreaInset || {}); document.documentElement.style.setProperty('--sat', ((a.top || 0) + (b.top || 0)) + 'px'); document.documentElement.style.setProperty('--sab', (b.bottom || 0) + 'px'); layout(); } catch (e) {} };
    try { tg.onEvent && (tg.onEvent('safeAreaChanged', safe), tg.onEvent('contentSafeAreaChanged', safe), tg.onEvent('viewportChanged', layout)); } catch (e) {}
    safe();
  }
  const haptic = k => { if (!S.hapticOn || !tg || !tg.HapticFeedback) return; try { const h = tg.HapticFeedback; if (k === 'success') h.notificationOccurred('success'); else if (k === 'error') h.notificationOccurred('error'); else if (k === 'tick') h.selectionChanged(); else h.impactOccurred(k || 'light'); } catch (e) {} };

  /* ---------------- layout ---------------- */
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    port = vw / vh < 1.05; stage.className = port ? 'port' : 'land';
    let w, h, tx = 0, ty = 0;
    if (port) { scale = vw / 540; w = 540; h = vh / scale; }
    else { scale = Math.min(vw / 1056, vh / 674); w = 1056; h = 674; tx = (vw - w * scale) / 2; ty = (vh - h * scale) / 2; }
    stage.style.width = w + 'px'; stage.style.height = h + 'px'; stage.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
    Game.resize();
  }
  addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 120));

  /* ---------------- helpers ---------------- */
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toastRoot').appendChild(t); setTimeout(() => t.remove(), 2700); }
  function shakeUI() { ui.classList.remove('shake'); void ui.offsetWidth; ui.classList.add('shake'); }
  function popText(txt, xf, yf) { const p = document.createElement('div'); p.className = 'pop'; p.textContent = txt; const g = $('#game'); p.style.left = xf * g.offsetWidth + 'px'; p.style.top = yf * g.offsetHeight + 'px'; $('#popRoot').appendChild(p); setTimeout(() => p.remove(), 1700); }
  function renderBalance() { $('#balance').textContent = fmt(S.shown); }
  function tweenBalance(to, ms = 600) { const from = S.shown, t0 = performance.now(); S.balance = to; const f = n => { const u = Math.min(1, (n - t0) / ms); S.shown = from + (to - from) * (1 - Math.pow(1 - u, 3)); renderBalance(); if (u < 1) requestAnimationFrame(f); else { S.shown = to; renderBalance(); } }; requestAnimationFrame(f); }
  function bump() { const w = $('#wallet'); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump'); }

  /* ---------------- recent bets ---------------- */
  const USER = '<svg viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="4.5"/><path d="M2 23c0-6 4-9 10-9s10 3 10 9z"/></svg>';
  function addRecent(name, m, me) {
    const ul = $('#recList'), li = document.createElement('li'); if (me) li.className = 'me';
    li.innerHTML = `${USER}<span class="n">${name}</span><span class="m ${m >= 10 ? 'vhi' : m >= 3 ? 'hi' : ''}">${fx(m)}</span>`;
    ul.prepend(li); while (ul.children.length > 5) ul.lastChild.remove();
  }

  /* ---------------- bet controls ---------------- */
  const betIdx = () => { let b = 0; C.bets.forEach((v, i) => { if (v <= S.bet) b = i; }); return b; };
  const locked = () => !!S.myBet && !S.myBet.cashed && S.phase !== 'crashed' || S.queued || (S.phase === 'waiting' && !!S.myBet);
  function renderBet() {
    $('#betVal').textContent = fmt(S.bet);
    const lk = locked(); $('#betMinus').disabled = lk || S.bet <= C.minBet; $('#betPlus').disabled = lk || S.bet >= C.maxBet; $('#betBox').disabled = lk;
    renderCta();
  }
  function setBet(v) { S.bet = Math.max(C.minBet, Math.min(C.maxBet, Math.round(v * 100) / 100)); const b = $('#betVal'); b.style.transform = 'scale(1.12)'; setTimeout(() => b.style.transform = '', 120); renderBet(); }
  $('#betMinus').onclick = () => { Sfx.click(); haptic('tick'); const i = betIdx(); setBet(S.bet > C.bets[i] ? C.bets[i] : C.bets[Math.max(0, i - 1)]); };
  $('#betPlus').onclick = () => { Sfx.click(); haptic('tick'); const i = betIdx(); setBet(C.bets[Math.min(C.bets.length - 1, i + 1)]); };
  $('#betBox').onclick = () => {
    Sfx.click();
    const m = openModal(`<h2 class="goldT">Bet Amount</h2><div class="body"><input id="betInp" class="inp" type="number" inputmode="decimal" min="${C.minBet}" max="${C.maxBet}" value="${S.bet}"><div class="row2 mt">${C.bets.map(b => `<button class="pill2 blue" data-b="${b}" style="height:44px;padding:0 16px;font-size:18px">${b}</button>`).join('')}</div><div class="center mt"><button class="pill2" id="betOk">Set bet</button></div><p class="center muted">Min ${fmt(C.minBet)} · Max ${fmt(C.maxBet)} ${C.currency}</p></div>`);
    $$('[data-b]', m).forEach(b => b.onclick = () => { $('#betInp', m).value = b.dataset.b; Sfx.click(); });
    $('#betOk', m).onclick = () => { const v = parseFloat($('#betInp', m).value); if (!(v >= C.minBet)) { toast('Minimum bet is ' + fmt(C.minBet)); Sfx.error(); return; } setBet(v); closeModal(); };
  };

  /* ---------------- auto cashout ---------------- */
  function renderAuto() { $('#autoNum').textContent = fx(S.auto.val); $('#autoSw').classList.toggle('on', S.auto.on); $('#autoPanel').classList.toggle('off', !S.auto.on); }
  function pushAuto() { if (S.myBet && !S.myBet.cashed) toast('Auto cashout applies from your next bet'); }
  $('#autoSw').onclick = () => { Sfx.click(); haptic('light'); S.auto.on = !S.auto.on; renderAuto(); pushAuto(); };
  function buildAutoMenu() {
    const m = $('#autoMenu');
    m.innerHTML = `<div class="opts">${C.autoOptions.map(v => `<button data-v="${v}" class="${v === S.auto.val ? 'sel' : ''}">${v}x</button>`).join('')}</div><div class="cust"><input id="autoInp" type="number" inputmode="decimal" step="0.1" min="1.01" placeholder="Custom"><button id="autoSet" style="width:70px">Set</button></div>`;
    $$('[data-v]', m).forEach(b => b.onclick = () => { S.auto.val = +b.dataset.v; S.auto.on = true; renderAuto(); pushAuto(); Sfx.click(); hideMenus(); });
    $('#autoSet', m).onclick = () => { const v = parseFloat($('#autoInp', m).value); if (!(v > 1)) { toast('Enter a value above 1.00x'); Sfx.error(); return; } S.auto.val = Math.min(C.maxAuto || 100, Math.round(v * 100) / 100); S.auto.on = true; renderAuto(); pushAuto(); Sfx.click(); hideMenus(); };
  }
  $('#autoVal').onclick = () => { Sfx.click(); const m = $('#autoMenu'); if (m.classList.contains('show')) hideMenus(); else { buildAutoMenu(); m.classList.add('show'); } };
  function hideMenus() { $('#autoMenu').classList.remove('show'); }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#autoPanel')) hideMenus(); });

  /* ---------------- main CTA ---------------- */
  function ctaState() {
    const p = S.phase, mb = S.myBet;
    if (p === 'waiting') return mb ? ['cancel', 'Cancel Bet', fmt(mb.amount) + ' ' + C.currency] : S.queued ? ['cancel', 'Cancel Bet', 'Queued'] : ['', 'Place Bet', fmt(S.bet) + ' ' + C.currency];
    if (p === 'flying') { if (mb && !mb.cashed) return ['fly', 'Cash Out', fmt(mb.amount * S.mult) + ' ' + C.currency]; if (mb && mb.cashed) return ['won', 'Cashed Out', '+' + fmt(mb.win) + ' ' + C.currency]; return S.queued ? ['cancel', 'Queued', 'Tap to cancel'] : ['', 'Bet Next Round', fmt(S.bet) + ' ' + C.currency]; }
    if (mb && mb.cashed) return ['won', 'Cashed Out', '+' + fmt(mb.win) + ' ' + C.currency];
    return S.queued ? ['cancel', 'Queued', 'Tap to cancel'] : ['', 'Bet Next Round', fmt(S.bet) + ' ' + C.currency];
  }
  let lastCta = '';
  function renderCta(force) {
    const [cls, t, a] = ctaState(), key = cls + t + a;
    if (!force && key === lastCta) return; lastCta = key;
    const b = $('#cta'); b.className = 'cta ' + cls; $('#ctaT').textContent = t; $('#ctaA').textContent = a;
  }
  $('#cta').onclick = async () => {
    Sfx.unlock(); const p = S.phase, mb = S.myBet;
    try {
      if (p === 'flying' && mb && !mb.cashed) { await AD().cashOut(); return; }
      if (S.queued || (p === 'waiting' && mb)) { const r = await AD().cancelBet(); S.queued = false; S.myBet = null; Sfx.cancel(); haptic('light'); tweenBalance(r.balance, 300); renderBet(); return; }
      if (mb && mb.cashed) return;
      if (S.bet > S.balance) { toast('Insufficient balance'); Sfx.error(); haptic('error'); $('#wallet').classList.add('bump'); return; }
      const r = await AD().placeBet(S.bet, S.auto.on ? S.auto.val : null);
      Sfx.bet(); haptic('medium');
      if (r.status === 'placed') { S.myBet = { amount: S.bet, auto: S.auto.on ? S.auto.val : null, cashed: false }; tweenBalance(r.balance, 400); bump(); toast('Bet placed: ' + fmt(S.bet) + ' ' + C.currency); }
      else { S.queued = true; toast('Bet queued for the next round'); }
      renderBet();
    } catch (e) { Sfx.error(); haptic('error'); toast(e.message === 'insufficient' ? 'Insufficient balance' : e.message === 'crashed' ? 'Too late — crashed!' : (e && e.message && e.message.length < 90 ? e.message : 'Action not available')); }
  };

  /* ---------------- adapter events ---------------- */
  function bindAdapter() {
    const A = AD();
    A.on('phase', d => {
      S.phase = d.phase; S.roundId = d.roundId;
      if (d.phase === 'waiting') { S.endsAt = d.endsAt; S.waitTotal = d.total || 15000; S.myBet = null; S.cashPt = null; S.mult = 1; Sfx.engineStop(); $('#mult').classList.add('hide'); $('#wait').classList.remove('hide'); Game.reset(); }
      else if (d.phase === 'flying') { S.startedAt = d.startedAt; S.k = d.k; $('#wait').classList.add('hide'); const m = $('#mult'); m.className = ''; $('#multLbl').textContent = ''; Sfx.launch(); Sfx.engineStart(); haptic('heavy'); Game.launch(); }
      else if (d.phase === 'crashed') {
        S.crashMult = d.multiplier; S.mult = d.multiplier; Sfx.engineStop(); Sfx.crash(); haptic('error'); shakeUI(); Game.explode();
        const m = $('#mult'); m.className = 'crashed'; $('#multLbl').textContent = 'Crashed'; $('#multVal').textContent = fx(d.multiplier);
        S.history.push(d.multiplier); if (S.history.length > 60) S.history.shift();
      }
      renderBet();
    });
    A.on('bet', d => { S.myBet = { amount: d.amount, auto: d.auto, cashed: false }; S.queued = false; tweenBalance(d.balance, 300); toast('Bet placed'); renderBet(); });
    A.on('cashed', d => {
      if (S.myBet) { S.myBet.cashed = true; S.myBet.win = d.win; S.myBet.mult = d.multiplier; }
      S.cashPt = { t: (Date.now() - S.startedAt) / 1000, m: d.multiplier };
      S.myBets.unshift({ round: S.roundId, bet: d.amount, mult: d.multiplier, win: d.win, ts: Date.now() });
      Sfx.cash(); haptic('success'); tweenBalance(d.balance, 700); bump(); $('#mult').classList.add('cashed'); $('#multLbl').textContent = d.auto ? 'Auto cashed' : 'Cashed out';
      popText('+' + fmt(d.win) + ' ' + C.currency, .5, .42); Game.coins(); addRecent('You', d.multiplier, true); renderBet();
    });
    A.on('lost', d => { S.myBets.unshift({ round: S.roundId, bet: d.amount, mult: 0, win: 0, ts: Date.now() }); });
    A.on('balance', d => { tweenBalance(d.balance, 400); });
    A.on('recent', d => addRecent(d.name, d.mult));
    A.on('online', d => { $('#onlineN').textContent = d.count; });
  }

  /* ---------------- modals ---------------- */
  function openModal(html, cls) {
    closeModal(); const m = document.createElement('div'); m.className = 'modal ' + (cls || '');
    m.innerHTML = `<div class="card panel">${html}<button class="xBtn" aria-label="Close">×</button></div>`;
    $('#modalRoot').appendChild(m); $('.xBtn', m).onclick = () => { Sfx.click(); closeModal(); }; m.addEventListener('pointerdown', e => { if (e.target === m) closeModal(); }); return m;
  }
  function closeModal() { $$('#modalRoot .modal').forEach(m => m.remove()); setTab('home'); }
  function setTab(t) { $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); }
  const chip = v => `<span class="cp ${v >= 10 ? 'g10' : v >= 2 ? 'g2' : ''}">${fx(v)}</span>`;
  function showHistory() { setTab('history'); openModal(`<h2 class="goldT">Round History</h2><div class="body"><p class="center muted" style="margin-top:0">Latest crash points (newest first)</p><div class="chips">${S.history.slice().reverse().map(chip).join('') || '<span class="muted">No rounds yet</span>'}</div></div>`); }
  function showMyBets() {
    setTab('bets');
    const rows = S.myBets.slice(0, 30).map(b => `<div class="prow"><div class="grow">Round #${b.round}<small>Bet ${fmt(b.bet)} ${C.currency} · ${new Date(b.ts).toLocaleTimeString()}</small></div><div class="v ${b.win ? 'g' : 'r'}">${b.win ? '+' + fmt(b.win) + ' @ ' + fx(b.mult) : 'Lost'}</div></div>`).join('');
    openModal(`<h2 class="goldT">My Bets</h2><div class="body">${rows || '<p class="center muted">No bets yet. Place your first bet!</p>'}</div>`);
  }
  function showStats() {
    const h = S.history.slice(-30), avg = h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0, mx = Math.max(2, ...h.map(v => Math.min(v, 20)));
    const won = S.myBets.filter(b => b.win).length, total = S.myBets.length;
    openModal(`<h2 class="goldT">Statistics</h2><div class="body"><div class="bars">${h.map(v => `<i class="${v >= 10 ? 'g10' : v >= 2 ? 'g2' : ''}" style="height:${Math.max(4, Math.min(v, 20) / mx * 100)}%" title="${fx(v)}"></i>`).join('')}</div><div class="prow mt"><div class="grow">Average crash (last ${h.length})</div><div class="v y">${fx(avg || 1)}</div></div><div class="prow"><div class="grow">Your bets / wins</div><div class="v">${total} / ${won}</div></div></div>`);
  }
  function showRewards() {
    setTab('rewards');
    const m = openModal(`<h2 class="goldT">Rewards</h2><div class="body"><div class="prow"><div class="grow">Leaderboard<small>Top players on Tolo Birr</small></div><button class="pill2 blue" id="lbBtn">Open</button></div><div class="prow"><div class="grow">Invite a friend<small>Your invite link and bonuses</small></div><button class="pill2 blue" id="invBtn">Open</button></div><p class="center muted">Daily rewards and bonuses are in the app menu.</p></div>`);
    $('#lbBtn', m).onclick = () => { Sfx.click(); AD().exit && AD().exit('leaderboard'); };
    $('#invBtn', m).onclick = () => { Sfx.click(); AD().exit && AD().exit('invite'); };
  }
  function showWallet() {
    setTab('wallet');
    const m = openModal(`<h2 class="goldT">Wallet</h2><div class="body center"><div style="font-size:44px;font-weight:900" class="y">${fmt(S.balance)} <small style="font-size:22px">${C.currency}</small></div><p class="muted">Available balance</p><div class="row2"><button class="pill2" id="depBtn">Deposit</button><button class="pill2 blue" id="wdBtn">Withdraw</button></div><p class="muted mt">Opens your Tolo Birr wallet.</p></div>`);
    $('#depBtn', m).onclick = () => { Sfx.click(); AD().openWallet && AD().openWallet(); }; $('#wdBtn', m).onclick = () => { Sfx.click(); AD().openWallet && AD().openWallet(); };
  }
  function showSettings() {
    const m = openModal(`<h2 class="goldT">Settings</h2><div class="body"><div class="prow"><div class="grow">Sound</div><i class="sw ${Sfx.on ? 'on' : ''}" data-s="sound"></i></div><div class="prow"><div class="grow">Vibration</div><i class="sw ${S.hapticOn ? 'on' : ''}" data-s="haptic"></i></div><div class="prow"><div class="grow">Auto cashout</div><i class="sw ${S.auto.on ? 'on' : ''}" data-s="auto"></i></div></div>`);
    $$('[data-s]', m).forEach(b => b.onclick = () => { const k = b.dataset.s; if (k === 'sound') { Sfx.set(!Sfx.on); b.classList.toggle('on', Sfx.on); syncSound(); } else if (k === 'haptic') { S.hapticOn = !S.hapticOn; try { localStorage.setItem('crash.haptic', S.hapticOn ? '1' : '0'); } catch (e) {} b.classList.toggle('on', S.hapticOn); syncSound(); haptic('light'); } else { S.auto.on = !S.auto.on; b.classList.toggle('on', S.auto.on); renderAuto(); pushAuto(); } Sfx.click(); });
  }
  function showHow() { openModal(`<h2 class="goldT">How to play</h2><div class="body"><div class="prow"><div class="grow">1. Place a bet<small>While betting is open. A bet placed after that is queued for the next round.</small></div></div><div class="prow"><div class="grow">2. Watch the rocket<small>The multiplier grows while the rocket climbs.</small></div></div><div class="prow"><div class="grow">3. Cash out in time<small>Tap Cash Out before it crashes — or set Auto Cashout.</small></div></div><div class="prow"><div class="grow">If it crashes first<small>The bet is lost. 18+ · Play responsibly.</small></div></div></div>`); }
  function showFair() { openModal(`<h2 class="goldT">Provably fair</h2><div class="body"><p>Every round is shared by all players. The server creates the crash point from a secret round seed before betting opens and never sends it to your device until the plane has crashed.</p><p class="muted">If the plane crashes before you cash out (or before your auto cashout), the bet is lost. 18+ · Play responsibly.</p></div>`); }

  /* ---------------- menu drawer ---------------- */
  function syncSound() { $('#swSound').classList.toggle('on', Sfx.on); $('#swHaptic').classList.toggle('on', S.hapticOn); }
  function toggleDrawer(show) { $('#drawer').classList.toggle('show', show); $('#scrim').classList.toggle('show', show); $('#btnMenu').classList.toggle('open', show); }
  $('#btnMenu').onclick = () => { Sfx.click(); toggleDrawer(!$('#drawer').classList.contains('show')); };
  $('#scrim').onclick = () => toggleDrawer(false);
  $$('#drawer [data-act]').forEach(b => b.onclick = () => {
    const a = b.dataset.act; Sfx.click();
    if (a === 'sound') { Sfx.set(!Sfx.on); syncSound(); }
    else if (a === 'haptic') { S.hapticOn = !S.hapticOn; try { localStorage.setItem('crash.haptic', S.hapticOn ? '1' : '0'); } catch (e) {} syncSound(); haptic('light'); }
    else if (a === 'fullscreen') { toggleDrawer(false); try { if (tg && tg.requestFullscreen) tg.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Fullscreen not available'); } }
    else if (a === 'how') { toggleDrawer(false); showHow(); } else if (a === 'fair') { toggleDrawer(false); showFair(); }
    else if (a === 'exit') { toggleDrawer(false); AD().exit && AD().exit('lobby'); }
  });
  $('#wallet').onclick = e => { Sfx.click(); showWallet(); };
  $('#online').onclick = () => { Sfx.click(); toast($('#onlineN').textContent + ' players online'); };
  $('#btnStats').onclick = () => { Sfx.click(); showStats(); };
  $('#btnHistTop').onclick = () => { Sfx.click(); showHistory(); };
  $('#btnSet').onclick = () => { Sfx.click(); showSettings(); };
  $$('.tab').forEach(b => b.onclick = () => { Sfx.click(); haptic('light'); const t = b.dataset.tab; if (t === 'home') { closeModal(); toggleDrawer(false); } else if (t === 'bets') showMyBets(); else if (t === 'rewards') showRewards(); else if (t === 'wallet') showWallet(); else showHistory(); });
  addEventListener('pointerdown', () => Sfx.unlock(), { once: true });

  /* =================================================================
     Canvas renderer
     ================================================================= */
  const Game = (() => {
    const cv = $('#cv'), ctx = cv.getContext('2d'), rocket = new Image(); rocket.src = 'assets/img/rocket.png';
    const NAT = -38 * Math.PI / 180, NOZ = [0.30, 0.90];        // sprite natural heading + nozzle anchor (fractions)
    let W = 0, H = 0, K = 1, city = null, stars = [], clouds = [], parts = [], smoke = [], debris = [], rings = [];
    let M = 6, lift = 0, flash = 0, shk = 0, rAlpha = 1, rot = NAT, rocketPos = { x: 0, y: 0 }, bob = 0, last = performance.now(), crashed = false, speedOff = 0;
    const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

    function resize() {
      W = cv.offsetWidth; H = cv.offsetHeight; if (!W || !H) return;
      K = scale * Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
      const r = rng(7); stars = Array.from({ length: 110 }, () => ({ x: r() * W, y: r() * H * .8, r: .5 + r() * 1.5, p: r() * 6 }));
      clouds = Array.from({ length: 11 }, (_, i) => ({ x: r() * W, y: r() * H, w: (60 + r() * 120) * (W > 800 ? 1 : .7), l: i % 3, s: .5 + r() }));
      buildCity();
    }
    function buildCity() {
      const r = rng(21), h = Math.round(H * .34); city = document.createElement('canvas'); city.width = Math.round(W * K); city.height = Math.round(h * K); const c = city.getContext('2d'); c.scale(K, K);
      const layer = (col, hmin, hmax, wmin, wmax, lit) => {
        for (let x = -10; x < W + 20;) {
          const bw = wmin + r() * (wmax - wmin), bh = hmin + r() * (hmax - hmin), y = h - bh;
          const g = c.createLinearGradient(0, y, 0, h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fillRect(x, y, bw, bh + 2);
          if (r() < .25) c.fillRect(x + bw / 2 - 1, y - 14 - r() * 18, 2, 30);
          if (lit) for (let wy = y + 6; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (r() < .32) { c.fillStyle = ['#ffd070', '#ffb050', '#a8d8ff', '#fff0a0'][r() * 4 | 0]; c.globalAlpha = .55 + r() * .45; c.fillRect(wx, wy, 2.6, 3.4); c.globalAlpha = 1; }
          x += bw + r() * 3;
        }
      };
      layer(['#3a2a82', '#241a62'], h * .18, h * .6, 18, 40, false);
      layer(['#120c46', '#07041f'], h * .12, h * .78, 22, 56, true);
    }
    function reset() { crashed = false; parts.length = 0; debris.length = 0; rings.length = 0; flash = 0; rAlpha = 0; M = 6; }
    function launch() { crashed = false; for (let i = 0; i < 46; i++) smoke.push({ x: rocketPos.x + (Math.random() - .5) * W * .12, y: rocketPos.y + H * .08, vx: (Math.random() - .5) * 220, vy: -20 + Math.random() * 40, r: 24 + Math.random() * 40, life: 1, dec: .3 + Math.random() * .3, big: 1 }); shk = .5; }
    function explode() {
      crashed = true; flash = 1; shk = 1; const { x, y } = rocketPos;
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 80 + Math.random() * 480; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: .6 + Math.random() * .8, r: 6 + Math.random() * 14, t: 'fire' }); }
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, v = 30 + Math.random() * 140; smoke.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 30 + Math.random() * 40, life: 1, dec: .35, dark: 1 }); }
      for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, v = 120 + Math.random() * 380; debris.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, rot: 0, vr: (Math.random() - .5) * 14, life: 1, col: ['#e0283a', '#e8e8f8', '#d020c0', '#8a90b0'][i % 4], s: 8 + Math.random() * 12 }); }
      rings.push({ x, y, r: 10, a: 1 });
    }
    function coins() { const { x, y } = rocketPos; for (let i = 0; i < 36; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 160 + Math.random() * 420; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: .5 + Math.random() * .3, r: 6 + Math.random() * 5, t: 'coin', g: 900 }); } }

    const stepAxis = m => { const raw = m / 6, pw = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / pw; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pw; };
    const yb = () => H * .80, yt = () => H * .2;
    const yOf = m => yb() - (m - 1) / Math.max(.001, M - 1) * (yb() - yt());
    const x0 = () => W * (port ? .17 : .29), span = () => W * (port ? .34 : .30), xOf = t => x0() + span() * (1 - Math.exp(-t / 6));

    function frame() {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!W) return;
      const fly = S.phase === 'flying', t = fly ? Math.max(0, (Date.now() - S.startedAt) / 1000) : crashed ? Math.max(0, Math.log(S.crashMult) / S.k) : 0;
      const mult = fly ? Math.exp(S.k * t) : crashed ? S.crashMult : 1; S.mult = fly ? mult : S.mult;
      const Mt = Math.max(6, mult * 1.18); M += (Mt - M) * Math.min(1, dt * 2.5);
      const lt = Math.min(1, t / 16); if (fly || crashed) lift = Math.max(lift, lt); else lift = Math.max(0, lift - dt * .8);
      const off = lift * H * .45;
      ctx.setTransform(K, 0, 0, K, 0, 0);
      if (shk > 0) { shk = Math.max(0, shk - dt * 1.6); ctx.translate((Math.random() - .5) * 14 * shk, (Math.random() - .5) * 14 * shk); }
      // sky
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#03011a'); g.addColorStop(.35, '#120f5a'); g.addColorStop(.62, '#3b2a8e'); g.addColorStop(.8, '#8a3a96'); g.addColorStop(1, '#ee7a3a');
      ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
      for (const s of stars) { const tw = .35 + .65 * Math.abs(Math.sin(now / 900 + s.p)); ctx.globalAlpha = tw; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, (s.y + off * .25) % H, s.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // moon
      const mx = W * (port ? .78 : .81), my = H * (port ? .17 : .28) + off * .15, mr = H * (port ? .075 : .098);
      const mg = ctx.createRadialGradient(mx, my, mr * .6, mx, my, mr * 2.4); mg.addColorStop(0, 'rgba(150,170,255,.45)'); mg.addColorStop(1, 'rgba(150,170,255,0)'); ctx.fillStyle = mg; ctx.fillRect(mx - mr * 2.5, my - mr * 2.5, mr * 5, mr * 5);
      const mb = ctx.createRadialGradient(mx - mr * .3, my - mr * .3, mr * .1, mx, my, mr); mb.addColorStop(0, '#f2f5ff'); mb.addColorStop(.7, '#aab6f0'); mb.addColorStop(1, '#6a78c8'); ctx.fillStyle = mb; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(70,90,170,.35)'; [[-.35, -.2, .22], [.25, .1, .3], [-.1, .45, .16], [.4, -.4, .12]].forEach(([a, b, c]) => { ctx.beginPath(); ctx.arc(mx + a * mr, my + b * mr, c * mr, 0, 7); ctx.fill(); });
      // far clouds
      drawClouds(0, dt, fly, mult);
      // horizon glow + city
      const hy = H * .84 + off, gl = ctx.createLinearGradient(0, hy - H * .3, 0, hy + 10); gl.addColorStop(0, 'rgba(255,120,60,0)'); gl.addColorStop(.75, 'rgba(255,130,70,.55)'); gl.addColorStop(1, 'rgba(255,190,90,.8)'); ctx.fillStyle = gl; ctx.fillRect(0, hy - H * .3, W, H * .3 + 10);
      if (city) { const ch = city.height / K; ctx.drawImage(city, 0, H - ch + off + H * .02, W, ch); ctx.fillStyle = '#07041f'; ctx.fillRect(0, H + off, W, H); }
      drawClouds(1, dt, fly, mult); drawClouds(2, dt, fly, mult);
      // smoke bank at launch pad
      const bx = x0(), by = H * .9 + off * 1.2;
      for (let i = 0; i < 9; i++) { const px = bx + (i - 4) * W * .045 + Math.sin(now / 1800 + i) * 4, py = by + Math.cos(i * 1.7) * 10, pr = H * (.09 + (i % 3) * .03); const cg = ctx.createRadialGradient(px, py - pr * .2, pr * .1, px, py, pr); cg.addColorStop(0, 'rgba(255,225,200,.95)'); cg.addColorStop(.6, 'rgba(255,150,120,.7)'); cg.addColorStop(1, 'rgba(200,90,120,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill(); }
      // axis
      drawAxis(mult);
      // trail + rocket
      let rx, ry, head;
      if (fly || crashed) { rx = xOf(t); ry = yOf(mult); const dx = span() * Math.exp(-t / 6) / 6, dy = -(yb() - yt()) * S.k * mult / Math.max(.001, M - 1); head = Math.max(-1.35, Math.min(-.25, Math.atan2(dy, dx))); }
      else { rx = x0(); ry = yb() + Math.sin(now / 500) * 3; head = NAT; }
      rocketPos.x = rx; rocketPos.y = ry;
      if ((fly || crashed) && t > .05) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; const n = 48; let px = xOf(0), py = yOf(1);
        for (let i = 1; i <= n; i++) { const tt = t * i / n, x2 = xOf(tt), y2 = yOf(Math.exp(S.k * tt)); const u = i / n; ctx.strokeStyle = `rgba(${255},${(120 + 100 * u) | 0},${(60 + 60 * u) | 0},${.08 + .65 * u * u})`; ctx.lineWidth = 2 + 7 * u; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x2, y2); ctx.stroke(); px = x2; py = y2; }
        ctx.restore();
      }
      if (S.cashPt && (fly || crashed)) { const cx = xOf(S.cashPt.t), cy = yOf(S.cashPt.m); ctx.fillStyle = '#4cff55'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.font = '800 15px BD,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#4cff55'; ctx.fillText(fx(S.cashPt.m), cx, cy - 14); }
      rot += (head - NAT - rot) * Math.min(1, dt * 6);
      rAlpha = crashed ? 0 : Math.min(1, rAlpha + dt * 1.5);
      const rw = Math.max(110, Math.min(H * .5, W * .3)), rh = rw * (rocket.naturalHeight || 581) / (rocket.naturalWidth || 746);
      // flame emission (before sprite so sprite sits on top)
      if (!crashed && rAlpha > .2) {
        const ang = rot + NAT, ca = Math.cos(rot), sa = Math.sin(rot), ox = (NOZ[0] - .5) * rw, oy = (NOZ[1] - .5) * rh, nx = rx + ox * ca - oy * sa, ny = ry + ox * sa + oy * ca;
        const n = fly ? 7 : (Math.random() < .5 ? 1 : 0), sp = fly ? 360 + Math.min(mult, 20) * 14 : 90;
        for (let i = 0; i < n; i++) { const a = ang + Math.PI + (Math.random() - .5) * .38, v = sp * (.6 + Math.random() * .6); parts.push({ x: nx, y: ny, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: 1.5 + Math.random() * 1.4, r: (fly ? 11 : 6) + Math.random() * 9, t: 'flame' }); }
        if (fly && Math.random() < .5) { const a = ang + Math.PI + (Math.random() - .5) * .3; smoke.push({ x: nx, y: ny, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, r: 10 + Math.random() * 14, life: 1, dec: .6 + Math.random() * .4 }); }
        if (fly) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .2 + Math.min(.25, mult / 40); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; speedOff = (speedOff + dt * (500 + mult * 40)) % 160; for (let i = 0; i < 12; i++) { const sx = (i * 97.3) % W, sy = ((i * 53.7) % H + speedOff * 3) % H; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - Math.cos(ang) * 40, sy - Math.sin(ang) * 40); ctx.stroke(); } ctx.restore(); }
      }
      updateParticles(dt);
      if (rAlpha > 0 && rocket.complete && rocket.naturalWidth) {
        ctx.save(); ctx.translate(rx + (fly ? (Math.random() - .5) * 1.6 : 0), ry + (fly ? (Math.random() - .5) * 1.6 : 0)); ctx.rotate(rot); ctx.globalAlpha = rAlpha; ctx.shadowColor = 'rgba(255,140,60,.55)'; ctx.shadowBlur = 18; ctx.drawImage(rocket, -rw / 2, -rh / 2, rw, rh); ctx.restore();
      }
      drawParticles(now);
      for (const r of rings) { r.r += dt * 700; r.a -= dt * 1.6; if (r.a > 0) { ctx.strokeStyle = `rgba(255,200,120,${r.a})`; ctx.lineWidth = 8 * r.a + 1; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); } } rings = rings.filter(r => r.a > 0);
      if (flash > 0) { ctx.fillStyle = `rgba(255,240,210,${flash * .75})`; ctx.fillRect(-20, -20, W + 40, H + 40); flash = Math.max(0, flash - dt * 2.2); }
      const vg = ctx.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, H * 1.1); vg.addColorStop(0, 'rgba(0,0,10,0)'); vg.addColorStop(1, 'rgba(0,0,10,.4)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    function drawClouds(layer, dt, fly, mult) {
      const sp = (4 + (fly ? 40 + mult * 7 : 0)) * (layer + 1) * .5;
      for (const c of clouds) {
        if (c.l !== layer) continue;
        c.y += sp * c.s * dt * (fly ? 1 : .15); c.x -= (6 + layer * 4) * dt; if (c.y > H + 60) { c.y = -50; c.x = Math.random() * W; } if (c.x < -c.w) c.x = W + c.w * .5;
        const cols = layer === 0 ? ['rgba(150,140,230,.30)', 'rgba(110,100,200,0)'] : layer === 1 ? ['rgba(255,170,160,.38)', 'rgba(220,110,140,0)'] : ['rgba(255,215,190,.30)', 'rgba(255,150,120,0)'];
        for (let i = 0; i < 4; i++) { const px = c.x + (i - 1.5) * c.w * .32, pr = c.w * (.3 + (i % 2) * .12); const cg = ctx.createRadialGradient(px, c.y, 0, px, c.y, pr); cg.addColorStop(0, cols[0]); cg.addColorStop(1, cols[1]); ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(px, c.y, pr, pr * .55, 0, 0, 7); ctx.fill(); }
      }
    }
    function drawAxis(mult) {
      const ax = W - (port ? 50 : 62), fs = port ? 14 : 19, top = yt() - 30, bot = yb() + 26;
      const lg = ctx.createLinearGradient(0, top, 0, bot); lg.addColorStop(0, 'rgba(190,110,255,0)'); lg.addColorStop(.15, 'rgba(190,110,255,.95)'); lg.addColorStop(1, 'rgba(190,110,255,.95)');
      ctx.save(); ctx.strokeStyle = lg; ctx.lineWidth = 3; ctx.shadowColor = '#b46aff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(ax, top); ctx.lineTo(ax, bot); ctx.stroke(); ctx.restore();
      const st = stepAxis(M); ctx.font = `800 ${fs}px BD,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const ticks = [1]; for (let v = st; v <= M * 1.02; v += st) ticks.push(v);
      for (const v of ticks) { const y = yOf(v); if (y < top + 10) continue; const hit = v <= mult + .001 && v > 1; ctx.fillStyle = hit ? '#ffd83c' : '#fff'; ctx.shadowColor = hit ? '#ffb000' : 'transparent'; ctx.shadowBlur = hit ? 8 : 0; ctx.fillRect(ax - 11, y - 1.5, 11, 3); ctx.fillText(v.toFixed(1) + 'x', ax + 8, y); }
      ctx.shadowBlur = 0;
    }
    function updateParticles(dt) {
      for (const p of parts) { p.life -= p.dec * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; else { p.vx *= .985; p.vy *= .985; } }
      parts = parts.filter(p => p.life > 0 && p.x > -50 && p.x < W + 50 && p.y < H + 60);
      for (const s of smoke) { s.life -= s.dec * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .97; s.vy *= .97; s.r += (s.big ? 30 : 16) * dt; }
      smoke = smoke.filter(s => s.life > 0);
      for (const d of debris) { d.life -= .5 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 700 * dt; d.rot += d.vr * dt; }
      debris = debris.filter(d => d.life > 0);
    }
    function drawParticles(now) {
      for (const s of smoke) { const a = Math.max(0, s.life) * (s.dark ? .55 : .35); const cg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r); const c = s.dark ? '70,50,60' : '255,190,150'; cg.addColorStop(0, `rgba(${c},${a})`); cg.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        if (p.t === 'coin') continue; const u = Math.max(0, p.life), r = p.r * (.4 + .8 * u);
        const col = u > .7 ? '255,250,210' : u > .4 ? '255,190,60' : '255,80,20'; const cg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); cg.addColorStop(0, `rgba(${col},${u * .95})`); cg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      }
      ctx.restore();
      for (const p of parts) { if (p.t !== 'coin') continue; ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x, p.y); ctx.scale(Math.abs(Math.cos(now / 90 + p.x)), 1); ctx.fillStyle = '#ffd83c'; ctx.strokeStyle = '#a86a00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
      for (const d of debris) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot); ctx.globalAlpha = Math.min(1, d.life * 2); ctx.fillStyle = d.col; ctx.beginPath(); ctx.moveTo(-d.s, -d.s * .5); ctx.lineTo(d.s, -d.s * .2); ctx.lineTo(d.s * .3, d.s * .7); ctx.closePath(); ctx.fill(); ctx.restore(); }
    }
    return { resize, reset, launch, explode, coins, frame, state: () => ({ W, H, M, lift }) };
  })();

  /* ---------------- main loop ---------------- */
  function loop() {
    const p = S.phase;
    if (p === 'waiting') { const ms = Math.max(0, S.endsAt - Date.now()); $('#waitNum').textContent = (ms / 1000).toFixed(1); $('#waitBar').style.transform = `scaleX(${Math.min(1, ms / (S.waitTotal || 15000))})`; const sec = Math.ceil(ms / 1000); if (sec !== loop.sec && sec <= 3 && sec > 0) { Sfx.tick(); } loop.sec = sec; }
    Game.frame();
    if (p === 'flying') {
      const v = fx(S.mult), el = $('#multVal'); if (el.textContent !== v) el.textContent = v;
      const fl = Math.floor(S.mult); if (fl !== loop.fl) { loop.fl = fl; if (fl >= 2) { const m = $('#mult'); m.classList.add('pulse'); setTimeout(() => m.classList.remove('pulse'), 160); } }
      Sfx.engineSet(S.mult); $('#mult').classList.remove('hide');
      if (S.myBet && !S.myBet.cashed) { const a = fmt(S.myBet.amount * S.mult) + ' ' + C.currency; if ($('#ctaA').textContent !== a) $('#ctaA').textContent = a; }
    } else if (p === 'crashed') $('#mult').classList.remove('hide');
    requestAnimationFrame(loop);
  }

  /* ---------------- boot ---------------- */
  tgInit(); layout(); syncSound(); renderAuto(); renderBet();
  AD().getState().then(s => {
    S.balance = S.shown = s.balance; S.bet = Math.max(C.minBet, Math.min(C.maxBet, S.bet)); renderBalance(); S.history = (s.history || []).slice(); S.phase = s.phase; S.roundId = s.roundId; S.endsAt = s.endsAt; S.startedAt = s.startedAt; S.waitTotal = s.total || 15000; S.k = s.k || .12; $('#onlineN').textContent = s.online || 0;
    if (S.phase === 'flying') { $('#wait').classList.add('hide'); $('#mult').classList.remove('hide'); }
    bindAdapter(); renderBet(); requestAnimationFrame(loop);
  });
  window.CrashGame = { state: () => ({ phase: S.phase, balance: S.balance, mult: S.mult, bet: S.bet, myBet: S.myBet, queued: S.queued, history: S.history.length, auto: S.auto }), layout };
})();
