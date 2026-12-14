/* LUCKY WHEEL - animated full-art stage (design from the Lucky Wheel demo: hostess, rim bulbs, gold title, Spin Now).
   REAL BETTING: /api/games/wheel/round/start + /action. The SERVER draws one of the equally likely sectors (webapp_api.py: 20 sectors, admin-editable,
   scaled to the configured RTP) and pays bet x that sector's multiplier. This file only DRAWS what the server returned: no random result, no local
   balance, no fake players, no fake jackpot. Every label on the disc is the real multiplier from /games/wheel/settings (re-checked against the
   `prizes` list the server sends with every round). Loaded after app.js (needs apiFetch, refreshBalance, lastProfile, goToPage, makeClientSeed).
   Art: wheel_art/. Styles: kdm_wheel_stage.css. The disc is drawn live from the real prize list, so the artwork never shows a number the server will not pay. */
(function () {
  "use strict";
  var KEY = "wheel", CUR = "Br", DIR = "wheel_art/";
  var ART = { plate: "plate.jpg", hub: "hub.png", pin: "pin.png", woman: "woman.png", gold: "title_gold.png" };
  var LADDER = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  var B = { min: 1, max: 10000, prizes: null, loaded: false, busy: false, sound: true, bet: 10, shown: 0, open: false, gen: 0, last: null, hist: [], wins: [] };
  var el = {}, cv = null, ctx = null, Q = 1, raf = 0, tt0 = 0, ready = null, winTimer = 0, rnd = Math.random;
  var IM = {}, P = [];
  var $ = function (s) { return document.getElementById(s); };
  var hap = function (n) { if (typeof haptic === "function") try { haptic(n); } catch (_) {} };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function xf(m) { m = Number(m); return "x" + (Math.abs(m - Math.round(m)) < 0.005 ? String(Math.round(m)) : m >= 10 ? m.toFixed(1).replace(/\.0$/, "") : String(+m.toFixed(2))); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function walletBalance() { try { return lastProfile && isFinite(lastProfile.balance) ? Number(lastProfile.balance) : 0; } catch (_) { return 0; } }
  function N() { return B.prizes ? B.prizes.length : 20; }
  function STEP() { return 360 / N(); }
  function topMult() { return B.prizes ? Math.max.apply(null, B.prizes) : 0; }

  /* scene state */
  var theta = 0, prevTheta = 0, spinning = false, spinV = 0, anim = null, pinA = 0, lastSeg = 0, glow = 0, glowSeg = 0, henJ = 0;
  var VMAX = 1100, last = performance.now(), T0 = last, ac;

  /* ---------------- sound ---------------- */
  function snd(f, d, t, v, f2) {
    if (!B.sound) return; d = d || .1; t = t || "sine"; v = v == null ? .07 : v;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(n + d); } catch (_) {}
  }
  function jingle() { [523, 659, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { snd(f, .28, "triangle", .1); }, i * 100); }); }

  /* ---------------- art ---------------- */
  function loadArt() {
    if (ready) return ready;
    ready = Promise.all(Object.keys(ART).map(function (k) { return new Promise(function (r) { var i = new Image(); i.onload = function () { IM[k] = i; r(); }; i.onerror = function () { r(); }; i.src = DIR + ART[k]; }); }));
    return ready;
  }

  /* ---------------- the disc: drawn from the REAL prize list ---------------- */
  var COL = { blue: ["#4f8cff", "#1747c9"], red: ["#ff5a5a", "#b1141c"], green: ["#43d36a", "#0c7a2a"], purple: ["#a463ff", "#5a1fb8"], orange: ["#ffc04a", "#d86a00"], teal: ["#35d0e8", "#0a7f9a"], pink: ["#ff58b4", "#a80f66"], gold: ["#fff08a", "#e0a000"] };
  function sectorColors(pr) {
    var n = pr.length, top = Math.max.apply(null, pr), zeroCycle = ["blue", "red", "green", "pink"], zi = 0, out = [];
    for (var i = 0; i < n; i++) {
      var m = pr[i], pool;
      if (m > 0 && m >= top && top >= 5) pool = ["gold"]; else if (m >= 2.5) pool = ["purple", "pink"]; else if (m >= 1) pool = ["orange", "teal"]; else if (m > 0) pool = ["teal", "orange"]; else pool = null;
      var c;
      if (pool) c = pool[0]; else { c = zeroCycle[zi % zeroCycle.length]; zi++; }
      var prev = out[i - 1]; if (c === prev) { var alt = (pool || zeroCycle).filter(function (x) { return x !== prev; }); c = alt[0] || c; }
      if (i === n - 1 && c === out[0]) { var alt2 = (pool || zeroCycle).filter(function (x) { return x !== prev && x !== out[0]; }); c = alt2[0] || c; }
      out.push(c);
    }
    return out;
  }
  function buildDisc() {
    var pr = B.prizes; if (!pr) return; var S = 2, R = 288 * S, c = document.createElement("canvas"); c.width = c.height = 576 * S; var g = c.getContext("2d");
    var n = pr.length, st = Math.PI * 2 / n, cols = sectorColors(pr); g.translate(R, R);
    for (var i = 0; i < n; i++) {
      var a0 = i * st - Math.PI / 2 - st / 2, a1 = a0 + st, k = COL[cols[i]];
      var gr = g.createRadialGradient(0, 0, R * .2, 0, 0, R); gr.addColorStop(0, k[0]); gr.addColorStop(.55, k[0]); gr.addColorStop(1, k[1]);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a1); g.closePath(); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); var sh = g.createLinearGradient(0, 0, Math.cos(a0 + st / 2) * R, Math.sin(a0 + st / 2) * R); sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(.7, "rgba(255,255,255,.10)"); sh.addColorStop(1, "rgba(0,0,0,.18)"); g.fillStyle = sh; g.fill(); g.restore();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); g.lineWidth = 3 * S; g.strokeStyle = "rgba(255,255,255,.82)"; g.stroke();
    }
    var ring = g.createRadialGradient(0, 0, R * .93, 0, 0, R); ring.addColorStop(0, "rgba(0,0,0,0)"); ring.addColorStop(1, "rgba(0,0,0,.35)"); g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = ring; g.fill();
    g.beginPath(); g.arc(0, 0, R - 2 * S, 0, 7); g.lineWidth = 4 * S; g.strokeStyle = "#ffcf3a"; g.stroke();
    g.font = "900 " + (40 * S) + "px Impact,'Arial Black',sans-serif"; g.textAlign = "right"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (var j = 0; j < n; j++) {
      var m = pr[j], txt = xf(m), big = m >= 1, ang = j * st;
      g.save(); g.rotate(ang - Math.PI / 2);
      g.font = "900 " + ((big ? 44 : 36) * S) + "px Impact,'Arial Black',sans-serif";
      g.lineWidth = 7 * S; g.strokeStyle = "rgba(10,5,40,.85)"; g.strokeText(txt, R - 22 * S, 0);
      g.fillStyle = m > 0 ? (cols[j] === "gold" ? "#3a1c00" : "#ffffff") : "rgba(255,255,255,.92)"; g.fillText(txt, R - 22 * S, 0);
      if (cols[j] === "gold") { g.lineWidth = 0; g.fillStyle = "#fff"; g.fillText(txt, R - 22 * S, 0); g.lineWidth = 7 * S; }
      g.restore();
    }
    IM.disc = c;
  }
  function setPrizes(arr) {
    var a = (arr || []).map(Number); if (a.length < 2 || a.some(function (x) { return !isFinite(x) || x < 0; })) return false;
    if (B.prizes && B.prizes.length === a.length && B.prizes.every(function (x, i) { return Math.abs(x - a[i]) < 1e-9; })) return true;
    B.prizes = a; buildDisc(); return true;
  }

  /* ---------------- DOM ---------------- */
  function build() {
    if ($("wx")) return;
    var d = document.createElement("div"); d.id = "wx";
    d.innerHTML = '<div id="wx-blur"></div><div id="wx-stage"><canvas id="wx-c"></canvas>' +
      '<b class="t" id="wx-bal" style="left:1195px;top:32px;width:217px;height:56px;font-size:42px;justify-content:center">0.00 Br</b>' +
      '<b class="t" id="wx-lt" style="left:95px;top:400px;width:280px;height:38px;font-size:28px;justify-content:flex-start">My Spins</b>' +
      '<b class="t" id="wx-bv" style="left:198px;top:860px;width:258px;height:66px;font-size:52px;justify-content:center">10.00 Br</b>' +
      '<b class="t" id="wx-jpv" style="left:1312px;top:498px;width:300px;height:68px;font-size:44px;justify-content:center">0.00 Br</b>' +
      '<ul id="wx-pl"></ul><ul id="wx-rw"></ul>' +
      '<button type="button" class="hit" id="wx-logo" aria-label="Lobby" style="left:12px;top:12px;width:300px;height:95px;border-radius:18px"></button>' +
      '<button type="button" class="hit" id="wx-home" aria-label="Home" style="left:330px;top:12px;width:125px;height:95px;border-radius:18px"></button>' +
      '<button type="button" class="hit" id="wx-games" aria-label="Games" style="left:468px;top:12px;width:135px;height:95px;border-radius:18px"></button>' +
      '<button type="button" class="hit" id="wx-rank" aria-label="Ranking" style="left:612px;top:12px;width:150px;height:95px;border-radius:18px"></button>' +
      '<button type="button" class="hit" id="wx-bon" aria-label="Deposit" style="left:766px;top:12px;width:145px;height:95px;border-radius:18px"></button>' +
      '<button type="button" class="hit" id="wx-topup" aria-label="Wallet" style="left:1090px;top:14px;width:335px;height:92px;border-radius:30px"></button>' +
      '<button type="button" class="hit" id="wx-me" aria-label="Profile" style="left:1465px;top:10px;width:105px;height:100px;border-radius:50%"></button>' +
      '<button type="button" class="hit" id="wx-menu" aria-label="Menu" style="left:1585px;top:30px;width:70px;height:60px;border-radius:16px"></button>' +
      '<button type="button" class="hit" id="wx-minus" aria-label="minus" style="left:128px;top:864px;width:64px;height:58px;border-radius:14px"></button>' +
      '<button type="button" class="hit" id="wx-plus" aria-label="plus" style="left:476px;top:864px;width:64px;height:58px;border-radius:14px"></button>' +
      '<button type="button" class="hit" id="wx-pick" aria-label="Bet amount" style="left:198px;top:856px;width:258px;height:72px;border-radius:14px"></button>' +
      '<button type="button" class="hit" id="wx-more" aria-label="Show more" style="left:103px;top:786px;width:205px;height:42px;border-radius:20px"></button>' +
      '<button type="button" class="hit" id="wx-spin" aria-label="Spin" style="left:592px;top:826px;width:490px;height:102px;border-radius:50px"></button>' +
      '<button type="button" class="hit" id="wx-hub" aria-label="Spin" style="left:737px;top:360px;width:196px;height:196px;border-radius:50%"></button>' +
      '<button type="button" class="hit" id="wx-jp" aria-label="Prizes" style="left:1205px;top:455px;width:440px;height:125px;border-radius:30px"></button>' +
      '<button type="button" class="hit" id="wx-prizes" aria-label="My Prizes" style="left:1112px;top:838px;width:262px;height:92px;border-radius:30px"></button>' +
      '<button type="button" class="hit" id="wx-info" aria-label="Game Info" style="left:1396px;top:838px;width:260px;height:92px;border-radius:30px"></button>' +
      '<div id="wx-winpop"><small id="wx-wt">YOU WON</small><b id="wx-wv">0.00</b></div>' +
      '<div id="wx-modal"></div><div id="wx-toast"></div></div>';
    document.body.appendChild(d);
    ["blur", "stage", "c", "bal", "lt", "bv", "jpv", "pl", "rw", "winpop", "wt", "wv", "modal", "toast", "spin", "hub", "minus", "plus", "pick", "more"].forEach(function (k) { el[k] = $("wx-" + k); });
    el.root = d; cv = el.c; ctx = cv.getContext("2d");
    el.spin.onclick = el.hub.onclick = spin;
    el.minus.onclick = function () { step(-1); }; el.plus.onclick = function () { step(1); }; el.pick.onclick = betPicker;
    $("wx-logo").onclick = $("wx-home").onclick = function () { leave("lobby"); };
    $("wx-games").onclick = function () { leave("lobby"); };
    $("wx-rank").onclick = function () { leave("leaderboard"); };
    $("wx-bon").onclick = $("wx-topup").onclick = function () { leave("wallet"); };
    $("wx-me").onclick = function () { leave("profile"); };
    $("wx-menu").onclick = menu; $("wx-prizes").onclick = myPrizes; $("wx-info").onclick = $("wx-jp").onclick = info;
    el.more.onclick = function () { var on = el.pl.classList.toggle("all"); toast(on ? "Showing all your spins — scroll the list" : "Last 8 spins"); snd(500, .05, "square", .04); };
    el.modal.onclick = function (e) {
      var t = e.target; if (t === el.modal || (t.classList && t.classList.contains("x"))) { el.modal.classList.remove("show"); return; }
      var b = t.closest ? t.closest("[data-act],[data-bet]") : null; if (!b) return;
      if (b.dataset.bet) { setBet(+b.dataset.bet); el.modal.classList.remove("show"); return; }
      var a = b.dataset.act;
      if (a === "max") { var m = Math.min(B.max, Math.floor(walletBalance() * 100) / 100); setBet(m >= B.min ? m : B.min); el.modal.classList.remove("show"); }
      else if (a === "pt") info(); else if (a === "how") howTo(); else if (a === "rank") leave("leaderboard"); else if (a === "dep") leave("wallet");
      else if (a === "snd") { B.sound = !B.sound; b.textContent = soundLabel(); toast(B.sound ? "Sound ON" : "Sound OFF"); }
    };
    window.addEventListener("resize", fit);
    new MutationObserver(function () { var pg = $("page-" + KEY); if (B.open && pg && !pg.classList.contains("active")) close(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }
  function soundLabel() { return (B.sound ? "🔊" : "🔇") + " Sound: " + (B.sound ? "ON" : "OFF"); }
  function toast(t, bad) { el.toast.textContent = t; el.toast.classList.toggle("bad", !!bad); el.toast.classList.add("show"); clearTimeout(tt0); tt0 = setTimeout(function () { el.toast.classList.remove("show"); }, 2200); }
  function modal(h) { el.modal.innerHTML = '<div class="box">' + h + '<button type="button" class="x">OK</button></div>'; el.modal.classList.add("show"); }
  function fit() {
    if (!el.stage) return; var vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / 1672, vw / 941) : Math.min(vw / 1672, vh / 941);
    el.stage.style.transform = "rotate(" + (por ? 90 : 0) + "deg) scale(" + k + ")";
    Q = Math.min(2, k * (devicePixelRatio || 1)); cv.width = Math.round(1672 * Q); cv.height = Math.round(941 * Q); ctx.setTransform(Q, 0, 0, Q, 0, 0);
  }
  function setShown(v, tween) {
    var a = B.shown, b = Number(v) || 0; B.shown = b; var t0 = performance.now(), ms = tween ? 700 : 0;
    (function s(t) { var k = ms ? Math.min(1, (t - t0) / ms) : 1; var txt = fmt(a + (b - a) * k) + " " + CUR; el.bal.textContent = txt; el.bal.style.fontSize = txt.length > 16 ? "26px" : txt.length > 13 ? "32px" : txt.length > 11 ? "36px" : "42px"; if (k < 1) requestAnimationFrame(s); })(t0);
  }

  /* ---------------- bet ---------------- */
  function clampBet(v) { v = Math.round(Number(v) * 100) / 100; if (!(v >= B.min)) v = B.min; if (v > B.max) v = B.max; return v; }
  function setBet(v) { if (B.busy) return; B.bet = clampBet(v); paint(); snd(400 + Math.min(B.bet, 100) * 3, .06, "square", .04); hap("light"); }
  function step(dir) {
    if (B.busy) return; var v = B.bet, n;
    if (dir > 0) { n = LADDER.filter(function (x) { return x > v + 1e-9; })[0]; if (n == null) n = B.max; }
    else { var lo = LADDER.filter(function (x) { return x < v - 1e-9; }); n = lo.length ? lo[lo.length - 1] : B.min; }
    setBet(n);
  }
  function betPicker() {
    if (B.busy) return;
    var ch = LADDER.filter(function (x) { return x >= B.min && x <= B.max; }).map(function (x) { return '<button type="button" class="bp' + (Math.abs(x - B.bet) < 1e-9 ? " on" : "") + '" data-bet="' + x + '">' + x + "</button>"; }).join("");
    modal("<h2>Bet Amount</h2><p>" + B.min + " – " + B.max + " " + CUR + '</p><div class="bps">' + ch + '<button type="button" class="bp max" data-act="max">MAX</button></div>');
  }

  /* ---------------- panels (all real) ---------------- */
  function paint() {
    el.bv.textContent = fmt(B.bet) + " " + CUR; el.minus.disabled = el.plus.disabled = el.pick.disabled = B.busy;
    el.jpv.textContent = B.prizes ? fmt(B.bet * topMult()) + " " + CUR : "—";
    el.spin.classList.toggle("busy", B.busy);
  }
  function drawHist() {
    el.pl.innerHTML = B.hist.length ? B.hist.slice(0, 30).map(function (h, i) { return '<li class="' + (h.pay > 0 ? "w" : "") + '"><i>' + (i + 1) + '</i><span class="av">🎡</span><b>' + fmt(h.stake) + "</b><em>" + esc(xf(h.mult)) + "</em></li>"; }).join("") : '<li class="empty">Spin the wheel — your results appear here 🍀</li>';
  }
  function winnersHtml(w) {
    return w.length ? w.map(function (x) { return '<li><span class="av">' + esc(x.icon || "🏆") + "</span><b>" + esc(x.name || "Player") + "</b><em>" + fmt(x.amount) + "</em></li>"; }).join("") : '<li class="empty">No big wins yet — be the first! 🍀</li>';
  }
  function loadWins() {
    if (typeof apiFetch !== "function") return;
    apiFetch("/wins/recent").then(function (d) { B.wins = (d && d.wins || []).slice(0, 3); if (el.rw) el.rw.innerHTML = winnersHtml(B.wins); }).catch(function () { if (el.rw) el.rw.innerHTML = winnersHtml([]); });
  }
  function menu() {
    modal('<h2>🎡 Lucky Wheel</h2><div class="mn"><button type="button" data-act="pt">📖 Paytable</button><button type="button" data-act="how">❓ How to play</button><button type="button" data-act="rank">🏆 Ranking</button><button type="button" data-act="dep">➕ Deposit</button><button type="button" data-act="snd">' + soundLabel() + "</button></div>");
  }
  function myPrizes() {
    modal("<h2>🎁 My Prizes</h2>" + (B.hist.length ? B.hist.slice(0, 20).map(function (h) { return "<p>" + esc(h.t) + " — bet " + fmt(h.stake) + " · " + esc(xf(h.mult)) + " · <b>" + (h.pay > 0 ? "+" + fmt(h.pay) : "0.00") + " " + CUR + "</b></p>"; }).join("") : '<p style="opacity:.7">No spins yet — spin the wheel!</p>'));
  }
  function howTo() { modal("<h2>❓ How to play</h2><p>Choose your bet and press <b>SPIN</b>. The wheel stops on one of its sectors and pays your bet × the multiplier shown on that sector.</p><p>Every sector is equally likely. <b>x0</b> sectors pay nothing.</p><p>The result is drawn and paid by the server (provably fair seed shown after each round); the wheel only shows it.</p>"); }
  function info() {
    var pr = B.prizes; if (!pr) { toast("Loading…"); return; }
    var map = {}, sum = 0; pr.forEach(function (m) { var k = String(+m.toFixed(4)); map[k] = (map[k] || 0) + 1; sum += m; });
    var keys = Object.keys(map).sort(function (a, b) { return b - a; });
    var rows = keys.map(function (k) { return "<div><span>" + esc(xf(k)) + '<small>' + map[k] + "/" + pr.length + " sectors · " + (map[k] / pr.length * 100).toFixed(1).replace(/\.0$/, "") + "% · pays " + fmt(B.bet * k) + " " + CUR + "</small></span></div>"; }).join("");
    var proof = B.last ? '<p class="proof">Last round ' + esc(B.last.code) + " · " + esc(B.last.proof) + "</p>" : "";
    modal("<h2>ℹ️ Game Info</h2><p>Values are multiples of your bet (" + fmt(B.bet) + " " + CUR + "), house edge already applied. Return to player: <b>" + (sum / pr.length * 100).toFixed(1).replace(/\.0$/, "") + "%</b>.</p>" + '<div class="pt">' + rows + "</div>" + proof);
  }
  function load() {
    if (B.loaded && B.prizes) return Promise.resolve();
    return apiFetch("/games/" + KEY + "/settings").then(function (s) {
      B.min = Number(s.min_stake) || 1; B.max = Number(s.max_stake) || 10000;
      var wp = s.wheel_prizes || (s.settings && s.settings.wheel_prizes); setPrizes(wp);
      B.loaded = true;
    }).catch(function () { B.loaded = true; });
  }

  /* ---------------- open / close ---------------- */
  function open() {
    build(); B.open = true; el.root.classList.add("on"); document.documentElement.style.overflow = "hidden";
    B.bet = clampBet(B.bet); fit(); last = performance.now(); T0 = last; if (!raf) raf = requestAnimationFrame(loop);
    loadArt().then(function () { if (B.open) el.blur.style.backgroundImage = "url(" + DIR + ART.plate + ")"; });
    setShown(walletBalance(), false); drawHist(); paint(); loadWins(); clearInterval(winTimer); winTimer = setInterval(loadWins, 25000);
    try { if (typeof refreshBalance === "function") refreshBalance().then(function () { if (!B.busy) setShown(walletBalance(), true); }).catch(function () {}); } catch (_) {}
  }
  function close() {
    if (!B.open) return; B.open = false; B.gen++; B.busy = false; spinning = false; anim = null; clearInterval(winTimer);
    el.root.classList.remove("on"); el.modal.classList.remove("show"); document.documentElement.style.overflow = "";
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function leave(page) { var p = typeof page === "string" ? page : "lobby"; close(); try { goToPage(p); } catch (_) {} }

  window.setupWheel = async function () {
    var root = document.getElementById(KEY + "-controls");
    ["-scene", "-play", "-result", "-road", "-board"].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    if (root) root.innerHTML = "";
    open();
    await Promise.all([load(), loadArt()]); if (!B.open) return;
    B.bet = clampBet(B.bet); paint();
  };

  /* ---------------- FX ---------------- */
  function burst(x, y, t, n) { for (var i = 0; i < n; i++) { var a = rnd() * 6.283, s = 2 + rnd() * (t === "sp" ? 6 : 10); P.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (t === "sp" ? 0 : 7), t: t, l: 1, r: t === "coin" ? 9 + rnd() * 7 : 2 + rnd() * 4, ph: rnd() * 6, c: "hsl(" + [48, 320, 190, 280, 130][i % 5] + ",100%,65%)" }); } }
  function rain(n) { for (var i = 0; i < n; i++) P.push({ x: rnd() * 1672, y: -20 - rnd() * 400, vx: (rnd() - .5) * 2, vy: 3 + rnd() * 4, t: "coin", l: 1, r: 9 + rnd() * 7, ph: rnd() * 6 }); }
  function drawFX(dt) {
    for (var i = P.length - 1; i >= 0; i--) {
      var p = P[i]; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.t === "sp" ? .05 : .3) * dt * 60; p.ph += .2 * dt * 60; p.l -= (p.t === "sp" ? .025 : .004) * dt * 60;
      if (p.l <= 0 || p.y > 960) { P.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, p.l * 2);
      if (p.t === "coin") { ctx.fillStyle = "#ffc61f"; ctx.strokeStyle = "#b36a00"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(p.ph)) + .5, p.r, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      else { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.l, 0, 7); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
    }
    ctx.globalAlpha = 1;
  }
  var HS = [[625, 150], [1030, 145], [1150, 235], [1235, 250], [1620, 250], [1440, 300], [480, 690], [1150, 700], [540, 640], [1100, 660], [600, 180], [300, 70], [1300, 150]];
  var STR = []; for (var si = 0; si < 30; si++) { var q = HS[si % HS.length]; STR.push({ x: q[0] + (rnd() - .5) * 50, y: q[1] + (rnd() - .5) * 50, p: rnd() * 6, s: 5 + rnd() * 9 }); }
  var TC = document.createElement("canvas"); TC.width = 440; TC.height = 350; var tc = TC.getContext("2d");
  var ease = function (x, p) { return 1 - Math.pow(1 - x, p || 3.6); };

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!ctx || !IM.plate) { last = now; return; }
    var dt = Math.min(.05, (now - last) / 1000); last = now; var t = (now - T0) / 1000;
    ctx.clearRect(0, 0, 1672, 941);
    if (henJ > 0) henJ = Math.max(0, henJ - dt); if (glow > 0 && !B.busy) glow = Math.max(0, glow - dt * .25);
    if (anim) {
      var x = Math.min(1, (now - anim.t0) / anim.T); theta = anim.from + (anim.to - anim.from) * ease(x, anim.p);
      if (x >= 1) { var a = anim; anim = null; spinning = false; spinV = 0; if (a.done) a.done(); }
    } else if (spinning) { spinV = Math.min(VMAX, spinV + 2200 * dt); theta += spinV * dt; }
    var w = (theta - prevTheta) / Math.max(dt, .001); prevTheta = theta;
    var n = N(), stp = 360 / n, seg = Math.round((((-theta % 360) + 360) % 360) / stp) % n;
    if (seg !== lastSeg) { lastSeg = seg; pinA = .32; if (spinning || anim) { snd(900 + rnd() * 80, .03, "square", .05); hap("light"); } }
    pinA *= Math.exp(-dt * 9);
    ctx.drawImage(IM.plate, 0, 0, 1672, 941);
    if (IM.woman) { var pop = henJ > 0 ? Math.abs(Math.sin((1.6 - henJ) * 6)) * .02 * Math.min(1, henJ * 1.5) : 0; ctx.save(); ctx.translate(205, 396); ctx.rotate(Math.sin(t * .9) * .002); var gs = 1 + Math.sin(t * 1.6) * .003 + pop; ctx.scale(gs, gs); ctx.drawImage(IM.woman, -195, -288, 390, 288); ctx.restore(); }
    var drawDisc = function (a, al) { ctx.save(); ctx.globalAlpha = al; ctx.translate(835, 458); ctx.rotate(a * Math.PI / 180); ctx.drawImage(IM.disc, -288, -288, 576, 576); ctx.restore(); };
    if (IM.disc) { if (Math.abs(w) > 500) { drawDisc(theta, 1); drawDisc(theta - w * .012, .3); drawDisc(theta - w * .024, .18); } else drawDisc(theta, 1); }
    else { ctx.fillStyle = "#1b0d4d"; ctx.beginPath(); ctx.arc(835, 458, 288, 0, 7); ctx.fill(); }
    if (IM.hub) ctx.drawImage(IM.hub, 835 - 106, 458 - 106);
    if (glow > 0 && !anim && IM.disc) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(835, 458); ctx.fillStyle = "rgba(255,255,200," + ((.18 + .14 * Math.sin(t * 8)) * Math.min(1, glow * 2)) + ")"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 288, -Math.PI / 2 - Math.PI / n, -Math.PI / 2 + Math.PI / n); ctx.closePath(); ctx.fill(); ctx.restore(); }
    if (IM.pin) { ctx.save(); ctx.translate(836, 126); ctx.rotate(-pinA); ctx.drawImage(IM.pin, 786 - 836, 92 - 126); ctx.restore(); }
    ctx.globalCompositeOperation = "lighter";
    for (var k = 0; k < 36; k++) { var ba = k * Math.PI / 18, bx = 835 + Math.sin(ba) * 318, by = 458 - Math.cos(ba) * 318, v = .1 + .5 * Math.max(0, Math.sin(t * (B.busy ? 14 : 5) - k * .5)) + (glow > 0 ? .25 * Math.sin(t * 12 + k) : 0); var g = ctx.createRadialGradient(bx, by, 0, bx, by, 18); g.addColorStop(0, "rgba(255,244,170," + Math.max(0, v) + ")"); g.addColorStop(1, "#fff0"); ctx.fillStyle = g; ctx.fillRect(bx - 18, by - 18, 36, 36); }
    if (IM.gold) { tc.globalCompositeOperation = "source-over"; tc.clearRect(0, 0, 440, 350); var sx = ((t * 300) % 1200) - 300, gr = tc.createLinearGradient(sx, 0, sx + 130, 90); gr.addColorStop(0, "#fff0"); gr.addColorStop(.5, "#ffffffcc"); gr.addColorStop(1, "#fff0"); tc.fillStyle = gr; tc.fillRect(0, 0, 440, 350); tc.globalCompositeOperation = "destination-in"; tc.drawImage(IM.gold, 0, 0); ctx.drawImage(TC, 1210, 100); }
    { var g2 = ctx.createRadialGradient(838, 878, 30, 838, 878, 300); g2.addColorStop(0, "rgba(120,255,90," + (B.busy ? .03 : .1 + .07 * Math.sin(t * 3)) + ")"); g2.addColorStop(1, "#5aff3a00"); ctx.fillStyle = g2; ctx.fillRect(520, 800, 640, 140); }
    ctx.strokeStyle = "#fff"; STR.forEach(function (s) { var a = Math.max(0, Math.sin(t * 2.2 + s.p)); if (a < .05) return; ctx.globalAlpha = a * .9; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x - s.s, s.y); ctx.lineTo(s.x + s.s, s.y); ctx.moveTo(s.x, s.y - s.s); ctx.lineTo(s.x, s.y + s.s); ctx.stroke(); });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    if (B.busy) { ctx.fillStyle = "rgba(0,40,0,.28)"; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(594, 828, 486, 98, 48); else ctx.rect(594, 828, 486, 98); ctx.fill(); }
    drawFX(dt);
  }

  /* ---------------- one real round ---------------- */
  function showPop(small, big, lose) { el.wt.textContent = small; el.wv.innerHTML = big; el.winpop.classList.toggle("lose", !!lose); var p = el.winpop; p.classList.remove("show"); void p.offsetWidth; p.classList.add("show"); }
  async function spin() {
    if (B.busy || !B.open) return;
    if (!B.prizes) { toast("Loading…"); try { await load(); } catch (_) {} paint(); if (!B.prizes) { toast("Could not load the wheel — check your connection", true); return; } }
    var stake = B.bet;
    if (!(stake > 0)) { toast("Enter a valid bet", true); return; }
    if (stake < B.min || stake > B.max) { toast("Bet must be " + B.min + " – " + B.max + " " + CUR, true); return; }
    if (walletBalance() < stake) { toast("Not enough balance — deposit to play", true); hap("error"); return; }
    var gen = ++B.gen; B.busy = true; glow = 0; el.winpop.classList.remove("show"); paint();
    var before = walletBalance(), st = null, act = null, err = null, done = false;
    var srv = (async function () {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, client_seed: makeClientSeed() } });
      if (gen === B.gen) { setShown(before - stake, true); B.last = { code: st.round_code || "", proof: "COMMIT " + String(st.seed_commit || st.commitment || "").slice(0, 16) + "…" }; }
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
      var o = act.outcome || {}; if (!(Number(o.sector) >= 1)) throw new Error("bad server result");
    })();
    srv.then(function () { done = true; }, function (e) { err = e; done = true; });
    snd(300, .4, "sawtooth", .05, 700); hap("medium"); spinning = true; spinV = 0; var t0 = Date.now();
    while (!(done && Date.now() - t0 >= 900)) { await sleep(40); if (gen !== B.gen || !B.open) return; }
    if (err) {
      anim = { t0: performance.now(), T: 800, from: theta, to: theta + spinV * .3, p: 2.5, seg: -1 };
      B.busy = false; paint(); toast(String((err && err.message) || err), true); hap("error");
      try { await refreshBalance(); } catch (_) {} setShown(walletBalance(), true); return;
    }
    var o = act.outcome || {}; if (Array.isArray(o.prizes)) setPrizes(o.prizes);
    var n = N(), stp = 360 / n, idx = Math.max(0, Math.min(n - 1, Number(o.sector) - 1));
    var target = -idx * stp + (rnd() - .5) * stp * .6, from = theta, v0 = Math.max(spinV, 300), p = 3.6;
    var D = Math.ceil((from + 720 - target) / 360) * 360 + target - from, T = p * D / v0 * 1000;
    while (T < 3200) { D += 360; T = p * D / v0 * 1000; } if (T > 6500) T = 6500;
    await new Promise(function (res) { anim = { t0: performance.now(), T: T, from: from, to: from + D, p: p, seg: idx, done: res }; });
    if (gen !== B.gen || !B.open) return;
    var pay = Number(act.payout || 0), mult = Number(o.multiplier || 0), now = new Date();
    B.hist.unshift({ stake: stake, mult: mult, pay: pay, t: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }); B.hist.length = Math.min(B.hist.length, 30); drawHist();
    if (act.server_seed && B.last) B.last.proof = "SERVER SEED " + String(act.server_seed).slice(0, 16) + "…";
    glowSeg = idx;
    if (pay > 0) {
      glow = 1; var big = mult >= 5;
      showPop(pay > stake ? (big ? "BIG WIN!" : "YOU WON") : "RETURNED", fmt(pay) + '<span class="cur">' + CUR + "</span>");
      burst(835, 240, "coin", big ? 40 : 16); burst(835, 240, "sp", 40); if (mult >= 3) rain(40); jingle(); hap(pay > stake ? "success" : "light"); henJ = 1.6;
    } else { showPop(xf(mult), "No win", true); snd(200, .4, "sawtooth", .06, 80); hap("error"); }
    try { await refreshBalance(); setShown(walletBalance(), true); } catch (_) { setShown(before - stake + pay, true); }
    loadWins();
    await sleep(1500); if (gen !== B.gen) return;
    B.busy = false; paint();
  }
})();
