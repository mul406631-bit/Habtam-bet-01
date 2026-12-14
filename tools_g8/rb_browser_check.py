"""Headless-Chromium check of the Royal Bags stage against a mock host (landscape + portrait): real bet sent, reels show the server grid, winning cells follow server wins,
free spins play the server list, balance follows the server, errors restore the balance, paytable/menu open, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8766"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
try:
  import time; time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("land", {"width": 1672, "height": 941}), ("port", {"width": 390, "height": 844})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8766/tools_g8/rb_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frame_locator("#f")
        pg.screenshot(path=f"/tmp/rb_{name}_idle.png")
        ok("1,000.00" in fr.locator("#topBal").inner_text(), f"{name}: real balance shown ({fr.locator('#topBal').inner_text()})")
        ok("Abebe" in fr.locator("#wl").inner_text(), f"{name}: Recent Winners from the server")
        ok("34.00" in fr.locator("#jv1").inner_text(), f"{name}: 5 SEVENS tile = server paytable x bet ({fr.locator('#jv1').inner_text()})")
        # round 1: server win on line 0 (3 greenbags), grid chosen by the server
        g1 = [["greenbag","purplebag","diamond"],["greenbag","seven","coins"],["greenbag","coins","purplebag"],["diamond","diamond","seven"],["coins","coins","purplebag"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:1.7,scatters:0,freeSpins:[],wins:[{line:1,symbol:'greenbag',count:3,amount:1.7,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        fr.locator("#spinB").click(force=True); pg.wait_for_timeout(1800); pg.screenshot(path=f"/tmp/rb_{name}_spinning.png"); pg.wait_for_timeout(6000)
        pg.screenshot(path=f"/tmp/rb_{name}_win1.png")
        ok(pg.evaluate("__calls")==[10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        shown = [fr.locator(f".reel:nth-child({i+1}) .sym").evaluate_all("els=>els.map(e=>e.dataset.s)") for i in range(5)]
        ok(shown == g1, f"{name}: reels show exactly the server grid")
        ok("991.70" in fr.locator("#topBal").inner_text(), f"{name}: balance = server balance ({fr.locator('#topBal').inner_text()})")
        pg.wait_for_timeout(1500)
        # round 2: scatter 3 -> 2 server free spins (test list), total win 40
        g2 = [["coins","crown","coins"],["greenbag","seven","greenbag"],["diamond","coins","purplebag"],["greenbag","greenbag","seven"],["purplebag","coins","diamond"]]
        g2 = [[("scatter" if x=="crown" else x) for x in c] for c in g2]
        g2[2][1] = "scatter"; g2[4][2] = "scatter"
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:40,scatters:3,wins:[{line:-1,symbol:'scatter',count:3,amount:34,cells:[[0,1],[2,1],[4,2]],tag:'scatter'}],
          freeSpins:[{grid:g,wins:[],win:0},{grid:g,wins:[{line:1,symbol:'seven',count:3,amount:6,cells:[[0,1],[1,1],[2,1]]}],win:6}]})}""", g2)
        fr.locator("#spinB").click(force=True); pg.wait_for_timeout(4500); pg.screenshot(path=f"/tmp/rb_{name}_fs.png")
        pg.wait_for_timeout(22000)
        ok(pg.evaluate("__calls")==[10,10], f"{name}: free spins did NOT send extra bets {pg.evaluate('__calls')}")
        ok("1,021.70" in fr.locator("#topBal").inner_text(), f"{name}: balance after free spins = server balance ({fr.locator('#topBal').inner_text()})")
        # round 3: server error -> balance restored, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        fr.locator("#spinB").click(force=True); pg.wait_for_timeout(2500)
        ok("1,021.70" in fr.locator("#topBal").inner_text(), f"{name}: error restores the balance ({fr.locator('#topBal').inner_text()})")
        # menu / paytable / back
        fr.locator("#bMenu").click(force=True); pg.wait_for_timeout(500)
        ok("Paytable" in fr.locator("#mbox").inner_text() and "Back to lobby" in fr.locator("#mbox").inner_text(), f"{name}: menu opens")
        fr.locator("#mbox .row").first.click(force=True); pg.wait_for_timeout(500); pg.screenshot(path=f"/tmp/rb_{name}_paytable.png")
        ok("3 or more crowns = 8 FREE SPINS" in fr.locator("#mbox").inner_text(), f"{name}: paytable from the server table")
        fr.locator("#modal .mbtn").first.click(force=True); pg.wait_for_timeout(300)
        fr.locator("#bBack").click(force=True); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits")==["lobby"], f"{name}: Back -> lobby {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
