/* UNDEAD SWARM - 3D zombie survival run, REAL betting. The 3D game runs in an isolated same-origin frame (undead_swarm/). Every round is ONE shared
   server round for all players (live_undead_v1.py -> /api/live/undead/*): the server owns the clock, when the horde overruns the player (hidden until it
   happens), the limits, the wallet, cash outs and every payout. The frame (undead_swarm/js/api.js) only reads that state and sends a bet or a
   cash out; it never decides a round or a balance. Opens from the lobby "Undead Swarm" card (page "undead"). Load AFTER app.js. */
(function () {
  "use strict";
  var PAGE = "undead";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__udHost; } catch (_) { window.__udHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/live/undead/state"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Undead Swarm is currently unavailable."); close("lobby"); return; }
    window.__udHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("undead_swarm/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "ud-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#05030c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Undead Swarm";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmUndeadOpen = open;
  window.setupUndeadSwarm = function () {};          // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__udWrapped) {
    window.__udWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();            // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
