"""Headless-Chromium check of the Lucky Clover stage against a mock host (phone portrait + wide screen): real bet sent, the reels show exactly the server grid,
the winning cells follow the server win, the balance follows the server, errors restore the balance, the prize plates are the server paytable x bet (capped),
paytable/menu/navigation work, no fake jackpot / demo text, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("LC_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8771"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8771/tools_g8/lc_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frame_locator("#f"); frame = pg.frames[-1]
        pg.screenshot(path=f"{SHOTS}/lc_{name}_idle.png")
        ok("1,000.00" in fr.locator("#bal").inner_text() and "1,000.00" in fr.locator("#blv").inner_text(), f"{name}: real balance shown in both balance fields ({fr.locator('#bal').inner_text()})")
        txt = fr.locator("#stage").inner_text()
        ok(all(x not in txt for x in ("100,000.00", "50,000.00", "2,450", "Demo", "Player123")), f"{name}: no demo mock numbers / text on screen")
        ok("2,125.00" in fr.locator("#jpv").inner_text(), f"{name}: JACKPOT plate = server trophy x3 x bet ({fr.locator('#jpv').inner_text()})")
        ok("340.00" in fr.locator("#pzv").inner_text(), f"{name}: Prize plate = server gift x3 x bet ({fr.locator('#pzv').inner_text()})")
        ok("1,000.00" in fr.locator("#tgv").inner_text(), f"{name}: session target starts at 100 x the default bet ({fr.locator('#tgv').inner_text()})")
        FIT = """()=>{const out={};for(const id of ['bal','blv','jpv','pzv','tgv','bv']){const e=document.getElementById(id),r=document.createRange();r.selectNodeContents(e);const w=r.getBoundingClientRect().width/(document.getElementById('stage').getBoundingClientRect().width/1672);out[id]=Math.round(w)<=e.clientWidth+1}return out}"""
        ok(all(frame.evaluate(FIT).values()), f"{name}: every value fits inside its own plate {frame.evaluate(FIT)}")
        ok(frame.evaluate("window.__lcView()") != None and len(set(frame.evaluate("window.__lcView()"))) == 3, f"{name}: first picture is three different symbols (never a line)")
        # round 1: server win: three coins
        g1 = [["coin"], ["coin"], ["coin"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:102,wins:[{line:0,symbol:'coin',count:3,amount:102,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(1500); pg.screenshot(path=f"{SHOTS}/lc_{name}_spinning.png")
        ok("990.00" in fr.locator("#bal").inner_text(), f"{name}: stake leaves the shown balance while the round runs ({fr.locator('#bal').inner_text()})")
        pg.wait_for_timeout(3200); pg.screenshot(path=f"{SHOTS}/lc_{name}_win1.png"); pg.wait_for_timeout(3500)
        ok(pg.evaluate("__calls") == [10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        ok(frame.evaluate("window.__lcView()") == ["coin", "coin", "coin"], f"{name}: reels show exactly the server grid {frame.evaluate('window.__lcView()')}")
        ok("1,092.00" in fr.locator("#bal").inner_text(), f"{name}: balance = server balance ({fr.locator('#bal').inner_text()})")
        ok("102.00" in fr.locator("#wv").inner_text(), f"{name}: win shown = server payout ({fr.locator('#wv').inner_text()})")
        # round 2: two clovers
        g2 = [["clover"], ["horseshoe"], ["clover"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:12.7,wins:[{line:0,symbol:'clover',count:2,amount:12.7,cells:[[0,0],[2,0]]}]})}""", g2)
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(6500); pg.screenshot(path=f"{SHOTS}/lc_{name}_win2.png"); pg.wait_for_timeout(1500)
        ok(frame.evaluate("window.__lcView()") == ["clover", "horseshoe", "clover"], f"{name}: two-clover grid shown as the server sent it")
        ok("1,094.70" in fr.locator("#bal").inner_text() and "12.70" in fr.locator("#wv").inner_text(), f"{name}: balance and win follow the server ({fr.locator('#bal').inner_text()} / {fr.locator('#wv').inner_text()})")
        # round 3: loss with two alike so far (last reel takes longer, result unchanged)
        g3 = [["gift"], ["gift"], ["coin"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:0,wins:[]})}""", g3)
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(2200); pg.screenshot(path=f"{SHOTS}/lc_{name}_antic.png"); pg.wait_for_timeout(3500)
        ok(frame.evaluate("window.__lcView()") == ["gift", "gift", "coin"], f"{name}: losing grid shown as sent")
        ok("1,084.70" in fr.locator("#bal").inner_text(), f"{name}: loss = stake only ({fr.locator('#bal').inner_text()})")
        # round 4: server error -> balance restored, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(4500)
        ok("1,084.70" in fr.locator("#bal").inner_text(), f"{name}: error restores the balance ({fr.locator('#bal').inner_text()})")
        pg.evaluate("__queue.push({grid:[['trophy'],['horseshoe'],['coin']],win:0,wins:[]})")
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(5500)
        ok(pg.evaluate("__calls") == [10, 10, 10, 10, 10] and "1,074.70" in fr.locator("#bal").inner_text(), f"{name}: spin usable again after the error {pg.evaluate('__calls')} / {fr.locator('#bal').inner_text()}")
        # bet controls
        fr.locator("#plus").click(force=True); pg.wait_for_timeout(250)
        ok("20.00" in fr.locator("#bv").inner_text() and "4,250.00" in fr.locator("#jpv").inner_text() and "680.00" in fr.locator("#pzv").inner_text(), f"{name}: + raises the bet and both prize plates follow ({fr.locator('#bv').inner_text()} {fr.locator('#jpv').inner_text()} {fr.locator('#pzv').inner_text()})")
        fr.locator("#max").click(force=True); pg.wait_for_timeout(250)
        ok("1,000.00" in fr.locator("#bv").inner_text() and "100,000" in fr.locator("#jpv").inner_text(), f"{name}: Max Bet = highest allowed step, JACKPOT plate capped at the payout cap ({fr.locator('#bv').inner_text()} / {fr.locator('#jpv').inner_text()})")
        fr.locator("#minus").click(force=True); pg.wait_for_timeout(250); fr.locator("#minus").click(force=True); pg.wait_for_timeout(250)
        ok("200.00" in fr.locator("#bv").inner_text(), f"{name}: - lowers the bet ({fr.locator('#bv').inner_text()})")
        for _ in range(6): fr.locator("#minus").click(force=True); pg.wait_for_timeout(120)
        ok("5.00" in fr.locator("#bv").inner_text() or "2.00" in fr.locator("#bv").inner_text(), f"{name}: bet steps follow the server ladder ({fr.locator('#bv').inner_text()})")
        pg.evaluate("__queue.push({grid:[['trophy'],['trophy'],['trophy']],win:2125000,wins:[{line:0,symbol:'trophy',count:3,amount:2125000,cells:[[0,0],[1,0],[2,0]]}]})")
        fr.locator("#max").click(force=True); pg.wait_for_timeout(250)   # bet 1,000 for the big-number fit check below
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(5200)
        ok(all(frame.evaluate(FIT).values()) and "2,125,074.70" in fr.locator("#bal").inner_text(), f"{name}: huge balance still fits its plate {frame.evaluate(FIT)} ({fr.locator('#bal').inner_text()})")
        pg.wait_for_timeout(3500)
        for _ in range(9): fr.locator("#minus").click(force=True); pg.wait_for_timeout(100)
        # auto play dialog
        fr.locator("#auto").click(force=True); pg.wait_for_timeout(300)
        ok("25" in fr.locator(".box").inner_text() and "real money" in fr.locator(".box").inner_text(), f"{name}: auto play dialog (max 25, real-money warning)")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        # target / gift
        fr.locator("#gift").click(force=True); pg.wait_for_timeout(300)
        ok("pays no extra bonus" in fr.locator(".box").inner_text(), f"{name}: Win Big! says the target is only a tracker")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        # menu / info / navigation
        fr.locator("#gear").click(force=True); pg.wait_for_timeout(400)
        ok("Paytable" in fr.locator(".box").inner_text() and "Back to lobby" in fr.locator(".box").inner_text() and "Demo" not in fr.locator(".box").inner_text(), f"{name}: menu opens (no demo items)")
        fr.locator("#s4").click(force=True); pg.wait_for_timeout(400); pg.screenshot(path=f"{SHOTS}/lc_{name}_info.png")
        bx = fr.locator(".box").inner_text()
        cur_bet = float(fr.locator("#bv").inner_text().replace(",", "").split()[0])
        ok(f"{cur_bet * 212.5:,.2f}" in bx and f"{cur_bet * 1.27:,.2f}" in bx and "Exactly 2 clovers" in bx and "85%" in bx, f"{name}: paytable = server table x current bet ({cur_bet:g}), with RTP")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#topup").click(force=True); pg.wait_for_timeout(200); fr.locator("#prof").click(force=True); pg.wait_for_timeout(200)
        fr.locator("#gear").click(force=True); pg.wait_for_timeout(300); fr.locator("#s8").click(force=True); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits") == ["wallet", "profile", "lobby"], f"{name}: wallet / profile / menu > Back to lobby route to the app {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
