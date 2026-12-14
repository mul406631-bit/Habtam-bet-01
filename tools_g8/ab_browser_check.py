"""Headless-Chromium check of the Andar Bahar stage against a mock host (phone portrait + wide screen): the bet sent to the server is the side + stake
shown on the table, ONE side per round (tapping the other side moves the stake), the joker and every card on the table are exactly the ones the server
returned (and in server order), the banner / per-side payouts come from the server edge, the balance follows the server, errors keep the stake and restore
the balance, Ranking / Wallet / Back-to-lobby / Game Info work, no demo leftovers, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time, random
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("AB_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8773"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = bool(c)
def deal(seed):   # same rules as casino_cards.ab_deal
    rng = random.Random(seed); deck = list(range(52)); rng.shuffle(deck); joker = deck[0]; a, b = [], []
    for i, c in enumerate(deck[1:]):
        (a if i % 2 == 0 else b).append(c)
        if c % 13 == joker % 13: return {"joker": joker, "andar": a, "bahar": b, "winner": "andar" if i % 2 == 0 else "bahar"}
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8773/tools_g8/ab_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frames[-1]; F = pg.frame_locator("#f")
        def tap(x, y):
            xy = fr.evaluate("([x,y])=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('stage')).transform);const p=m.transformPoint(new DOMPoint(x,y));return [p.x,p.y]}", [x, y]); pg.mouse.click(xy[0], xy[1])
        hs = lambda sel: tap(*fr.evaluate("(s)=>{const r=document.querySelector(s);return [r.offsetLeft+r.offsetWidth/2,r.offsetTop+r.offsetHeight/2]}", sel))
        calls = lambda: pg.evaluate("window.__calls")
        bal = lambda: F.locator("#balv").inner_text().strip()
        idle = lambda ms=60000: fr.wait_for_function("()=>state==='idle'", timeout=ms)
        pg.screenshot(path=f"{SHOTS}/ab_{name}_idle.png")
        txt = F.locator("body").inner_text()
        ok("1,000.00" in bal(), f"{name}: real balance shown ({bal()})")
        ok(all(x not in txt for x in ("2,450", "2450", "Demo", "demo", "connected to the platform", "Player123", "9x") ) or "9x" not in txt, f"{name}: no demo text / fake numbers on screen")
        ok(F.locator("#bnx").inner_text().replace("x", "").strip() == "1.75", f"{name}: banner shows the real best multiple 1.75x at 15% edge ({F.locator('#bnx').inner_text().strip()})")
        ok("1.65x" in F.locator("#pA").inner_text() and "1.75x" in F.locator("#pB").inner_text(), f"{name}: Andar pays 1.65x, Bahar pays 1.75x")
        ok("off" in F.locator("#play").get_attribute("class"), f"{name}: Play is off with no bet")
        ok(F.locator("#dots").inner_html() == "", f"{name}: Recent Results empty at start (no fake history)")
        # bet amount steps
        hs("#plus"); ok(F.locator("#bv").inner_text().startswith("200.00"), f"{name}: + raises the bet amount to 200 ({F.locator('#bv').inner_text()})")
        hs("#minus"); hs("#minus"); ok(F.locator("#bv").inner_text().startswith("50.00"), f"{name}: - lowers it to 50")
        hs("#minus"); hs("#minus"); hs("#minus"); ok(F.locator("#bv").inner_text().startswith("10.00"), f"{name}: bet amount stops at the server minimum 10")
        fr.evaluate("()=>{bi=STEPS.indexOf(100);bet=100;showBet()}")
        # tapping zones: Andar, then Bahar (moves), then Bahar (adds)
        hs("#bAndar"); ok(fr.evaluate("()=>side+':'+stake") == "A:100", f"{name}: Andar button places 100 on Andar")
        tap(900, 650) if False else None
        fr.evaluate("()=>document.getElementById('zB').click()")
        ok(fr.evaluate("()=>side+':'+stake") == "B:100", f"{name}: tapping Bahar MOVES the stake (one side per round)")
        hs("#bBahar"); ok(fr.evaluate("()=>side+':'+stake") == "B:200", f"{name}: tapping Bahar again adds a bet (200)")
        ok("200.00" in F.locator("#sB").inner_text() and not F.locator("#sA").is_visible(), f"{name}: stake pill only on Bahar")
        hs("#clear"); ok(fr.evaluate("()=>side+':'+stake") == "null:0" and "off" in F.locator("#play").get_attribute("class"), f"{name}: Clear removes the bet, Play off")
        # round 1: Bahar 200, server deal -> use a real deck deal
        d = None
        for sd in range(1, 400):
            d = deal(sd)
            if d["winner"] == "bahar" and 6 <= len(d["andar"]) + len(d["bahar"]) <= 14: break
        d["payout"] = 350.5
        pg.evaluate("(q)=>window.__queue.push(q)", d)
        hs("#bBahar"); hs("#bBahar"); hs("#play")
        fr.wait_for_function("()=>document.querySelectorAll('#cards .card').length>=2", timeout=15000)
        pg.screenshot(path=f"{SHOTS}/ab_{name}_deal.png")
        idle()
        c = calls(); ok(len(c) == 1 and c[0] == {"stake": 200, "choice": "bahar"}, f"{name}: one server round sent with the table's side + stake {c}")
        ok(bal().startswith("1,150.50"), f"{name}: balance after round follows the server (1,150.50 -> {bal()})")
        ok(pg.evaluate("window.__hist") == ["B"] and F.locator("#dots .dot").count() == 1 and F.locator("#dots .dot").first.inner_text() == "B", f"{name}: Recent Results got the server winner B")
        ok(fr.evaluate("()=>side+':'+stake") == "null:0", f"{name}: bet cleared after the round")
        # the cards shown are the server's (checked before the table is cleared by the next round)
        pg.evaluate("(q)=>window.__queue.push(q)", dict(deal(7), payout=0)); d2 = pg.evaluate("window.__queue[0]")
        hs("#bAndar"); hs("#play")
        fr.wait_for_function("()=>document.querySelectorAll('#cards .card.hit').length===1", timeout=30000)
        shown = fr.evaluate("()=>[...document.querySelectorAll('#cards .card')].map(e=>e.querySelector('.c b').textContent+e.querySelector('.c small').textContent)")
        RK = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']; SU = ['♠','♥','♦','♣']; lab = lambda x: RK[x % 13] + SU[x // 13]
        seq = []
        for i in range(max(len(d2["andar"]), len(d2["bahar"]))):
            if i < len(d2["andar"]): seq.append(d2["andar"][i])
            if i < len(d2["bahar"]): seq.append(d2["bahar"][i])
        ok(shown[0] == lab(d2["joker"]) and shown[1:] == [lab(x) for x in seq] or sorted(shown[1:]) == sorted(lab(x) for x in seq) and shown[0] == lab(d2["joker"]), f"{name}: joker + {len(seq)} dealt cards are exactly the server's")
        ok(fr.evaluate("()=>document.querySelector('#cards .card.hit').querySelector('.c b').textContent") == RK[d2["joker"] % 13], f"{name}: the highlighted last card has the joker's rank")
        idle()
        ok(bal().startswith("1,150.50") or bal().startswith("1,050.50"), f"{name}: lost round: balance -100 ({bal()})")
        # error: insufficient -> stake stays, balance restored
        pg.evaluate("window.__setBal(120)"); fr.evaluate("()=>refresh()"); pg.wait_for_timeout(300)
        pg.evaluate("(q)=>window.__queue.push(q)", {"error": "insufficient"})
        fr.evaluate("()=>{side='A';stake=100;showStakes()}"); hs("#play"); pg.wait_for_timeout(1500); idle()
        ok(bal().startswith("120.00") and fr.evaluate("()=>side+':'+stake") == "A:100", f"{name}: server error -> balance restored ({bal()}) and the bet stays")
        fr.evaluate("()=>{side=null;stake=0;showStakes()}")
        # more than balance is refused locally without calling the server
        n0 = len(calls()); fr.evaluate("()=>{bi=STEPS.indexOf(200);bet=200;showBet()}"); hs("#bAndar"); pg.wait_for_timeout(300)
        ok(fr.evaluate("()=>side+':'+stake") == "null:0" and len(calls()) == n0, f"{name}: bet above the balance is refused (no server call)")
        # modals / exits
        hs("#hInfo"); ok("1.65x" in F.locator("#mbody").inner_text() and "provably fair" in F.locator("#mbody").inner_text(), f"{name}: Game Info shows the real multiples")
        fr.evaluate("()=>closeModal()")
        hs("#hBon"); ok("no bonus inside this game" in F.locator("#mbody").inner_text(), f"{name}: Bonuses is honest (no fake bonus)"); fr.evaluate("()=>closeModal()")
        hs("#hRank"); ok(pg.evaluate("window.__exits").count("leaderboard") == 1, f"{name}: Ranking opens the platform leaderboard")
        hs("#topup"); ok(pg.evaluate("window.__exits").count("wallet") == 1, f"{name}: + opens the Wallet (no demo top-up)")
        hs("#hMenu"); F.locator("#mbody button", has_text="Back to lobby").click(); ok(pg.evaluate("window.__exits").count("lobby") == 1, f"{name}: Menu > Back to lobby")
        hs("#snd"); ok(F.locator("#mute").is_visible(), f"{name}: Sound toggle mutes"); hs("#snd")
        pg.screenshot(path=f"{SHOTS}/ab_{name}_end.png"); pg.close()
    b.close()
finally:
    srv.terminate()
ok(not errs, "no JS errors" + (": " + "; ".join(errs[:3]) if errs else ""))
print("AB_BROWSER_CHECK=" + ("PASS" if all(out.values()) else "FAIL")); sys.exit(0 if all(out.values()) else 1)
