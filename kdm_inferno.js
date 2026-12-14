/* Inferno Streak (key "inferno") - new animated design, REAL betting. The design runs in an isolated same-origin frame (inferno/);
   every round is a normal server round: /games/inferno/round/start -> /action step (one per platform) -> /action cashout
   (server RNG, house edge, balance, history, provably fair - realtime_engine_v3.py road engine, level "streak").
   The frame never decides an outcome or the balance: it only draws what this bridge got back from the server.
   Ladder multipliers are the server's (RTP / reach probability at the configured house edge; exactly 1.2x/1.5x/2x/3x/5x/10x at 5% edge). */
(function () {
  "use strict";
  var KEY = "inferno", LEVEL = "streak";
  var overlay = null, loading = false, round = null;
  function balance() {
    return Promise.resolve().then(function () { try { if (typeof refreshBalance === "function") return refreshBalance(); } catch (_) {} })
      .then(function () { return (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : apiFetch("/profile"); })
      .then(function (p) { return Number(p.balance) || 0; });
  }
  function start(bet) {
    return apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: Number(bet), difficulty: LEVEL, client_seed: makeClientSeed() } })
      .catch(function (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; })
      .then(function (st) {
        round = st.round_id;
        var m = (st.state && st.state.multipliers) || [];
        return balance().then(function (b) { return { multipliers: m, balance: b }; });
      });
  }
  function act(action) {
    if (!round) return Promise.reject(new Error("no open round"));
    return apiFetch("/games/" + KEY + "/round/" + round + "/action", { method: "POST", json: { action: action } });
  }
  function step() {
    return act("step").then(function (r) {
      if (r.status !== "ACTIVE") { return balance().then(function (b) { r.balance = b; round = null; return r; }); }   // settled by the server (crumbled or top platform)
      return r;
    });
  }
  function cashout() {
    return act("cashout").then(function (r) { round = null; return balance().then(function (b) { r.balance = b; return r; }); });
  }
  function active() {
    return apiFetch("/games/" + KEY + "/active").then(function (d) {
      if (!d || !d.round_id || d.status !== "ACTIVE") { round = null; return null; }
      var s = d.state || {};
      round = d.round_id;
      return { round_id: d.round_id, stake: Number(d.stake), progress: Number(s.progress) || 0, multipliers: s.multipliers || [] };
    });
  }
  function live() { return apiFetch("/games/" + KEY + "/live-wins").then(function (r) { return r.items || []; }); }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__infHost; } catch (_) { window.__infHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  window.kdmInfernoOpen = async function () {
    if (overlay || loading) return; loading = true;
    var s, resume = null;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Inferno Streak is currently unavailable."); close("lobby"); return; }
    try { resume = await active(); } catch (_) { resume = null; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000;
    var bets = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (x) { return x >= mn && x <= mx; });
    if (!bets.length) bets = [mn];
    window.__infHost = {
      boot: { bets: bets, defaultBet: bets.indexOf(10) >= 0 ? 10 : bets[0], mul: s.inferno_multipliers || [1.2, 1.5, 2, 3, 5, 10], resume: resume },
      balance: balance, start: start, step: step, cashout: cashout, active: active, live: live,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("inferno/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "inf-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#1a0404";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Inferno Streak";
    fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay); document.documentElement.style.overflow = "hidden"; loading = false;
  };
  // the lobby opens page "inferno": same self-registering hook pattern as Boom Ladder
  var prev = window.setupAddedGameControls;
  window.setupAddedGameControls = function (key) { if (key === KEY) return window.kdmInfernoOpen(); return prev ? prev.apply(this, arguments) : undefined; };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__infWrapped) {
      window.__infWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== KEY) close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
