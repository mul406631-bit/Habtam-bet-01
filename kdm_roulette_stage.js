/* Roulette - new animated design (AddisRoulette demo, kept as sent), REAL betting. The design runs in an isolated same-origin frame (roulette_stage/);
   every Spin is a normal server round on /games/roulette/round/start + /action (server RNG, wallet, history, provably fair - unchanged engine in
   new_games_math.py / realtime_engine_v3.py: American wheel 0 and 00, ONE bet per round, pays 36x / 3x / 2x gross, zeros lose all outside bets).
   The frame never decides a number, a payout or the balance: this bridge only hands it the server result. If the frame cannot load, the previous
   Roulette screen (kdm_roulette.js) is used instead. */
(function () {
  "use strict";
  var KEY = "roulette", legacy = window.setupRoulette, overlay = null, loading = false, hist = [];
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  async function play(a) {
    var body = { stake: Number(a.stake), bet: a.bet, client_seed: makeClientSeed() }, st, act;
    if (a.value !== undefined && a.value !== null) body.value = a.value;
    try {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: body });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome || {};
    return { spin: Number(o.spin), label: o.label, color: o.color, payout: Number(act.payout || 0), commit: st.seed_commit || null, seed: act.server_seed || o.server_seed || null };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__rtHost; } catch (_) { window.__rtHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s, base, html;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Roulette is currently unavailable."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000;
    var chips = [10, 25, 50, 100, 500].filter(function (x) { return x <= mx; }); if (!chips.length) chips = [mn];
    window.__rtHost = {
      boot: { min: mn, max: mx, chips: chips, history: hist.slice(0, 5) },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      play: play,
      remember: function (n) { hist.unshift(Number(n)); hist = hist.slice(0, 8); },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    base = new URL("roulette_stage/", document.baseURI).href;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); }
    catch (e) { loading = false; try { delete window.__rtHost; } catch (_) { window.__rtHost = null; } if (typeof legacy === "function") return legacy.apply(window, arguments); alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "rt-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07020c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Roulette";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.setupRoulette = function () { return open.apply(this, arguments); };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__rtWrapped) {
      window.__rtWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== KEY) close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
