"""Headless-Chromium check of the Royal Coin 5 stage against a mock host (phone portrait + wide screen): real bet sent, the reels show exactly the server grid,
winning cells/lines follow the server wins, free spins play the server list without extra bets, the balance follows the server, errors restore the balance,
paytable/menu/navigation work, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8767"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("small", {"width": 360, "height": 640}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8767/tools_g8/rc_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frame_locator("#f"); frame = pg.frames[-1]
        pg.screenshot(path=f"/tmp/rc_{name}_idle.png")
        ok("1,000.00" in fr.locator("#bal").inner_text(), f"{name}: real balance shown ({fr.locator('#bal').inner_text()})")
        ok("Abebe" in fr.locator("#lbl").inner_text() or name == "small", f"{name}: Recent Winners from the server")
        ok("34.00" in fr.locator("#j0 b").inner_text(), f"{name}: 5 SEVENS tile = server paytable x bet ({fr.locator('#j0 b').inner_text()})")
        ok("340.00" in fr.locator("#j2 b").inner_text() or "850" in fr.locator("#j2 b").inner_text(), f"{name}: 5 COINS tile = server scatter x bet ({fr.locator('#j2 b').inner_text()})")
        # round 1: server win on line 1 (top row): 3 cherries
        g1 = [["cherry","bell","diamond"],["cherry","seven","coins"],["cherry","coins","bell"],["diamond","diamond","seven"],["coins","coins","bell"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:1.7,scatters:0,freeSpins:[],wins:[{line:1,symbol:'cherry',count:3,amount:1.7,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(1500); pg.screenshot(path=f"/tmp/rc_{name}_spinning.png"); pg.wait_for_timeout(5800)
        pg.screenshot(path=f"/tmp/rc_{name}_win1.png")
        ok(pg.evaluate("__calls") == [10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        ok(frame.evaluate("window.__rcView()") == g1, f"{name}: reels show exactly the server grid")
        ok("991.70" in fr.locator("#bal").inner_text(), f"{name}: balance = server balance ({fr.locator('#bal').inner_text()})")
        ok("1.70" in fr.locator("#lw").inner_text(), f"{name}: Last Win = server payout ({fr.locator('#lw').inner_text()})")
        pg.wait_for_timeout(1200)
        # round 2: 3 scatters -> 2 server free spins (test list), total win 40
        g2 = [["coins","bell","bell"],["cherry","seven","cherry"],["diamond","coins","bell"],["cherry","cherry","seven"],["bell","coins","diamond"]]
        fs_grid = [["cherry","cherry","bell"],["cherry","bell","diamond"],["cherry","bell","bell"],["seven","bell","coins"],["diamond","diamond","bell"]]
        pg.evaluate("""([g,f])=>{__queue.push({grid:g,win:40,scatters:3,wins:[{line:-1,symbol:'coins',count:3,amount:34,cells:[[0,0],[2,1],[4,1]],tag:'scatter'}],
          freeSpins:[{grid:f,wins:[],win:0},{grid:f,wins:[{line:1,symbol:'cherry',count:3,amount:6,cells:[[0,0],[1,0],[2,0]]}],win:6}]})}""", [g2, fs_grid])
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(6500); pg.screenshot(path=f"/tmp/rc_{name}_fs.png")
        ok(fr.locator("#fsb.on").count() == 1 or fr.locator("#msg").inner_text().startswith(("WIN", "FREE")), f"{name}: free-spin badge / message while the bonus runs")
        pg.wait_for_timeout(16000)
        ok(pg.evaluate("__calls") == [10, 10], f"{name}: free spins did NOT send extra bets {pg.evaluate('__calls')}")
        ok("1,021.70" in fr.locator("#bal").inner_text(), f"{name}: balance after free spins = server balance ({fr.locator('#bal').inner_text()})")
        ok(frame.evaluate("window.__rcView()") == fs_grid, f"{name}: reels end on the last server free-spin grid")
        ok("40.00" in fr.locator("#lw").inner_text(), f"{name}: Last Win = whole round payout ({fr.locator('#lw').inner_text()})")
        pg.screenshot(path=f"/tmp/rc_{name}_after_fs.png")
        # round 3: server error -> balance restored, reels settle, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        fr.locator("#spin").click(force=True); pg.wait_for_timeout(4500)
        ok("1,021.70" in fr.locator("#bal").inner_text(), f"{name}: error restores the balance ({fr.locator('#bal').inner_text()})")
        ok(fr.locator("#spin b").inner_text() == "SPIN", f"{name}: spin button is usable again after the error")
        # bet controls + max bet
        fr.locator("#bp").click(force=True); pg.wait_for_timeout(200)
        ok("20.00" in fr.locator("#bet").inner_text(), f"{name}: + raises the bet to the next server step ({fr.locator('#bet').inner_text()})")
        fr.locator("#max").click(force=True); pg.wait_for_timeout(200)
        ok("100.00" in fr.locator("#bet").inner_text(), f"{name}: Max Bet = highest allowed step ({fr.locator('#bet').inner_text()})")
        fr.locator(".chip[data-v='5']").click(force=True); pg.wait_for_timeout(200)
        ok("5.00" in fr.locator("#bet").inner_text(), f"{name}: chip sets the bet ({fr.locator('#bet').inner_text()})")
        # menu / info / navigation
        fr.locator("#menu").click(force=True); pg.wait_for_timeout(400)
        ok("Game info" in fr.locator("#mb").inner_text() and "Back to lobby" in fr.locator("#mb").inner_text() and "Demo" not in fr.locator("#mb").inner_text(), f"{name}: menu opens (no demo items)")
        fr.locator("#s4").click(force=True); pg.wait_for_timeout(400); pg.screenshot(path=f"/tmp/rc_{name}_info.png")
        ok("3 or more coins anywhere = 8 FREE SPINS" in fr.locator("#mb").inner_text(), f"{name}: game info from the server table")
        fr.locator("#mc").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#topup").click(force=True); fr.locator("#nv3").click(force=True); fr.locator("#nv1").click(force=True); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits") == ["wallet", "leaderboard", "lobby"], f"{name}: wallet / ranking / home route to the app {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
