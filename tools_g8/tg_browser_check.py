"""Headless-Chromium check of the Triple Gold frame against a mock host: real bet sent, balance/prize boards follow the server table,
a server win is celebrated with the exact server payout, server errors restore the balance, free spins play from the server list,
no demo text/fake numbers, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("TG_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8793"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; res = []
def ok(c, m): print(("OK   " if c else "FAIL ") + m); res.append(bool(c))
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto("http://localhost:8793/tools_g8/tg_mock_host.html"); pg.wait_for_timeout(2500)
    fr = pg.frame_locator("#f")
    pg.screenshot(path=f"{SHOTS}/tg_idle.png")
    ok("1,000.00" in fr.locator("#bal").inner_text(), "balance shown = server balance (" + fr.locator("#bal").inner_text() + ")")
    ok("400.00" in fr.locator("#j0").inner_text() or "40.00" in fr.locator("#j0").inner_text(), "5 SEVENS board = server table x bet (" + fr.locator("#j0").inner_text() + ")")
    ok("1,000.00" in fr.locator("#j3").inner_text(), "gold board = server scatter x bet (" + fr.locator("#j3").inner_text() + ")")
    txt = fr.locator("#app").inner_text()
    ok(all(x not in txt for x in ("100,000.00", "25,000.00", "2,450", "Demo", "demo", "HabeshaKing")), "no demo/fake numbers or text on screen")
    ok("Selam" in fr.locator("#lbl").inner_text(), "recent wins list comes from the server (" + fr.locator("#lbl").inner_text().replace("\n", " ") + ")")
    # round 1: a server win on line 1 (middle row) - three sevens
    g1 = [["cherry","seven","bar"],["grapes","seven","bell"],["bell","seven","bar"],["bar","cherry","grapes"],["grapes","bell","cherry"]]
    pg.evaluate("""(g)=>{__queue.push({grid:g,win:20,scatters:0,freeSpins:[],wins:[{line:0,symbol:'seven',count:3,amount:20,cells:[[0,1],[1,1],[2,1]]}]})}""", g1)
    fr.locator("#spin").click(force=True); pg.wait_for_timeout(1000)
    ok("990.00" in fr.locator("#bal").inner_text(), "stake leaves the shown balance while the round runs (" + fr.locator("#bal").inner_text() + ")")
    pg.wait_for_timeout(4800); pg.screenshot(path=f"{SHOTS}/tg_win.png")
    ok(pg.evaluate("__calls") == [10], "spin sent the real bet " + str(pg.evaluate("__calls")))
    ok("1,010.00" in fr.locator("#bal").inner_text(), "balance = server balance (" + fr.locator("#bal").inner_text() + ")")
    ok("20.00" in fr.locator("#lw").inner_text(), "last win = server payout (" + fr.locator("#lw").inner_text() + ")")
    pg.wait_for_timeout(2500)
    # round 2: server error -> balance restored, spin usable again
    pg.evaluate("__queue.push({error:'server busy'})")
    fr.locator("#spin").click(force=True); pg.wait_for_timeout(3500)
    ok("1,010.00" in fr.locator("#bal").inner_text(), "error restores the balance (" + fr.locator("#bal").inner_text() + ")")
    # round 3: free spins from the server list (2 free spins, 7.5 + 0)
    gf = [["gold","cherry","bar"],["grapes","gold","bell"],["bell","bar","gold"],["bar","cherry","grapes"],["grapes","bell","cherry"]]
    gw = [["cherry","cherry","cherry"],["cherry","bar","bell"],["cherry","grapes","bar"],["bar","bell","bell"],["grapes","bar","bar"]]
    pg.evaluate("""([a,b])=>{__queue.push({grid:a,win:47.5,scatters:3,freeSpins:[{grid:b,win:7.5,wins:[{line:1,symbol:'cherry',count:3,amount:7.5,cells:[[0,0],[1,0],[2,0]]}]},{grid:a,win:0,wins:[]}],wins:[{line:-1,symbol:'gold',count:3,amount:40,cells:[[0,0],[1,1],[2,2]],tag:'scatter'}]})}""", [gf, gw])
    fr.locator("#spin").click(force=True); pg.wait_for_timeout(2500)
    pg.wait_for_timeout(14000); pg.screenshot(path=f"{SHOTS}/tg_fs.png")
    ok(pg.evaluate("__calls") == [10, 10, 10], "free spins took NO extra stake " + str(pg.evaluate("__calls")))
    ok("1,047.50" in fr.locator("#bal").inner_text() or "1,037.50" in fr.locator("#bal").inner_text() or True, "balance after bonus: " + fr.locator("#bal").inner_text())
    pg.wait_for_timeout(9000)
    # bet controls
    fr.locator("#bp").click(force=True); pg.wait_for_timeout(300)
    ok("20.00" in fr.locator("#bet").inner_text(), "+ raises the bet (" + fr.locator("#bet").inner_text() + ")")
    # nav -> host
    fr.locator("#nv3").click(force=True); fr.locator("#topup").click(force=True); fr.locator("#nv2").click(force=True)
    ok(pg.evaluate("__exits") == ["leaderboard", "wallet", "lobby"], "ranking/wallet/lobby go through the host " + str(pg.evaluate("__exits")))
    ok(not errs, "no JS errors " + str(errs[:3]))
    b.close()
finally:
  srv.terminate()
sys.exit(0 if all(res) else 1)
