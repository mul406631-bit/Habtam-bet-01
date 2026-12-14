/* FISH - new animated design (cannon + swimming fish), REAL betting. The design runs in an isolated same-origin frame (fish_game/);
   every shot is a normal server round on /games/fish/round/start + /action (server RNG, house edge, balance, history, provably fair;
   see realtime_engine_v3.py and FISH_TABLE in webapp_api.py: 50 of 80 outcomes miss, the rest pay 1.5x/2x/3x/4x/8x/12x scaled by 1 - house edge).
   The frame never decides a shot or a balance: this bridge only hands it what the server returned. Opens from the lobby "Fish" card (page "fish");
   load AFTER app.js and kdm_fish.js (it replaces the old fish tank). The server allows 12 rounds per 10 s and one open round per player,
   so the frame sends shots one after another, about one per second. */
(function () {
  "use strict";
  var KEY = "fish", PAGE = "fish";
  var TIERS = [1.5, 2, 3, 4, 8, 12];   // MUST match FISH_TABLE in webapp_api.py (checked by fish_game_regression_test.py)
  var BASE_RTP = 76 / 80;              // sum(FISH_TABLE) / len(FISH_TABLE): the payout scale is (1 - house edge) / BASE_RTP
  var overlay = null, loading = false, prevGo = null, shotNo = 0;
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  async function shoot(bet) {
    var st, act, stake = Number(bet);
    try {
      shotNo++;
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, shot: 1 + (shotNo % 5), client_seed: makeClientSeed() } });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome || {}, payout = r2(act.payout);
    if (o.payout_scale && window.__fishHost) window.__fishHost.boot.scale = Number(o.payout_scale);
    return { payout: payout, base: Number(o.base_multiplier || 0), mult: Number(o.effective_multiplier || 0), round_id: st.round_id };
  }
  function leaderboard() { return apiFetch("/leaderboard/weekly"); }   // the real weekly top winners
  function playerName() {
    try { var u = window.Telegram.WebApp.initDataUnsafe.user; return String((u && (u.first_name || u.username)) || ""); } catch (_) { return ""; }
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__fishHost; } catch (_) { window.__fishHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Fish is currently unavailable."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000, edge = s.house_edge != null ? Number(s.house_edge) : 0.05;
    var ladder = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (x) { return x >= mn && x <= mx; });
    if (!ladder.length) ladder = [mn];
    var quick = [5, 10, 20, 50, 100].filter(function (x) { return ladder.indexOf(x) >= 0; });
    if (quick.length < 3) quick = ladder.slice(0, 5);
    window.__fishHost = {
      boot: { bets: ladder, quick: quick, defaultBet: ladder.indexOf(10) >= 0 ? 10 : ladder[0], min: mn, max: mx, edge: edge, rtp: r2(1 - edge),
              tiers: TIERS, scale: (1 - edge) / BASE_RTP, name: playerName() },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      shoot: shoot, leaderboard: leaderboard,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("fish_game/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "fish-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#020722";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Fish";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmFishOpen = open;
  window.setupFish = function () {};   // the old fish tank (kdm_fish.js) is replaced by this frame
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__fishWrapped) {
    window.__fishWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();      // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
