/* ROAD HEN 2 - real betting in a same-origin frame (road_hen2/); server engine key "roadhen2". */
(function () {
  "use strict";
  var GK = "roadhen2";
  var overlay = null, loading = false, prevGo = null, prevSetup = null;
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__rh2Host; } catch (_) { window.__rh2Host = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/" + GK + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Road Hen 2 is currently unavailable."); close("lobby"); return; }
    window.__rh2Host = {
      api: function (p, o) { return apiFetch(p, o); },
      balance: balance,
      limits: { min: Number(s.min_stake) || 0, max: Number(s.max_stake) || 0, mults: s.roadhen_multipliers },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("road_hen2/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "rh2-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#04103a";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Road Hen 2";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmRoadHen2Open = open;
  prevSetup = window.setupRoadHen2;
  window.setupRoadHen2 = function () { open(); };
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__rh2Wrapped) {
    window.__rh2Wrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== GK) close();
      return prevGo.apply(this, arguments);
    };
  }
})();
