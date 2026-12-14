/* RIVER REGATTA - 3D four-boat race, REAL betting. The 3D game runs in an isolated same-origin frame (river_regatta/). Every race is ONE shared
   server round for all players (live_regatta_v1.py -> /api/live/regatta/*): the server owns the clock, the finishing order, the odds
   (4 x (1 - edge), x3.40 at the default 15% edge), the limits, the wallet and every payout. The frame (river_regatta/js/api.js) only reads that state and
   sends a bet; it never decides a race or a balance. Opens from the lobby "River Regatta" card (page "regatta"). Load AFTER app.js. */
(function () {
  "use strict";
  var PAGE = "regatta";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__rrHost; } catch (_) { window.__rrHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/live/regatta/state"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("River Regatta is currently unavailable."); close("lobby"); return; }
    window.__rrHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("river_regatta/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "rg-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#04122a";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "River Regatta";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmRegattaOpen = open;
  window.setupRegatta = function () {};          // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__rgWrapped) {
    window.__rgWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();            // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
