/* MINI CIRCUIT RACE - 3D four-car race, REAL betting. The 3D game runs in an isolated same-origin frame (circuit_race/). Every race is ONE shared
   server round for all players (live_circuit_v1.py -> /api/live/circuit/*): the server owns the clock, the finishing order, the odds
   (4 x (1 - edge), x3.40 at the default 15% edge), the limits, the wallet and every payout. The frame (circuit_race/js/api.js) only reads that state and
   sends a bet; it never decides a race or a balance. Opens from the lobby "Mini Circuit Race" card (page "circuit"). Load AFTER app.js. */
(function () {
  "use strict";
  var PAGE = "circuit";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__crHost; } catch (_) { window.__crHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/live/circuit/state"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Mini Circuit Race is currently unavailable."); close("lobby"); return; }
    window.__crHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("circuit_race/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "mcr-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#05030c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Mini Circuit Race";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmCircuitOpen = open;
  window.setupCircuitRace = function () {};          // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__mcrWrapped) {
    window.__mcrWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();            // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
