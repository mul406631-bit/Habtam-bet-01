"""Headless-Chromium check of the Mather Hen stage against a mock host (phone portrait + wide screen): real bet sent, the reels show exactly the server grid,
winning cells follow the server wins, free spins play the server list without extra bets, the balance follows the server, errors restore the balance,
paytable/menu/navigation work, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("MH_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8769"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8769/tools_g8/mh_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frame_locator("#f"); frame = pg.frames[-1]
        pg.screenshot(path=f"{SHOTS}/mh_{name}_idle.png")
        ok("1,000.00" in fr.locator("#bal").inner_text(), f"{name}: real balance shown ({fr.locator('#bal').inner_text()})")
        ok(fr.locator("#j1 small").inner_text() == "5 ROOSTERS" and fr.locator("#j2 small").inner_text() == "5 BARNS" and fr.locator("#j3 small").inner_text() == "5 HAYSTACKS" and fr.locator("#j4 small").inner_text() == "FREE SPINS", f"{name}: plates are labelled with the real paytable (no GRAND/MAJOR/MINOR/MINI)")
        page_txt = fr.locator("body").inner_text()
        ok(all(x not in page_txt for x in ("GRAND", "MAJOR", "MINOR", "MINI", "500,0", "Demo", "2,450")), f"{name}: no fake jackpot / demo text on screen")
        ok("Abebe" in fr.locator("#wl").inner_text(), f"{name}: Recent Winners from the server")
        ok("34.00" in fr.locator("#j1").inner_text(), f"{name}: 5 ROOSTERS plate = server paytable x bet ({fr.locator('#j1').inner_text()})")
        ok("850.00" in fr.locator("#j3").inner_text(), f"{name}: 5 HAYSTACKS plate = server scatter x bet ({fr.locator('#j3').inner_text()})")
        ok("8" in fr.locator("#j4").inner_text() and "2" in fr.locator("#j4").inner_text(), f"{name}: FREE SPINS plate = server table ({fr.locator('#j4').inner_text()})")
        # round 1: server win on line 1 (top row): 3 cherries
        g1 = [["corn","chick","barn"],["corn","rooster","hay"],["corn","hay","chick"],["barn","barn","rooster"],["hay","hay","chick"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:1.7,scatters:0,freeSpins:[],wins:[{line:1,symbol:'corn',count:3,amount:1.7,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(1500); pg.screenshot(path=f"{SHOTS}/mh_{name}_spinning.png")
        ok("Stop" in fr.locator("#spin").inner_text(), f"{name}: spin button becomes Stop while the round runs")
        pg.wait_for_timeout(4300); pg.screenshot(path=f"{SHOTS}/mh_{name}_win1.png"); pg.wait_for_timeout(2500)
        ok(pg.evaluate("__calls") == [10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        ok(frame.evaluate("window.__mhView()") == g1, f"{name}: reels show exactly the server grid")
        ok("991.70" in fr.locator("#bal").inner_text(), f"{name}: balance = server balance ({fr.locator('#bal').inner_text()})")
        ok("1.70" in fr.locator("#wv").inner_text(), f"{name}: win shown = server payout ({fr.locator('#wv').inner_text()})")
        pg.wait_for_timeout(1000)
        # round 2: 3 scatters -> 2 server free spins (test list), total win 40
        g2 = [["hay","chick","chick"],["corn","rooster","corn"],["barn","hay","chick"],["corn","corn","rooster"],["chick","hay","barn"]]
        fs_grid = [["corn","corn","chick"],["corn","chick","barn"],["corn","chick","chick"],["rooster","chick","hay"],["barn","barn","chick"]]
        pg.evaluate("""([g,f])=>{__queue.push({grid:g,win:40,scatters:3,wins:[{line:-1,symbol:'hay',count:3,amount:34,cells:[[0,0],[2,1],[4,1]],tag:'scatter'}],
          freeSpins:[{grid:f,wins:[],win:0},{grid:f,wins:[{line:1,symbol:'corn',count:3,amount:6,cells:[[0,0],[1,0],[2,0]]}],win:6}]})}""", [g2, fs_grid])
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(7000); pg.screenshot(path=f"{SHOTS}/mh_{name}_fs.png")
        ok("LEFT" in fr.locator("#j4").inner_text() or "FREE" in fr.locator("#winpop small").inner_text(), f"{name}: free-spin counter on the FREE SPINS plate / intro while the bonus runs ({fr.locator('#j4').inner_text()})")
        pg.wait_for_timeout(16000)
        ok(pg.evaluate("__calls") == [10, 10], f"{name}: free spins did NOT send extra bets {pg.evaluate('__calls')}")
        ok("1,021.70" in fr.locator("#bal").inner_text(), f"{name}: balance after free spins = server balance ({fr.locator('#bal').inner_text()})")
        ok(frame.evaluate("window.__mhView()") == fs_grid, f"{name}: reels end on the last server free-spin grid")
        ok("40.00" in fr.locator("#wv").inner_text(), f"{name}: final win = whole round payout ({fr.locator('#wv').inner_text()})")
        ok("8" in fr.locator("#j4").inner_text() and "LEFT" not in fr.locator("#j4").inner_text(), f"{name}: FREE SPINS plate back to the server table after the bonus ({fr.locator('#j4').inner_text()})")
        pg.screenshot(path=f"{SHOTS}/mh_{name}_after_fs.png")
        # round 3: server error -> balance restored, reels settle, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(4500)
        ok("1,021.70" in fr.locator("#bal").inner_text(), f"{name}: error restores the balance ({fr.locator('#bal').inner_text()})")
        ok("Spin" in fr.locator("#spin").inner_text(), f"{name}: spin button is usable again after the error")
        # bet controls + max bet
        fr.locator("#plus").click(force=True); pg.wait_for_timeout(200)
        ok("20.00" in fr.locator("#bv").inner_text(), f"{name}: + raises the bet to the next server step ({fr.locator('#bv').inner_text()})")
        ok("68.00" in fr.locator("#j1").inner_text(), f"{name}: plates follow the bet ({fr.locator('#j1').inner_text()})")
        fr.locator("#max").click(force=True); pg.wait_for_timeout(200)
        ok("100.00" in fr.locator("#bv").inner_text(), f"{name}: Max Bet = highest allowed step ({fr.locator('#bv').inner_text()})")
        fr.locator("#minus").click(force=True); pg.wait_for_timeout(200)
        ok("50.00" in fr.locator("#bv").inner_text(), f"{name}: - lowers the bet ({fr.locator('#bv').inner_text()})")
        fr.locator(".chip[data-v='5']").click(force=True); pg.wait_for_timeout(200)
        ok("5.00" in fr.locator("#bv").inner_text() and "on" in (fr.locator(".chip[data-v='5']").get_attribute("class") or ""), f"{name}: chip 5 sets the bet ({fr.locator('#bv').inner_text()})")
        fr.locator("#max").click(force=True); pg.wait_for_timeout(200); fr.locator("#minus").click(force=True); pg.wait_for_timeout(200)
        # auto play dialog
        fr.locator("#auto").click(force=True); pg.wait_for_timeout(300)
        ok("25" in fr.locator(".box").inner_text() and "real money" in fr.locator(".box").inner_text(), f"{name}: auto play dialog (max 25, real-money warning)")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        # menu / info / navigation
        fr.locator("#menu").click(force=True); pg.wait_for_timeout(400)
        ok("Game info" in fr.locator(".box").inner_text() and "Back to lobby" in fr.locator(".box").inner_text() and "Demo" not in fr.locator(".box").inner_text(), f"{name}: menu opens (no demo items)")
        fr.locator("#s4").click(force=True); pg.wait_for_timeout(400); pg.screenshot(path=f"{SHOTS}/mh_{name}_info.png")
        ok("3 or more haystacks anywhere = 8 FREE SPINS" in fr.locator(".box").inner_text(), f"{name}: paytable from the server table")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#topup").click(force=True); fr.locator("#rank").click(force=True); fr.locator("#menu").click(force=True); pg.wait_for_timeout(300); fr.locator("#s8").click(force=True); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits") == ["wallet", "leaderboard", "lobby"], f"{name}: wallet / ranking / menu > Back to lobby route to the app {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
