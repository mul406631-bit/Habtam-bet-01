/* PINKO - new animated 10-row "Pinko" board (design kept as sent), REAL betting. The board runs in an isolated same-origin frame (pinko_live/).
   Every Drop Ball is ONE normal server round on /games/plinko/round/start + /action (realtime_engine_v3.py, game key "plinko", risk "pinko", rows 10):
   the server flips 10 fair 50/50 pegs, takes the stake, applies the disclosed house edge and pays into the real wallet. The frame only animates what the
   server returned - it never picks a slot, a multiplier, a payout or the balance. The multipliers on the 11 slots are the server's own table
   (/games/plinko/settings -> pinko_table, house edge already applied). If the frame cannot load, the previous Plinko screen (kdm_plinko.js) is used.
   Load AFTER app.js and kdm_plinko.js. */
(function () {
  "use strict";
  var KEY = "plinko", legacy = window.setupPlinko, overlay = null, loading = false, chain = Promise.resolve();
  function seed() {
    try { return typeof makeClientSeed === "function" ? makeClientSeed() : Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
    catch (_) { return String(Date.now()) + Math.random().toString(16).slice(2); }
  }
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                    // always the live wallet from the server
    return Number(p.balance) || 0;
  }
  function finish(roundId) { return apiFetch("/games/" + KEY + "/round/" + roundId + "/action", { method: "POST", json: { action: "play" } }); }
  function start(stake) { return apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, risk: "pinko", rows: 10, client_seed: seed() } }); }

  /* one drop = start + play. The server allows one open round per player, so drops are strictly queued (balls can still be in the air together). */
  async function playOne(a) {
    var stake = Math.round((Number(a.stake) || 0) * 100) / 100; if (!(stake > 0)) throw new Error("bad stake");
    var st, act;
    try { st = await start(stake); }
    catch (e) {
      var m = String((e && e.message) || e);
      if (e && e.body && e.body.round_id && /active round/i.test(m)) {          // an interrupted round (closed app, lost network) is settled first, then this drop goes again
        try { await finish(e.body.round_id); st = await start(stake); } catch (e2) { throw new Error("recovered"); }
      } else if (/insufficient|balance/i.test(m)) throw new Error("insufficient");
      else throw e;
    }
    try { act = await finish(st.round_id); }
    catch (e) {                                                              // the action may have settled although the reply was lost: ask the server
      try { var s2 = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/state"); if (s2 && s2.outcome && Array.isArray(s2.outcome.path)) act = { payout: s2.payout != null ? s2.payout : s2.outcome.payout, outcome: s2.outcome, server_seed: s2.server_seed, round_code: s2.round_code }; } catch (_) {}
      if (!act) throw e;
    }
    var o = act.outcome || {}, path = Array.isArray(o.path) ? o.path.map(function (x) { return x ? 1 : 0; }) : [];
    if (path.length !== 10 || o.risk !== "pinko") throw new Error("bad server result");
    var slot = path.reduce(function (s, x) { return s + x; }, 0), pay = Number(act.payout != null ? act.payout : o.payout) || 0;
    var mult = o.effective_multiplier != null ? Number(o.effective_multiplier) : (stake > 0 ? pay / stake : 0);
    return { slot: slot, path: path, payout: pay, mult: mult, round_code: act.round_code || st.round_code || null, commit: st.seed_commit || null, seed: act.server_seed || o.server_seed || null };
  }
  function play(a) { var p = chain.then(function () { return playOne(a); }); chain = p.catch(function () {}); return p; }

  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__pkHost; } catch (_) { window.__pkHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s, base, html;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; if (typeof legacy === "function") return legacy.apply(window, arguments); alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Pinko is currently unavailable."); close("lobby"); return; }
    if (!s || !Array.isArray(s.pinko_table) || s.pinko_table.length !== 11) { loading = false; if (typeof legacy === "function") return legacy.apply(window, arguments); alert("Pinko is not available right now."); close("lobby"); return; }
    window.__pkHost = {
      boot: { min: Number(s.min_stake) || 1, max: Number(s.max_stake) || 10000, edge: s.house_edge != null ? Number(s.house_edge) : 0.15, table: s.pinko_table.map(Number) },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      history: function () { return apiFetch("/games/" + KEY + "/pinko-history?limit=30"); },
      play: play,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    base = new URL("pinko_live/", document.baseURI).href;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); }
    catch (e) { loading = false; try { delete window.__pkHost; } catch (_) { window.__pkHost = null; } if (typeof legacy === "function") return legacy.apply(window, arguments); alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "pk-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#1a0638";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Pinko";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmPinkoOpen = open;
  window.setupPlinko = function () { return open.apply(this, arguments); };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__pkWrapped) {
      window.__pkWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== KEY) close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
