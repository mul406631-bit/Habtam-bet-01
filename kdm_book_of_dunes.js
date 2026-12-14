/* Book of Dunes (slot_19) - new design, REAL betting. The design runs in an isolated same-origin frame (bod/);
   every spin is a normal server round on /games/slot_19/round/start + /action (server RNG, RTP, balance, history, provably fair).
   The frame never decides outcomes or balance. */
(function () {
  "use strict";
  var KEY = "slot_19";
  var LINES = [[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0]];
  var MAP = { a: "ruby", b: "ankh", c: "scarab", d: "mask", e: "eye", W: "cat", S: "book" };
  var overlay = null;
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  function cols(g) { var o = []; for (var k = 0; k < 5; k++) o.push([MAP[g[0][k]], MAP[g[1][k]], MAP[g[2][k]]]); return o; }
  function lineWins(ws, stake, sc) {
    return (ws || []).map(function (w) {
      var L = LINES[w.line], c = []; for (var k = 0; k < w.count; k++) c.push([k, L[k]]);
      return { line: w.line, symbol: MAP[w.symbol], count: w.count, amount: r2(stake * (w.pay / 10) * sc), cells: c };
    });
  }
  function scatterWin(g, n, mult, stake, sc) {
    var c = []; for (var r = 0; r < 3; r++) for (var k = 0; k < 5; k++) if (g[r][k] === "S") c.push([k, r]);
    return { line: -1, symbol: "book", count: n, amount: r2(stake * mult * sc), cells: c, tag: "scatter" };
  }
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  async function spin(bet) {
    var st, act, stake = Number(bet);
    try {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, client_seed: makeClientSeed() } });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome, sc = Number(o.payout_scale || 1);
    var wins = lineWins(o.wins, stake, sc);
    if (o.scatters >= 3) wins.push(scatterWin(o.grid, o.scatters, o.scatter_mult, stake, sc));
    var fs = (o.free_spins || []).map(function (f) { return { grid: cols(f.grid), wins: lineWins(f.wins, stake, sc), win: r2(stake * f.mult * sc) }; });
    return { grid: cols(o.grid), wins: wins, win: r2(act.payout), balance: await balance(), freeSpins: fs };
  }
  function recent() { return apiFetch("/wins/recent").then(function (r) { return (r.wins || []).map(function (w) { return { name: w.name, amount: w.amount }; }); }); }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__bodHost; } catch (_) { window.__bodHost = null; }
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  window.kdmBookOfDunesOpen = async function () {
    if (overlay) return;
    var s;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { alert("Book of Dunes is currently unavailable."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000;
    var bets = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (x) { return x >= mn && x <= mx; });
    if (!bets.length) bets = [mn];
    var chips = [1, 5, 10, 50, 100].filter(function (x) { return bets.indexOf(x) >= 0; }); if (!chips.length) chips = [bets[0]];
    window.__bodHost = {
      boot: { bets: bets, chips: chips, defaultBet: bets.indexOf(10) >= 0 ? 10 : bets[0], maxBet: bets[bets.length - 1], table: s.slot_table },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      spin: spin, recent: recent,
      openWallet: function () { close("wallet"); },
      exit: function () { close("lobby"); }
    };
    var base = new URL("bod/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "bod-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#0a1840";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Book of Dunes";
    fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
  };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__bodWrapped) {
      window.__bodWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== "slot") close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
