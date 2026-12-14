/* RABBIT ROAD (snow design) - REAL betting in an isolated same-origin frame (rabbitroad_live/). Uses the server round engine
   (/api/games/rabbit/*): the server owns the debit, every hop roll and the payout. Load AFTER kdm_rabbit.js. */
(function () {
  "use strict";
  var GK = "rabbit";
  var overlay = null, loading = false, prevGo = null, prevSetup = null;
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");
    return Number(p.balance) || 0;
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
    try { s = await apiFetch("/games/" + GK + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Rabbit Road is currently unavailable."); close("lobby"); return; }
    window.__rrHost = {
      api: function (p, o) { return apiFetch(p, o); },
      balance: balance,
      limits: { min: Number(s.min_stake) || 0, max: Number(s.max_stake) || 0, rtp: Number(s.rtp) || 0 },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("rabbitroad_live/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "rr-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#04103a";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Rabbit Road";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmRabbitRoadOpen = open;
  prevSetup = window.setupRabbitRoad;
  window.setupRabbitRoad = function () { open(); };
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__rrWrapped) {
    window.__rrWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== GK) close();
      return prevGo.apply(this, arguments);
    };
  }
})();
