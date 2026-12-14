/* Dragon vs Tiger (new design) - REAL betting. This frame never shuffles, never decides a card, a winner, a payout or the balance:
   every Deal is ONE normal server round on /games/dragontiger/round/start + /action, reached through window.parent.__dtHost
   (kdm_dragontiger_live.js). The server deals one card each from an 8-deck shoe (Ace low, King high), takes the stake of every side you bet on
   (Dragon and/or Tiger on the same coup) and pays each side on its own at exactly RTP = 1 - house edge. A tie on a Dragon / Tiger bet is a push
   (stake returned). Everything here only draws what the server returned. */
'use strict';
const H = (() => { try { return window.parent && window.parent !== window && window.parent.__dtHost || null; } catch (e) { return null; } })();
const BOOT = (H && H.boot) || { min: 1, max: 10000, edge: 0.15, history: [], players: 0 };
const MIN = Number(BOOT.min) > 0 ? Number(BOOT.min) : 1, MAX = Number(BOOT.max) > 0 ? Number(BOOT.max) : 10000;
const EDGE = BOOT.edge != null && isFinite(Number(BOOT.edge)) ? Number(BOOT.edge) : 0.15;

/* display only: exact probabilities of the 8-deck engine and the total return (stake included) the server pays on a win at the disclosed edge,
   same maths as casino_cards.dt_scale: (1 - edge - P(tie)) / P(side) */
const P_TIE = 13 * (32 * 31) / (416 * 415), P_SIDE = (1 - P_TIE) / 2;
const PAY = Math.max(0, (1 - EDGE - P_TIE) / P_SIDE);

const $ = s => document.querySelector(s), stage = $('#stage');
function fit() {
  const p = innerHeight > innerWidth, W = p ? innerHeight : innerWidth, Hh = p ? innerWidth : innerHeight, s = Math.min(W / 1672, Hh / 941);
  stage.style.transform = `translate(${innerWidth / 2}px,${innerHeight / 2}px) ${p ? 'rotate(90deg) ' : ''}scale(${s}) translate(-836px,-470.5px)`;
}
addEventListener('resize', fit); fit();
const fmt = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = n => Math.round(n * 100) / 100;
const ICON_D = 'assets/dragon.png', ICON_T = 'assets/tiger.png';
const SU = ['♠', '♥', '♦', '♣'], RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const POSC = { D: [150, 738], T: [1535, 742] }, DEN = [500, 100, 50, 25, 10];
const cardOf = c => ({ r: RK[c % 13], s: SU[Math.floor(c / 13) % 4] });        // server card index 0-51 (rank = c % 13 + 1)
const LET = { dragon: 'D', tiger: 'T', tie: 'E' };

let balance = 0, chipVal = Math.max(10, MIN) <= 500 ? 50 : 50, bets = { D: 0, T: 0 }, state = 'idle', sound = true, lastRound = null, lastProof = null;
let history = (BOOT.history || []).map(w => LET[w]).filter(Boolean).reverse();   // newest first
if (chipVal < MIN) chipVal = [10, 25, 50, 100, 500].find(v => v >= MIN) || 500;

let ac; function beep(f, d = .08, t = 'sine', v = .07) { if (!sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = t; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch (e) {} }
const hap = k => { try { Telegram.WebApp.HapticFeedback.notificationOccurred(k); } catch (e) { try { window.parent.Telegram.WebApp.HapticFeedback.notificationOccurred(k); } catch (_) {} } };
const sWin = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', .1), i * 110));
const sLose = () => [330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, .25, 'sawtooth', .05), i * 140));
const sCard = () => beep(900 + Math.random() * 200, .05, 'square', .04);
const wait = ms => new Promise(r => setTimeout(r, ms));
const tot = () => r2(bets.D + bets.T);

/* ---- real wallet ---- */
async function refresh() {
  try { if (H) { const b = await H.balance(); balance = Number(b.balance) || 0; } } catch (e) {}
  $('#bal').textContent = fmt(balance);
}
function setPlayers(n) { $('#players').textContent = String(Math.max(1, Number(n) || 0)); }
async function loadTable() {            // real recent winners + real number of players at this table (last 15 min)
  try { if (H && H.recent) { const r = await H.recent(); history = (r.results || []).map(w => LET[w]).filter(Boolean).reverse(); setPlayers(r.players); renderHist(false); } } catch (e) {}
}

function renderChips() {
  const el = $('#chips'); el.innerHTML = '';
  for (const k of 'DT') {
    const t = bets[k]; if (!t) continue;
    const d = DEN.find(x => x <= t) || 10; const c = document.createElement('div'); c.className = 'chipb c' + d;
    c.style.left = POSC[k][0] + 'px'; c.style.top = POSC[k][1] + 'px'; c.textContent = t >= 1000 ? (t / 1000) + 'k' : t; el.appendChild(c);
  }
  $('#zd').classList.toggle('on', bets.D > 0); $('#zd').classList.toggle('idle', !bets.D); $('#zt').classList.toggle('on', bets.T > 0); $('#zt').classList.toggle('idle', !bets.T);
  $('#total').textContent = fmt(tot()); btns();
}
function btns() { const ok = state === 'idle' && tot() >= MIN && tot() <= MAX; $('#deal').classList.toggle('off', !ok); $('#deal').classList.toggle('pulse', ok); }
function addBet(k) {
  if (state !== 'idle') return;
  if (lastRound && lastRound.done) clearTable();
  if (tot() + chipVal > balance + 0.001) { note('Not enough balance'); return; }
  if (tot() + chipVal > MAX) { note('Max bet ' + fmt(MAX)); return; }
  bets[k] = r2(bets[k] + chipVal); renderChips(); beep(620, .06, 'triangle');
}
$('#table-hit').addEventListener('click', e => {
  const x = e.offsetX, y = e.offsetY + 590; let k = null;
  if (x >= 60 && x <= 745 && y <= 800) k = 'D'; else if (x >= 930 && x <= 1612 && y <= 800) k = 'T';
  if (!k) return;
  const rp = document.createElement('div'); rp.className = 'rip'; rp.style.left = x + 'px'; rp.style.top = y + 'px'; stage.appendChild(rp); setTimeout(() => rp.remove(), 500);
  addBet(k);
});
document.querySelectorAll('[data-chip]').forEach(e => e.onclick = () => {
  if (state !== 'idle') return; chipVal = +e.dataset.chip;
  const xs = { 10: 372, 25: 499, 50: 627, 100: 754, 500: 883 }; $('#sel').style.left = (xs[chipVal] - 61) + 'px'; beep(700, .05);
});
$('#dbl').onclick = () => {
  if (state !== 'idle' || !tot()) return;
  if (lastRound && lastRound.done) return;
  if (tot() * 2 > balance + 0.001) { note('Not enough balance'); return; }
  if (tot() * 2 > MAX) { note('Max bet ' + fmt(MAX)); return; }
  bets.D = r2(bets.D * 2); bets.T = r2(bets.T * 2); renderChips(); beep(760, .08);
};
const goWallet = () => { if (H) H.openWallet(); };
$('#topup').onclick = goWallet;
function note(t) { showMsg(t, '', ''); setTimeout(hideMsg, 1300); }
function showMsg(t, sub, cls) { const m = $('#msg'); m.className = cls || ''; m.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); requestAnimationFrame(() => m.classList.add('show')); }
function hideMsg() { $('#msg').classList.remove('show'); }

function renderHist(fresh) {
  const h = $('#hist'); h.innerHTML = '';
  history.slice(0, 6).forEach((r, i) => {
    const e = document.createElement('div'); e.className = 'hrow' + (fresh && i === 0 ? ' new' : '') + (i === 0 ? ' last' : ''); e.style.top = (237 + i * 54.8 - 34) + 'px';
    const d = r === 'D', t = r === 'T';
    const icon = d ? `<img src="${ICON_D}" alt="">` : t ? `<img src="${ICON_T}" alt="">` : `<b class="tie">=</b>`;
    e.innerHTML = icon + `<span style="color:${d ? '#3fa7ff' : t ? '#ff3a3a' : '#ffd24a'}">${d ? 'Dragon' : t ? 'Tiger' : 'Tie'}</span>`; h.appendChild(e);
  });
}

function mk(c, hidden) {
  const e = document.createElement('div'); e.className = 'card' + (hidden ? ' back' : '') + (c.s === '♥' || c.s === '♦' ? ' red' : '');
  const face = 'JQK'.includes(c.r);
  e.innerHTML = `<div class="c"><b>${c.r}</b><small>${c.s}</small></div>` + (face ? `<div class="face">${c.r === 'K' ? '♚' : c.r === 'Q' ? '♛' : '♝'}</div>` : `<div class="big">${c.s}</div>`);
  return e;
}
function clearTable() { $('#cards').innerHTML = ''; $('#zd').className = 'zlay idle'; $('#zt').className = 'zlay idle'; hideMsg(); bets = { D: 0, T: 0 }; lastRound = null; renderChips(); }
async function flip(e, card) { e.style.transform = 'scaleX(0)'; await wait(260); const n = mk(card, false); e.className = n.className; e.innerHTML = n.innerHTML; e.style.transform = 'scaleX(1)'; sCard(); await wait(300); }

function errText(e) {
  const m = String((e && e.message) || e || '');
  if (/insufficient|balance/i.test(m)) return 'Not enough balance';
  if (/^min:/.test(m)) return 'Min bet ' + fmt(m.slice(4));
  if (/^max:/.test(m)) return 'Max bet ' + fmt(m.slice(4));
  if (/unavailable|disabled|not enabled/i.test(m)) return 'Dragon Tiger is unavailable';
  return m.length > 60 ? 'Could not deal. Try again.' : m || 'Could not deal. Try again.';
}

$('#deal').onclick = async () => {
  if (state !== 'idle' || !H) return;
  const total = tot();
  if (total < MIN) { note('Min bet ' + fmt(MIN)); return; }
  if (total > MAX) { note('Max bet ' + fmt(MAX)); return; }
  if (total > balance + 0.001) { note('Not enough balance'); return; }
  state = 'busy'; btns(); hideMsg(); $('#cards').innerHTML = '';
  let res;
  try {
    res = await H.play({ bets: { dragon: bets.D, tiger: bets.T }, stake: total });   // ONE server round: server RNG, deal, wallet and payout
  } catch (e) {
    state = 'idle'; await refresh(); btns();
    note(/recovered/.test(String(e && e.message)) ? 'Previous round finished. Place your bet again.' : errText(e)); return;
  }
  const dc = cardOf(res.dragon), tc = cardOf(res.tiger);
  const eD = mk(dc, true), eT = mk(tc, true);
  for (const e of [eD, eT]) { e.style.left = '780px'; e.style.top = '596px'; e.style.opacity = 0; e.style.transform = 'scale(.5)'; $('#cards').appendChild(e); }
  await wait(60);
  for (const [e, x] of [[eD, 618], [eT, 954]]) { e.style.opacity = 1; e.style.transform = 'none'; e.style.left = x + 'px'; sCard(); await wait(450); }
  await wait(500); await flip(eD, dc); await wait(350); await flip(eT, tc); await wait(300);
  const w = LET[res.winner] || 'E', pay = r2(Number(res.payout) || 0), net = r2(pay - total);
  await refresh();                                              // the real wallet after the payout
  if (w === 'D') { eD.classList.add('hit'); $('#zd').className = 'zlay win'; } else if (w === 'T') { eT.classList.add('hit'); $('#zt').className = 'zlay win'; }
  history.unshift(w); renderHist(true); setPlayers(Number($('#players').textContent) || 1);
  lastProof = { commit: res.commit, seed: res.seed };
  const nm = w === 'D' ? 'DRAGON' : 'TIGER';
  if (w === 'E') { showMsg('TIE', pay > 0 ? 'Your stake is returned' : '', 'E'); beep(440, .25); hap('warning'); }
  else if (net > 0.004) { showMsg(nm + ' WINS!', 'You won ' + fmt(pay), w); sWin(); hap('success'); coins(net >= total * 0.9 ? 150 : 80); }
  else if (Math.abs(net) <= 0.004) { showMsg(nm + ' WINS', 'Your bets cancel out', w); beep(520, .25); }
  else if (pay > 0) { showMsg(nm + ' WINS', 'You got back ' + fmt(pay) + ' of ' + fmt(total), w); sLose(); }
  else { showMsg(nm + ' WINS', 'Better luck next round', w); sLose(); hap('error'); }
  lastRound = { done: true }; state = 'idle'; btns();
  loadTable();                                                  // refresh real history / players from the server
};

/* ---- menu (☰): how to play with the REAL payouts, sound, wallet, back to lobby ---- */
const payTxt = PAY.toFixed(2) + 'x';
function menu() {
  const proof = lastProof && lastProof.commit ? `<br><small>Last round (provably fair)<br>commit: <code>${String(lastProof.commit)}</code>${lastProof.seed ? `<br>seed: <code>${String(lastProof.seed)}</code>` : ''}</small>` : '';
  $('#mbody').innerHTML = `<h2>Dragon vs Tiger</h2>Pick a chip, then tap Dragon and/or Tiger to bet. Press Deal.<br>` +
    `• The higher card wins (A is lowest, K is highest). Dragon and Tiger each get one card from an 8-deck shoe.<br>` +
    `• A winning Dragon or Tiger bet returns <b>${payTxt}</b> of that bet (stake included) at the ${(EDGE * 100).toFixed(0)}% house edge.<br>` +
    `• Tie: your Dragon / Tiger stake is returned in full.<br>` +
    `• Bet ${fmt(MIN)} – ${fmt(MAX)} ETB per round. The round button next to the chips doubles your bets.` + proof +
    `<div class="row"><button id="mSnd">Sound: ${sound ? 'On' : 'Off'}</button>${H ? '<button id="mWal">Wallet</button><button id="mBack">Back to lobby</button>' : ''}<button id="mClose">Close</button></div>`;
  $('#modal').classList.add('on');
  $('#mClose').onclick = closeModal; $('#mSnd').onclick = () => { sound = !sound; $('#mSnd').textContent = 'Sound: ' + (sound ? 'On' : 'Off'); };
  if (H) { $('#mWal').onclick = goWallet; $('#mBack').onclick = () => H.exit('lobby'); }
}
function closeModal() { $('#modal').classList.remove('on'); }
$('#menu').onclick = menu;
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };

/* ---- sparkles + coins (pure visuals) ---- */
const cv = $('#fx'), cx = cv.getContext('2d'); let parts = [];
function spark(x, y, w, h, n, rm = 1) { for (let i = 0; i < n; i++) parts.push({ x: x + Math.random() * w, y: y + Math.random() * h, r: (1 + Math.random() * 3) * rm, t: Math.random() * 6, s: .03 + Math.random() * .05, k: 'sp' }); }
spark(940, 40, 700, 440, 34); spark(30, 10, 330, 120, 12); spark(740, 0, 220, 100, 10);
[[588, 213], [706, 200], [660, 290], [1310, 135]].forEach(p => spark(p[0] - 8, p[1] - 8, 16, 16, 2, 1.5));
function coins(n) { for (let i = 0; i < n; i++) parts.push({ x: 300 + Math.random() * 1100, y: -20 - Math.random() * 300, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 5, r: 10 + Math.random() * 10, t: Math.random() * 6, k: 'coin' }); }
(function loop() {
  cx.clearRect(0, 0, 1672, 941);
  parts = parts.filter(p => {
    if (p.k === 'sp') {
      p.t += p.s; const a = Math.max(0, Math.sin(p.t)); cx.globalAlpha = a; cx.fillStyle = '#fff6c0'; cx.shadowColor = '#ffcf40'; cx.shadowBlur = 12;
      cx.beginPath(); cx.moveTo(p.x, p.y - p.r * 3); cx.lineTo(p.x + p.r * .5, p.y); cx.lineTo(p.x, p.y + p.r * 3); cx.lineTo(p.x - p.r * .5, p.y); cx.fill();
      cx.beginPath(); cx.moveTo(p.x - p.r * 3, p.y); cx.lineTo(p.x, p.y + p.r * .5); cx.lineTo(p.x + p.r * 3, p.y); cx.lineTo(p.x, p.y - p.r * .5); cx.fill(); cx.shadowBlur = 0; cx.globalAlpha = 1; return true;
    }
    p.x += p.vx; p.y += p.vy; p.vy += .12; p.t += .2; const w = Math.abs(Math.cos(p.t)) * p.r;
    cx.fillStyle = '#ffc928'; cx.strokeStyle = '#a86a00'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(p.x, p.y, Math.max(2, w), p.r, 0, 0, 7); cx.fill(); cx.stroke(); return p.y < 980;
  });
  requestAnimationFrame(loop);
})();

/* ---- start ---- */
$('#payD').textContent = 'x' + PAY.toFixed(2); $('#payT').textContent = 'x' + PAY.toFixed(2);
setPlayers(BOOT.players);
$('#sel').style.left = ({ 10: 372, 25: 499, 50: 627, 100: 754, 500: 883 }[chipVal] - 61) + 'px';
refresh(); renderHist(false); renderChips(); loadTable();
setInterval(() => { if (state === 'idle') { refresh(); } }, 20000);
if (!H) { showMsg('Open Dragon Tiger from the Tolo Birr lobby', '', 'E'); }
try { Telegram.WebApp.ready(); Telegram.WebApp.expand(); } catch (e) { }
