/* BETMAX THEME (overlay). Restyles the Home screen like the BetMax reference: wordmark, "PLAY BIG / WIN BIGGER!" hero,
   5 quick tiles (Sports / Casino / Games / Bonus / More). No game or money logic is touched: the tiles reuse the existing
   data-quick-page navigation. Load this LAST (after kdm_fix.js) together with kdm_betmax.css. */
(function () {
  "use strict";
  function brand() {
    var n = document.querySelector("#topbar .brand-name"); if (n && n.dataset.bm !== "1") { n.dataset.bm = "1"; n.innerHTML = 'Bet<b>Max</b>'; }
  }
  function hero() {
    var h = document.querySelector("#page-lobby .reference-hero .hero-copy"); if (!h || h.dataset.bm === "1") return; h.dataset.bm = "1";
    var cta = h.querySelector(".hero-cta"); if (cta) cta.textContent = "BET NOW";
    var t = h.querySelector(".reference-hero-title"), s = h.querySelector(".reference-hero-sub");
    if (t) t.outerHTML = '<div class="bm-hero-title">PLAY BIG<span>WIN BIGGER!</span></div>';
    if (s) s.outerHTML = '<div class="bm-hero-sub">The Best Betting Experience</div>';
    var main = h.closest(".reference-hero"); if (main && !main.querySelector(".bm-hero-art")) { var a = document.createElement("div"); a.className = "bm-hero-art"; a.setAttribute("aria-hidden", "true"); a.textContent = "\u26BD"; main.appendChild(a); }
  }
  function quick() {
    var host = document.querySelector("#page-lobby .quick-cabinet"); if (!host || document.querySelector(".bm-quick")) return;
    var items = [["\u26BD", "Sports", "sports"], ["\uD83C\uDFB0", "Casino", "lobby", "#game-grid"], ["\uD83C\uDFB2", "Games", "lobby", "#game-grid"], ["\uD83C\uDF81", "Bonus", "wheel"], ["\u2B1B", "More", "profile"]];
    items[4][0] = "\u22EF";
    var d = document.createElement("div"); d.className = "bm-quick";
    items.forEach(function (i) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.quickPage = i[2]; if (i[3]) b.dataset.scroll = i[3];
      b.innerHTML = '<span class="e">' + i[0] + '</span><span>' + i[1] + '</span>'; d.appendChild(b);
    });
    host.parentNode.insertBefore(d, host);
  }
  function sub() { var l = document.getElementById("page-lobby"); document.body.classList.toggle("bm-sub", !!l && !l.classList.contains("active")); }
  function run() { try { brand(); hero(); quick(); sub(); } catch (_) {} }
  run();
  var mo = new MutationObserver(function () { run(); });
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  document.addEventListener("DOMContentLoaded", run);
})();
