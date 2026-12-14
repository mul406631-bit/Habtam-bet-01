/* CHICKEN ROAD (lava farm design, v3) -- game key "chicken2".
   Presentation only: every hop is a server-side roll (POST /games/chicken2/round/<id>/action) and the multiplier after n safe
   hops = RTP / p^n, so every number shown is exactly what is paid. Nothing here decides an outcome.
   Design: cr3_* assets + chicken_road_v3.css (scoped under #page-chicken2). Loaded after app.js. */
(function () {
  "use strict";
  var KEY = "chicken2", MAX = 7, SLOTS = 6, P = { calm: 0.80, rush: 0.59 };   // MUST match CHICKEN2_* in realtime_engine_v3.py
  var LV = [["calm", "Calm"], ["rush", "Rush"]], AUTO = [0, 1.5, 2, 3, 5, 10];
  var S = { level: "calm", rtp: 0.95, min: 1, max: 10000, busy: false, round: null, over: null, auto: 5, autoRun: false, sound: true, proof: "", timer: 0 };
  var root = null, ac = null;

  var $ = function (s) { return root.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
  var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var fx = function (m) { return Number(m).toFixed(2) + "x"; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var hap = function (n) { if (typeof haptic === "function") try { haptic(n); } catch (_) {} };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var mult = function (lv, n) { return S.rtp / Math.pow(P[lv], n); };
  function lvMult(lv) { var a = []; for (var i = 1; i <= MAX; i++) a.push(mult(lv, i)); return a; }

  // chicken sits on each visible slot (left% / bottom% of the scene) -- same layout as the design mock-up
  var CH_L = [3, 26, 46, 20, 50, 67], CH_B = [15, 29, 43, 57, 70, 81];

  /* ---------- tiny synthesized sound effects (no audio files) ---------- */
  function beep(f, d, type, vol, slide) {
    if (!S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (_) {}
  }
  var sfx = {
    hop: function () { beep(420, 0.14, "square", 0.05, 760); },
    burn: function () { beep(300, 0.5, "sawtooth", 0.08, 60); },
    cash: function () { beep(660, 0.12, "triangle", 0.09); setTimeout(function () { beep(990, 0.22, "triangle", 0.09); }, 110); },
    click: function () { beep(520, 0.05, "sine", 0.04); }
  };

  /* ---------- markup ---------- */
  var A = "cr3_";
  function pillars() {
    var h = "";
    for (var i = 0; i < SLOTS; i++) h += '<button type="button" class="pillar p' + i + '" data-slot="' + i + '"><span class="stone-top"></span><span class="stone-face"></span><span class="multiplier-tag">1.00x</span></button>';
    return h;
  }
  function template() {
    var lv = LV.map(function (l) { return '<button type="button" data-l="' + l[0] + '">' + l[1] + "</button>"; }).join("");
    var au = AUTO.map(function (a) { return '<option value="' + a + '">' + (a ? a.toFixed(2) + "x" : "OFF") + "</option>"; }).join("");
    return '<main class="game" aria-label="Chicken Road">' +
      '<header class="topbar">' +
        '<button class="brand" type="button" data-r="back" aria-label="Lobby"><span class="brand-back">‹</span><img class="brand-crown" src="' + A + 'logo.svg" alt=""><span>Tolo<br>Birr</span></button>' +
        '<div class="title"><span class="title-wing">✦</span> CHICKEN ROAD <span class="title-wing">✦</span></div>' +
        '<button class="wallet" type="button" data-r="wallet" aria-label="Deposit"><span aria-hidden="true">▣</span><strong><span data-r="balance">0.00</span> <small>ETB</small></strong></button>' +
        '<button class="avatar" type="button" aria-label="Game info" data-r="help"><img src="' + A + 'avatar.svg" alt=""></button>' +
      "</header>" +
      '<section class="statusbar">' +
        '<button class="status-pill players" data-r="wins" type="button"><i></i> 🏆 Wins</button>' +
        '<div class="jackpot"><div class="jp-top"><img class="jackpot-crown" src="' + A + 'crown.svg" alt=""><span>MAX WIN</span><img class="coin-icon" src="' + A + 'coin.svg" alt=""></div><b data-r="top">x0.00</b></div>' +
        '<div class="status-actions"><button class="round-button" data-r="sound" type="button" aria-label="Sound">♫</button><button class="round-button" data-r="help2" type="button" aria-label="Game info"><img src="' + A + 'gear.svg" alt=""></button></div>' +
      "</section>" +
      '<section class="scene">' +
        '<div class="farm"></div><div class="sun-glow"></div><div class="cloud cloud-one"></div><div class="cloud cloud-two"></div>' +
        '<div class="lava"><div class="lava-fall fall-a"></div><div class="lava-fall fall-b"></div><div class="lava-bubbles"><b>◦</b><b>•</b><b>◦</b><b>•</b><b>◦</b></div><div class="embers"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>' +
        '<div class="lvl" data-r="lvl">' + lv + "</div>" +
        '<div class="path" data-r="path">' + pillars() + "</div>" +
        '<div class="next-sign"><span>Next Multiplier</span><b data-r="next">1.00x</b><i>↑</i></div>' +
        '<img class="chicken" src="' + A + 'chicken.svg" alt="Chicken" data-r="chicken">' +
        '<div class="hop-dust" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<div class="message" data-r="msg" aria-live="polite"></div>' +
        '<div class="proof" data-r="proof"></div>' +
        '<div class="leaderboard overlay" data-r="wins-ov" hidden><div class="overlay-card"><button class="overlay-close" data-close="wins-ov" aria-label="Close">×</button><h2>🏆 Recent Wins</h2><div class="leader-list" data-r="wins-list"></div></div></div>' +
        '<div class="info overlay" data-r="info-ov" hidden><div class="overlay-card"><button class="overlay-close" data-close="info-ov" aria-label="Close">×</button><h2>🐔 Chicken Road</h2>' +
          "<p>Stake ያስገቡ፣ Calm ወይም Rush ይምረጡ፣ ከዚያ GO ወይም ቀጣዩን ድንጋይ ይንኩ። እያንዳንዱ ደህና ዝላይ ማባዣውን ይጨምራል፤ ላቫው ከያዘዎት ዙሩ ይጠፋል። ከመጀመሪያው ደህና ዝላይ በኋላ በማንኛውም ጊዜ Cash Out ያድርጉ።</p>" +
          "<p><b>Auto Stop</b> — የመረጡት ማባዣ ላይ ሲደርሱ በራሱ Cash Out ያደርጋል። <b>Auto</b> — ዙሩን በራሱ እየዘለለ ይጫወታል፤ <b>Stop</b> ሲጫኑ ያቆማል።</p>" +
          "<p>ማባዣ = RTP ÷ (የደህንነት ዕድል)<sup>ዝላይ</sup>። እያንዳንዱ ዝላይ በሰርቨር ይወሰናል፤ የሚታየው ሁሉ እውነተኛ ክፍያ ነው።</p>" +
          '<button class="show-more" data-close="info-ov">Got it</button></div></div>' +
      "</section>" +
      '<footer class="controls">' +
        '<div class="bet-panel"><label for="chicken2-stake">Your Bet</label><div class="bet-row"><button class="stepper" type="button" data-d="-1" aria-label="Decrease bet">−</button><input id="chicken2-stake" class="game-stake" type="number" inputmode="decimal" min="0.01" step="0.01" value="50"><button class="stepper" type="button" data-d="1" aria-label="Increase bet">+</button></div></div>' +
        '<button class="cashout" type="button" data-r="cash"><span>Cash Out</span><strong><b data-r="m">1.00x</b> <i>→</i> <b><span data-r="win">—</span> ETB</b></strong></button>' +
        '<div class="auto-panel"><label for="cr3-auto">Auto Stop</label><select id="cr3-auto" data-r="auto" aria-label="Auto stop multiplier">' + au + "</select></div>" +
        '<button class="stop-button" type="button" data-r="stop"><span class="stop-square"></span><strong>Stop</strong></button>' +
      "</footer></main>";
  }

  /* ---------- view ---------- */
  function say(t, ms) {
    var e = $('[data-r="msg"]'); e.textContent = t || "";
    if (t) setTimeout(function () { if (e.textContent === t) e.textContent = ""; }, ms || 2400);
  }
  function view() {
    var r = S.round, o = S.over, lv = r ? r.level : (o ? o.level : S.level);
    var ms = r ? r.mult : (o ? o.mult : lvMult(lv)), prog = r ? r.progress : (o ? o.progress : 0), hit = (o && o.hit) ? o.hit : 0;
    var stake = r ? r.stake : (o ? o.stake : (Number($("#chicken2-stake").value) || 0));
    return { r: r, o: o, lv: lv, ms: ms, prog: prog, hit: hit, stake: stake, pos: hit || prog };
  }
  function paint() {
    var v = view(), live = !!v.r, pos = v.pos, lost = !!v.hit;
    var first = Math.max(0, Math.min(MAX - (SLOTS - 1), pos - 2)), slot = pos - first;
    var path = $('[data-r="path"]'), prevFirst = path.dataset.first;
    path.dataset.first = first; if (prevFirst != null && Number(prevFirst) !== first) { path.classList.remove("shift"); void path.offsetWidth; path.classList.add("shift"); }
    var goNode = (pos < MAX && !lost && !S.autoRun) ? pos + 1 : -1;
    $$(".pillar").forEach(function (p, i) {
      var n = first + i, m = n === 0 ? 1 : v.ms[n - 1];
      p.querySelector(".multiplier-tag").textContent = fx(m);
      p.setAttribute("aria-label", "Stone " + n + ", " + fx(m));
      p.dataset.step = n;
      p.classList.toggle("current", n === pos && !lost);
      p.classList.toggle("cleared", n < pos && n >= 0);
      p.classList.toggle("crumbling", lost && n === pos);
      var chip = p.querySelector(".go-chip");
      if (n === goNode) { if (!chip) { chip = document.createElement("span"); chip.className = "go-chip"; chip.textContent = "GO"; p.appendChild(chip); } }
      else if (chip) chip.remove();
    });
    var ch = $('[data-r="chicken"]'); ch.style.left = CH_L[Math.max(0, Math.min(SLOTS - 1, slot))] + "%"; ch.style.bottom = CH_B[Math.max(0, Math.min(SLOTS - 1, slot))] + "%";
    var m = v.prog ? v.ms[v.prog - 1] : 1;
    $('[data-r="m"]').textContent = fx(m);
    var win = live ? (v.prog ? v.stake * m : 0) : (v.o && v.o.won ? v.o.payout : 0);
    $('[data-r="win"]').textContent = win > 0 ? fmt(win) : "—";
    $('[data-r="next"]').textContent = (!lost && pos < MAX) ? fx(v.ms[pos]) : "—";
    $('[data-r="top"]').textContent = fx(v.ms[MAX - 1]);
    $$("[data-l]").forEach(function (b) { b.classList.toggle("on", b.dataset.l === v.lv); b.disabled = live || S.busy; });
    $$(".stepper").forEach(function (b) { b.disabled = live || S.busy; }); $("#chicken2-stake").disabled = live || S.busy;
    $('[data-r="cash"]').disabled = S.busy || !live || v.prog < 1;
    var st = $('[data-r="stop"]'); st.classList.toggle("auto-idle", !S.autoRun);
    st.innerHTML = S.autoRun ? '<span class="stop-square"></span><strong>Stop</strong>' : '<span class="stop-tri"></span><strong>Auto</strong>';
    st.disabled = !S.autoRun && (S.busy || (live && v.prog >= MAX));
    $('[data-r="auto"]').value = String(S.auto);
    $('[data-r="sound"]').style.opacity = S.sound ? 1 : 0.45;
  }
  function syncBalance() { try { if (typeof lastProfile !== "undefined" && lastProfile) $('[data-r="balance"]').textContent = fmt(lastProfile.balance); } catch (_) {} }
  async function refreshBal() { try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {} syncBalance(); }
  function coins(n) {
    var sc = root.querySelector(".scene"), ch = $('[data-r="chicken"]'), a = ch.getBoundingClientRect(), b = sc.getBoundingClientRect();
    for (var i = 0; i < n; i++) {
      var c = document.createElement("img"); c.src = A + "coin.svg"; c.alt = ""; c.className = "coin-flight";
      c.style.left = (a.left - b.left + a.width / 2) + "px"; c.style.top = (a.top - b.top + a.height / 2) + "px";
      c.style.setProperty("--x", Math.round((Math.random() - 0.5) * 190) + "px"); c.style.setProperty("--y", Math.round(-70 - Math.random() * 140) + "px");
      c.style.animationDelay = (i * 35) + "ms"; sc.appendChild(c); setTimeout(function (el) { el.remove(); }.bind(null, c), 1200);
    }
  }
  function banner(t) {
    var b = document.createElement("div"); b.className = "win-banner"; b.textContent = t; root.querySelector(".scene").appendChild(b); setTimeout(function () { b.remove(); }, 1800);
  }

  /* ---------- server round ---------- */
  function adopt(d) {
    var st = d.state || {}, inp = st.input || {}; S.level = inp.difficulty || S.level; S.over = null;
    S.round = { id: d.round_id, stake: Number(d.stake), level: S.level, progress: Number(st.progress || 0), mult: st.multipliers || lvMult(S.level) };
  }
  async function resync() { try { var d = await apiFetch("/games/" + KEY + "/active"); if (d && d.round_id && d.status === "ACTIVE") adopt(d); else S.round = null; } catch (_) {} }
  function scheduleReset(ms) {
    clearTimeout(S.timer); S.timer = setTimeout(function () { if (!S.round) { S.over = null; root.classList.remove("burned"); paint(); } }, ms);
  }
  async function start() {
    var inp = $("#chicken2-stake"), stake = Number(inp.value);
    if (!(stake > 0)) { say("❌ የBet መጠን ትክክል ያስገቡ"); return false; }
    if (stake < S.min || stake > S.max) { say("❌ Bet ከ " + S.min + " እስከ " + S.max + " ብር መሆን አለበት", 3200); return false; }
    clearTimeout(S.timer); S.over = null; root.classList.remove("burned"); S.proof = ""; $('[data-r="proof"]').textContent = "";
    try {
      var r = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, difficulty: S.level, client_seed: makeClientSeed() } });
      var st = r.state || {}; S.round = { id: r.round_id, stake: stake, level: S.level, progress: 0, mult: st.multipliers || lvMult(S.level) };
      $('[data-r="proof"]').textContent = "ROUND " + (r.round_code || "") + " · COMMIT " + String(r.seed_commit || "").slice(0, 16) + "…";
      refreshBal(); return true;
    } catch (e) { say("❌ " + e.message, 3200); return false; }
  }
  function finish(a, hit) {
    var r = S.round, o = a.outcome || {}, won = a.status === "WON", pay = Number(a.payout || 0);
    S.over = { level: r.level, mult: r.mult, progress: Number(o.steps_cleared != null ? o.steps_cleared : r.progress), hit: hit || 0, won: won, payout: pay, stake: r.stake };
    S.round = null; S.autoRun = false;
    if (o.server_seed) $('[data-r="proof"]').textContent = "ROUND " + (a.round_code || "") + " · SERVER SEED " + String(o.server_seed).slice(0, 16) + "…";
    if (won) { say("+" + fmt(pay) + " ETB", 2600); coins(pay >= r.stake * 3 ? 14 : 7); if (pay >= r.stake * 3) banner("BIG WIN"); sfx.cash(); hap("success"); scheduleReset(2400); }
    else { root.classList.add("burned"); say("🔥 BURNED  -" + fmt(r.stake) + " ETB", 2400); sfx.burn(); hap("error"); scheduleReset(1900); }
    refreshBal();
  }
  // one hop; returns "safe" | "lost" | "won" | "err"
  async function stepOnce() {
    var r = S.round; if (!r) return "err";
    try {
      var a = await apiFetch("/games/" + KEY + "/round/" + r.id + "/action", { method: "POST", json: { action: "step" } });
      if (a.status === "ACTIVE") {
        r.progress = a.progress; hap("light"); sfx.hop();
        root.classList.add("hopping"); setTimeout(function () { root.classList.remove("hopping"); }, 600); return "safe";
      }
      if (a.status === "LOST") { finish(a, a.outcome && a.outcome.hit_step); return "lost"; }
      if (a.status === "WON") { r.progress = a.progress || MAX; finish(a, 0); return "won"; }
      return "err";
    } catch (e) { say("❌ " + e.message, 3200); await resync(); return "err"; }
  }
  function curMult() { var r = S.round; return r && r.progress ? r.mult[r.progress - 1] : 1; }
  // GO: opens the round if none is running, then asks the server for one hop; applies Auto Stop after a safe hop.
  async function hop() {
    if (S.busy) return false; S.busy = true; paint();
    var res = "err";
    try {
      if (!S.round) { if (!(await start())) { S.busy = false; paint(); return false; } paint(); }
      res = await stepOnce();
    } finally { S.busy = false; paint(); }
    if (res === "safe" && S.auto > 0 && curMult() >= S.auto - 1e-9) { await cash(); return false; }
    return res === "safe";
  }
  async function cash() {
    var r = S.round; if (!r || S.busy || r.progress < 1) return;
    S.autoRun = false; S.busy = true; paint(); hap("medium");
    try { finish(await apiFetch("/games/" + KEY + "/round/" + r.id + "/action", { method: "POST", json: { action: "cashout" } }), 0); }
    catch (e) { say("❌ " + e.message, 3200); await resync(); }
    S.busy = false; paint();
  }
  async function autoToggle() {
    if (S.autoRun) { S.autoRun = false; paint(); say("Auto ቆሟል"); return; }
    if (!(S.auto > 0)) { say("መጀመሪያ Auto Stop ይምረጡ", 2800); return; }
    if (S.busy) return;
    S.autoRun = true; paint();
    while (S.autoRun) {
      var go = await hop();
      if (!go) break;
      await sleep(900);
    }
    S.autoRun = false; paint();
  }

  /* ---------- overlays ---------- */
  async function showWins() {
    var ov = $('[data-r="wins-ov"]'), list = $('[data-r="wins-list"]'); ov.hidden = false; list.innerHTML = '<div class="empty">…</div>';
    try {
      var d = await apiFetch("/wins/recent"), w = (d && d.wins) || [];
      list.innerHTML = w.length ? w.slice(0, 15).map(function (x, i) {
        return '<div class="leader-row"><span class="rank">' + (i + 1) + '</span><span class="face">' + esc(x.icon || "🎉") + "</span><strong>" + esc(x.name) + "<small>" + esc(x.game_name || "") + "</small></strong><b>" + (x.multiplier ? fx(x.multiplier) + " · " : "") + fmt(x.amount) + "</b></div>";
      }).join("") : '<div class="empty">ገና ምንም አሸናፊ የለም</div>';
    } catch (_) { list.innerHTML = '<div class="empty">ማምጣት አልተቻለም</div>'; }
  }

  /* ---------- setup (called by app.js every time the page opens) ---------- */
  window.setupChicken2 = async function () {
    var host = document.getElementById(KEY + "-controls"); if (!host) return;
    [ "-scene", "-play", "-result" ].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    var pg = document.getElementById("page-" + KEY); if (pg) pg.classList.add("cr3page");
    if (!host.dataset.cr3) {
      host.dataset.cr3 = "1"; host.innerHTML = template(); root = host.firstChild;
      $$("[data-l]").forEach(function (b) { b.addEventListener("click", function () { if (S.busy || S.round) return; sfx.click(); S.level = b.dataset.l; S.over = null; paint(); }); });
      $$(".pillar").forEach(function (p) { p.addEventListener("click", function () { if (S.autoRun) return; var n = Number(p.dataset.step), vw = view(); if (n === vw.pos + 1 && !vw.hit) hop(); }); });
      $$(".stepper").forEach(function (b) {
        b.addEventListener("click", function () {
          if (S.busy || S.round) return; var i = $("#chicken2-stake"), v = Number(i.value) || 0, st = v < 20 ? 1 : v < 100 ? 5 : v < 500 ? 10 : 50;
          i.value = Math.max(S.min, Math.min(S.max, v + Number(b.dataset.d) * st)); hap("light"); sfx.click(); paint();
        });
      });
      var inp = $("#chicken2-stake");
      inp.addEventListener("input", function () { paint(); });
      inp.addEventListener("change", function () { var v = Number(inp.value) || S.min; inp.value = Math.max(S.min, Math.min(S.max, v)); paint(); });
      $('[data-r="cash"]').addEventListener("click", function () { sfx.click(); cash(); });
      $('[data-r="stop"]').addEventListener("click", function () { sfx.click(); autoToggle(); });
      $('[data-r="auto"]').addEventListener("change", function (e) { S.auto = Number(e.target.value) || 0; paint(); });
      $('[data-r="sound"]').addEventListener("click", function () { S.sound = !S.sound; if (S.sound) sfx.click(); paint(); });
      $('[data-r="help"]').addEventListener("click", function () { $('[data-r="info-ov"]').hidden = false; });
      $('[data-r="help2"]').addEventListener("click", function () { $('[data-r="info-ov"]').hidden = false; });
      $('[data-r="wins"]').addEventListener("click", showWins);
      $('[data-r="wallet"]').addEventListener("click", function () { if (!S.round && typeof goToPage === "function") goToPage("wallet"); });
      $('[data-r="back"]').addEventListener("click", function () { S.autoRun = false; if (typeof goToPage === "function") goToPage("lobby"); });
      $$("[data-close]").forEach(function (b) { b.addEventListener("click", function () { $('[data-r="' + b.dataset.close + '"]').hidden = true; }); });
    } else { root = host.firstChild; }
    S.autoRun = false; syncBalance(); paint();
    try { var s = await apiFetch("/games/" + KEY + "/settings"); S.rtp = Number(s.rtp) || (1 - Number(s.house_edge || 0.05)); S.min = Number(s.min_stake) || 1; S.max = Number(s.max_stake) || 10000; } catch (_) {}
    if (!S.round) { try { var d = await apiFetch("/games/" + KEY + "/active"); if (d && d.round_id && d.status === "ACTIVE") adopt(d); } catch (_) {} }
    paint(); refreshBal();
  };
})();
