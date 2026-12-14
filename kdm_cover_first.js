/* KDM COVER FIRST -- stops the "old design flashes, then the new cover pops in" effect on the lobby game tiles.
   Cause: app.js draws every tile with the built-in emoji art, then game_catalog.js / kdm_art.js swap in older vector art,
   then kdm_neon.js (approved KDM_ART pictures) and kdm_betpro.js (admin photos, fetched from the server) repaint it again,
   each on its own timer. Here the FINAL picture is applied the moment a tile enters the grid (MutationObserver callbacks
   run before the browser paints), and the older painters are told to skip that tile. Presentation only. Games that have
   no approved picture are left to the existing code exactly as before. */
(function () {
  "use strict";
  var IMG_BASE = ""; try { IMG_BASE = String(API_BASE).replace(/\/api\/?$/, ""); } catch (_) {}
  var cache = null;
  function promo() {            // admin cover photos remembered by kdm_betpro.js from the last visit (no network wait)
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem("bp_promo_cache") || "{}") || {}; } catch (_) { cache = {}; }
    return cache;
  }
  function paint(card) {
    if (!card || card.nodeType !== 1 || !card.classList.contains("game-card") || card.dataset.cf) return;
    var n = card.querySelector(".game-name"); if (!n) return;
    var name = n.textContent.trim(), art = window.KDM_ART && window.KDM_ART[name];
    var th = card.querySelector(".game-thumb"), m = th && /game-thumb-([a-z0-9_]+)/.exec(th.className);
    var p = m && promo()["game_" + m[1]], cover = p && p.image ? 'url("' + IMG_BASE + p.image + '")' : "";
    if (!art && !cover) return;                       // nothing approved for this game -> existing behaviour
    card.dataset.cf = "1";
    card.dataset.vart = "1";                          // game_catalog.js: skip (old generated vector cover)
    card.dataset.art = "1";                           // kdm_art.js: skip (old line-art icon)
    if (cover) { card.style.setProperty("--bp-cover", cover); card.classList.add("has-cover"); }   // same values kdm_betpro.js sets
    else { card.dataset.knpic = name; card.style.setProperty("--kn-art", 'url("' + art + '")'); card.classList.add("kn-art"); }   // same as kdm_neon.js
  }
  function sweep() { document.querySelectorAll("#game-grid .game-card").forEach(paint); }
  function start() {
    var grid = document.getElementById("game-grid");
    if (!grid) return false;
    new MutationObserver(function (recs) {
      recs.forEach(function (r) { [].forEach.call(r.addedNodes, paint); });
    }).observe(grid, { childList: true });
    sweep();
    return true;
  }
  if (!start()) document.addEventListener("DOMContentLoaded", start);
  window.addEventListener("load", sweep);
  setTimeout(sweep, 400);                             // KDM_ART may finish loading just after the first tiles
})();
