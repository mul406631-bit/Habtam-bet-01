/* CHICKEN ROAD (new design) - REAL betting. The lobby "Chicken Road" card (page "chicken") opens the new landscape screen that runs in an
   isolated same-origin frame (chickenroad_live/). It uses the SAME server round engine as before (/api/games/chicken/*): the server owns
   the wallet debit, every hop roll, the multipliers and the payout; the frame only draws and sends Start / Hop / Cash out.
   Load AFTER kdm_chicken.js. */
(function () {
  "use strict";
  var GK = "chicken";
  var overlay = null, loading = false, prevGo = null, prevSetup = null;
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");
    return Number(p.balance) || 0;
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
    try { s = await apiFetch("/games/" + GK + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Chicken Road is currently unavailable."); close("lobby"); return; }
    window.__crHost = {
      api: function (p, o) { return apiFetch(p, o); },
      balance: balance,
      limits: { min: Number(s.min_stake) || 0, max: Number(s.max_stake) || 0, rtp: Number(s.rtp) || 0 },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("chickenroad_live/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "cr-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#050838";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Chicken Road";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmChickenRoadOpen = open;
  prevSetup = window.setupChickenRoad;
  window.setupChickenRoad = function () { open(); };
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__crWrapped) {
    window.__crWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== GK) close();
      return prevGo.apply(this, arguments);
    };
  }
})();
