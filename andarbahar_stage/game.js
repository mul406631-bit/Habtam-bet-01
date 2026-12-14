/* Andar Bahar - Live Game stage. The design is the demo as sent (plate, table, cards, buttons, animations).
   REAL betting: every Play is a normal server round on /games/andarbahar/round/start + /action, reached through window.parent.__abHost
   (kdm_andarbahar_stage.js). The server engine is unchanged (casino_cards.py ab_deal / ab_scale): one deck, a joker, Andar is dealt first,
   the first card with the joker's rank wins. ONE side per round. This file never shuffles, never decides a winner, a payout or the balance:
   it only replays the joker and the card order the server returned. */
const H = (() => { try { return window.parent && window.parent !== window && window.parent.__abHost; } catch (e) { return null; } })();
const TG = (() => { try { return window.parent.Telegram.WebApp; } catch (e) { return null; } })();
const hap = t => { try { TG && TG.HapticFeedback && (t === 'light' ? TG.HapticFeedback.impactOccurred('light') : TG.HapticFeedback.notificationOccurred(t)); } catch (e) {} };
const $ = s => document.querySelector(s), stage = $('#stage');
function fit() { const p = innerHeight > innerWidth, W = p ? innerHeight : innerWidth, Hh = p ? innerWidth : innerHeight, s = Math.min(W / 1672, Hh / 941);
  stage.style.transform = `translate(${innerWidth / 2}px,${innerHeight / 2}px) ${p ? 'rotate(90deg) ' : ''}scale(${s}) translate(-836px,-470.5px)`; }
addEventListener('resize', fit); fit();
const fmt = n => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cur = ' <span class="cur">ብር</span>';
const BOOT = (H && H.boot) || {};
const MIN = Number(BOOT.min) || 1, MAX = Number(BOOT.max) || 10000;
const EDGE = BOOT.edge === undefined || BOOT.edge === null ? null : Number(BOOT.edge);
/* display only: exact probabilities of the server engine (Andar is dealt first) and the total return the server pays at the disclosed edge */
const AW = { A: 0.5150060024009604, B: 0.4849939975990396 };
const PAY = EDGE === null ? null : { A: (1 - EDGE) / AW.A, B: (1 - EDGE) / AW.B };
const NAME = { A: 'Andar', B: 'Bahar' }, SIDE = { andar: 'A', bahar: 'B' };
const STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000].filter(x => x >= MIN && x <= MAX);
if (!STEPS.length) STEPS.push(MIN);
let bi = Math.max(0, STEPS.indexOf(100)); if (STEPS.indexOf(100) < 0) bi = 0;
let bet = STEPS[bi], side = null, stake = 0, state = 'idle', sound = true, balance = 0, proof = null, last = null;
let results = (BOOT.history || []).slice(0, 24);
let ac; function beep(f, d = .08, t = 'sine', v = .08) { if (!sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = t; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(ac.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.stop(ac.currentTime + d); } catch (e) {} }
const sWin = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .2, 'triangle', .1), i * 110));
const sLose = () => [330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, .25, 'sawtooth', .06), i * 140));
const sCard = () => beep(900 + Math.random() * 200, .05, 'square', .04);
const wait = ms => new Promise(r => setTimeout(r, ms));
const SU = ['♠', '♥', '♦', '♣'], RK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const cardOf = c => ({ s: SU[Math.floor(c / 13)], r: RK[c % 13] });   /* server card: rank = c%13, suit = c//13 */

/* banner + per-side payouts: what the server really pays (total return incl. stake) */
$('#bnx').innerHTML = PAY ? Math.max(PAY.A, PAY.B).toFixed(2) + '<small>x</small>' : '—';
if (PAY) { $('#pA').innerHTML = 'Pays ' + PAY.A.toFixed(2) + 'x<small>total return</small>'; $('#pB').innerHTML = 'Pays ' + PAY.B.toFixed(2) + 'x<small>total return</small>'; }

function renderDots(fresh) { const d = $('#dots'); d.innerHTML = '';
  results.slice(0, 24).forEach((r, i) => { const e = document.createElement('div'); e.className = 'dot ' + r + (fresh && i === 0 ? ' new' : ''); e.textContent = r;
    e.style.left = (53 + (i % 6) * 56 - 27) + 'px'; e.style.top = (315 + ((i / 6) | 0) * 52.3 - 27) + 'px'; d.appendChild(e); }); }
function setStatus(t, c) { const s = $('#status'); s.textContent = t; s.style.color = c || '#fff'; }
function note(t) { showMsg(t, '', 'N'); setTimeout(hideMsg, 1600); }
async function refresh() { try { balance = Number((await H.balance()).balance) || 0; } catch (e) {} $('#balv').innerHTML = fmt(balance) + cur; }
function showBet() { $('#bv').innerHTML = fmt(bet) + cur; }
function showStakes(pop) { for (const k of 'AB') { const e = $('#s' + k), v = side === k ? stake : 0; e.style.display = v ? 'block' : 'none'; e.textContent = fmt(v);
    if (pop === k) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
  $('#lA').classList.toggle('on', side === 'A'); $('#lB').classList.toggle('on', side === 'B'); btns(); }
function btns() { const idle = state === 'idle' && !!H, has = stake > 0;
  ['#bAndar', '#bBahar'].forEach(s => $(s).classList.toggle('off', !idle));
  $('#clear').classList.toggle('off', !(idle && has));
  const can = idle && has && stake >= MIN && stake <= MAX;
  $('#play').classList.toggle('off', !can); $('#play').classList.toggle('pulse', can); }
function addBet(k) {
  if (state !== 'idle' || !H) return;
  if (side && side !== k) { side = k; showStakes(k); beep(560, .07, 'triangle'); setStatus('Bet: ' + NAME[k]); note('One side per round · moved to ' + NAME[k]); return; }
  const t = stake + bet;
  if (t > MAX) { note('Max bet ' + fmt(MAX)); return; }
  if (t > balance) { note('Not enough balance'); return; }
  stake = t; side = k; showStakes(k); setStatus('Bet: ' + NAME[k]); beep(650, .06); }
$('#zA').onclick = $('#bAndar').onclick = () => addBet('A');
$('#zB').onclick = $('#bBahar').onclick = () => addBet('B');
$('#clear').onclick = () => { if (state !== 'idle') return; side = null; stake = 0; showStakes(); setStatus('Place Your Bet'); beep(400, .06); };
$('#plus').onclick = () => { if (state !== 'idle') return; if (bi < STEPS.length - 1) { bi++; bet = STEPS[bi]; showBet(); beep(700, .05); } else note('Max bet ' + fmt(STEPS[bi])); };
$('#minus').onclick = () => { if (state !== 'idle') return; if (bi > 0) { bi--; bet = STEPS[bi]; showBet(); beep(500, .05); } };
$('#topup').onclick = () => { if (state !== 'idle' || !H) return; try { H.openWallet(); } catch (e) {} };

function mk(c, w, h, f) { const x = cardOf(c), e = document.createElement('div'); e.className = 'card' + (x.s === '♥' || x.s === '♦' ? ' red' : '');
  e.style.width = w + 'px'; e.style.height = h + 'px'; e.style.setProperty('--f', f + 'px');
  const face = 'JQK'.includes(x.r);
  e.innerHTML = `<div class="c"><b>${x.r}</b><small>${x.s}</small></div>` + (face ? `<div class="face">${x.r === 'K' ? '♚' : x.r === 'Q' ? '♛' : '♝'}</div>` : `<div class="big">${x.s}</div>`); return e; }
const lane = { A: { x0: 215, x1: 560, els: [] }, B: { x0: 1060, x1: 1440, els: [] } };
function relayout(k) { const s = lane[k], n = s.els.length, w = 64, step = n > 1 ? Math.min(34, (s.x1 - s.x0 - w) / (n - 1)) : 0, total = w + step * (n - 1), start = (s.x0 + s.x1) / 2 - total / 2;
  s.els.forEach((e, i) => { e.style.left = (start + i * step) + 'px'; e.style.zIndex = 10 + i; }); }
async function deal(k, c, hit, gap) { const e = mk(c, 64, 90, 24), s = lane[k]; s.els.push(e);
  e.style.top = '574px'; e.style.left = '804px'; e.style.opacity = 0; e.style.transform = 'scale(.6) rotate(-20deg)'; $('#cards').appendChild(e);
  relayout(k); requestAnimationFrame(() => requestAnimationFrame(() => { e.style.opacity = 1; e.style.transform = 'none'; })); sCard();
  if (hit) e.classList.add('hit'); await wait(hit ? gap + 180 : gap); }
function clearTable() { $('#cards').innerHTML = ''; lane.A.els = []; lane.B.els = []; $('#lA').classList.remove('win'); $('#lB').classList.remove('win'); hideMsg(); }
function showMsg(t, sub, cls) { const m = $('#msg'); m.className = cls || ''; m.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); requestAnimationFrame(() => m.classList.add('show')); }
function hideMsg() { $('#msg').classList.remove('show'); }
const errText = e => { const m = String((e && e.message) || e || ''); return /insufficient|balance/i.test(m) ? 'Not enough balance' : /network|failed to fetch/i.test(m) ? 'Connection problem' : m.slice(0, 60) || 'Something went wrong'; };

$('#play').onclick = async () => {
  if (state !== 'idle' || !H || !side || !stake) return;
  if (stake < MIN || stake > MAX) { note('Bet ' + fmt(MIN) + ' – ' + fmt(MAX)); return; }
  if (stake > balance) { note('Not enough balance'); return; }
  state = 'busy'; last = { side, stake }; btns(); clearTable(); beep(300, .3, 'triangle', .05);
  const before = balance, mySide = side, myStake = stake; let res = null;
  try {
    setStatus('Dealing…');
    res = await H.play({ stake: myStake, choice: mySide === 'A' ? 'andar' : 'bahar' });       // server round: start + action (server RNG, deal and payout)
    balance = before - myStake; $('#balv').innerHTML = fmt(balance) + cur;                    // the stake is on the table while the cards are dealt
    const joker = res.joker, a = res.andar || [], b = res.bahar || [];
    const j = mk(joker, 84, 118, 32); j.id = 'joker'; j.style.left = '794px'; j.style.top = '548px'; j.style.opacity = 0; j.style.transform = 'scale(.4) rotate(-15deg)'; $('#cards').appendChild(j);
    setStatus('Joker card…'); requestAnimationFrame(() => requestAnimationFrame(() => { j.style.opacity = 1; j.style.transform = 'none'; })); beep(500, .1, 'triangle'); await wait(1100);
    setStatus('Dealing…');
    const seq = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (i < a.length) seq.push(['A', a[i]]); if (i < b.length) seq.push(['B', b[i]]); }
    const gap = Math.max(110, Math.min(340, 4600 / seq.length));
    for (let i = 0; i < seq.length; i++) await deal(seq[i][0], seq[i][1], i === seq.length - 1, gap);
    const w = SIDE[res.winner] || (seq.length ? seq[seq.length - 1][0] : mySide);
    const pay = Number(res.payout) || 0;
    proof = { commit: res.commit, seed: res.seed };
    results.unshift(w); results = results.slice(0, 24); try { H.remember && H.remember(w); } catch (e) {} renderDots(true);
    await refresh();                                                                           // real wallet after the payout
    $('#lA').classList.remove('on'); $('#lB').classList.remove('on'); $('#l' + w).classList.add('win');
    const nm = NAME[w].toUpperCase(); setStatus(nm + ' wins', '#ffe45a');
    if (pay > 0) { showMsg(nm + ' WINS!', 'You won ' + fmt(pay), w); sWin(); hap('success'); coins(pay >= myStake * 1.7 ? 120 : 70); }
    else { showMsg(nm + ' WINS', 'No win this time', w); sLose(); hap('error'); }
    await wait(2800);
  } catch (e) { note(errText(e)); await refresh(); }
  $('#lA').classList.remove('win'); $('#lB').classList.remove('win'); hideMsg();
  if (res) { side = null; stake = 0; }
  state = 'idle'; showStakes(); setStatus(res ? 'Place Your Bet' : (side ? 'Bet: ' + NAME[side] : 'Place Your Bet')); showBet();
};
$('#snd').onclick = () => { sound = !sound; $('#mute').style.display = sound ? 'none' : 'block'; };
$('#hRank').onclick = () => { if (state !== 'idle' || !H) return; try { H.exit('leaderboard'); } catch (e) {} };
const edgeTxt = EDGE === null ? '' : ' (disclosed house edge ' + (EDGE * 100).toFixed(1).replace(/\.0$/, '') + '%)';
const infoHtml = () => `<h2>Andar Bahar</h2>A joker card is shown. Cards are dealt one by one, first to Andar, then to Bahar. The side that receives the first card with the joker's rank wins.<br>`
  + (PAY ? `• Andar pays ${PAY.A.toFixed(2)}x and Bahar pays ${PAY.B.toFixed(2)}x of your stake on a win (stake included)${edgeTxt}. Andar is dealt first, so it wins slightly more often and pays slightly less.<br>` : '')
  + `• One side per round: tapping the other side moves your bet there. Tap the same side again to add more.<br>• Use − / + to change the bet amount (${fmt(MIN)} – ${fmt(MAX)}), then press Play.<br>• Every round is dealt by the server and is provably fair.`
  + (proof && proof.commit ? `<br><small>Last round · commit ${String(proof.commit).slice(0, 14)}…${proof.seed ? ' · server seed ' + String(proof.seed).slice(0, 14) + '…' : ''}</small>` : '');
function modal(h, extra) { $('#mbody').innerHTML = h + '<br><button onclick="closeModal()">Close</button>' + (extra || ''); $('#modal').classList.add('on'); }
function closeModal() { $('#modal').classList.remove('on'); }
function goWallet() { closeModal(); try { H.openWallet(); } catch (e) {} }
function goLobby() { closeModal(); try { H.exit('lobby'); } catch (e) {} }
function toggleSound() { $('#snd').onclick(); openMenu(); }
function openMenu() { modal('<h2>Menu</h2><button class="' + (sound ? 'on' : '') + '" onclick="toggleSound()">Sound: ' + (sound ? 'On' : 'Off') + '</button><button onclick="openInfo()">Game Info</button>', H ? '<button onclick="goWallet()">Wallet</button><button onclick="goLobby()">Back to lobby</button>' : ''); }
function openInfo() { modal(infoHtml()); }
$('#hInfo').onclick = openInfo;
$('#hMenu').onclick = openMenu;
$('#hBon').onclick = () => modal('<h2>Bonuses</h2>There is no bonus inside this game: every round pays exactly the multiples shown on the table. Platform bonuses and cashback are in your Wallet.', H ? '<button onclick="goWallet()">Wallet</button>' : '');
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };

/* sparkles + coin shower */
const cv = $('#fx'), cx = cv.getContext('2d'); let parts = [];
function sparkRegion(x, y, w, h, n) { for (let i = 0; i < n; i++) parts.push({ x: x + Math.random() * w, y: y + Math.random() * h, r: 1 + Math.random() * 3, t: Math.random() * 6, s: .03 + Math.random() * .05, k: 'sp' }); }
sparkRegion(1270, 170, 380, 260, 26); sparkRegion(150, 20, 340, 190, 22); sparkRegion(520, 40, 120, 300, 10); sparkRegion(1000, 60, 120, 300, 10);
function coins(n) { for (let i = 0; i < n; i++) parts.push({ x: 300 + Math.random() * 1100, y: -20 - Math.random() * 300, vx: (Math.random() - .5) * 2, vy: 3 + Math.random() * 5, r: 10 + Math.random() * 10, t: Math.random() * 6, k: 'coin' }); }
(function loop() { cx.clearRect(0, 0, 1672, 941);
  parts = parts.filter(p => { if (p.k === 'sp') { p.t += p.s; const a = Math.max(0, Math.sin(p.t)); cx.globalAlpha = a; cx.fillStyle = '#fff6c0'; cx.shadowColor = '#ffcf40'; cx.shadowBlur = 12;
      cx.beginPath(); cx.moveTo(p.x, p.y - p.r * 3); cx.lineTo(p.x + p.r * .5, p.y); cx.lineTo(p.x, p.y + p.r * 3); cx.lineTo(p.x - p.r * .5, p.y); cx.fill();
      cx.beginPath(); cx.moveTo(p.x - p.r * 3, p.y); cx.lineTo(p.x, p.y + p.r * .5); cx.lineTo(p.x + p.r * 3, p.y); cx.lineTo(p.x, p.y - p.r * .5); cx.fill(); cx.shadowBlur = 0; cx.globalAlpha = 1; return true; }
    p.x += p.vx; p.y += p.vy; p.vy += .12; p.t += .2; const w = Math.abs(Math.cos(p.t)) * p.r;
    cx.fillStyle = '#ffc928'; cx.strokeStyle = '#a86a00'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(p.x, p.y, Math.max(2, w), p.r, 0, 0, 7); cx.fill(); cx.stroke(); return p.y < 980; });
  requestAnimationFrame(loop); })();
renderDots(false); showBet(); showStakes();
if (H) { refresh(); } else { $('#balv').innerHTML = fmt(0) + cur; setTimeout(() => note('Open Andar Bahar from Tolo Birr'), 400); }
try { TG && TG.ready && TG.ready(); TG && TG.expand && TG.expand(); } catch (e) {}
