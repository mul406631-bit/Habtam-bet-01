"""Headless-Chromium check of the Safari King stage against a mock host (phone portrait + wide screen): real bet sent, the reels show exactly the server grid,
winning cells follow the server wins, free spins play the server list without extra bets, the balance follows the server, errors restore the balance,
Stop/slam, Auto Play, paytable/menu/navigation work, no fake jackpot/demo text, no JS errors. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("SK_SHOTS", "/tmp")
PORT = "8771"
srv = subprocess.Popen([sys.executable, "-m", "http.server", PORT], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
def wait_idle(pg, frame, tmax=40000):
    t = 0
    while t < tmax:
        if not frame.evaluate("window.__skState().busy"): return True
        pg.wait_for_timeout(250); t += 250
    return False
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(f"http://localhost:{PORT}/tools_g8/sk_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frame_locator("#f"); frame = pg.frames[-1]
        txt = lambda sel: fr.locator(sel).inner_text()
        pg.screenshot(path=f"{SHOTS}/sk_{name}_idle.png")
        ok(frame.evaluate("document.getElementById('stage').style.visibility") == "visible", f"{name}: stage visible (all art loaded)")
        ok("1,000.00" in txt("#bal") and "1,000.00" in txt("#bal2"), f"{name}: real balance shown on both plates ({txt('#bal')})")
        body = fr.locator("body").inner_text()
        ok(all(x not in body for x in ("GRAND", "MAJOR", "MINOR", "MINI", "Demo", "2,450", "Player123", "LuckyFan", "SafariPro", "100,000", "ETB", "demo")), f"{name}: no fake jackpot / demo text on screen")
        ok("Abebe" in txt("#wins") and "1,200" in txt("#wins"), f"{name}: Recent Winners from the server ({txt('#wins')[:40]!r})")
        ok("34.00" in txt("#jv"), f"{name}: JACKPOT plate = server top prize (5 sevens) x bet ({txt('#jv')})")
        ok(txt("#fs").strip() == "0", f"{name}: free-spin counter starts at 0")
        ok("10.00" in txt("#betv"), f"{name}: bet shown ({txt('#betv')})")
        # round 1: server win on line 1 (top row): 3 zebras; 2 crowns -> anticipation path
        g1 = [["zebra","giraffe","elephant"],["zebra","rhino","crown"],["zebra","crown","giraffe"],["elephant","elephant","rhino"],["giraffe","giraffe","elephant"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:1.7,scatters:2,freeSpins:[],wins:[{line:1,symbol:'zebra',count:3,amount:1.7,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        fr.locator("#hSpin").click(force=True); pg.wait_for_timeout(1500); pg.screenshot(path=f"{SHOTS}/sk_{name}_spinning.png")
        ok(frame.evaluate("getComputedStyle(document.getElementById('spinov')).display") == "flex", f"{name}: Stop overlay shows while the round runs")
        ok("990.00" in txt("#bal"), f"{name}: stake is taken at once ({txt('#bal')})")
        pg.wait_for_timeout(4400); pg.screenshot(path=f"{SHOTS}/sk_{name}_win1.png")
        ok(wait_idle(pg, frame), f"{name}: round 1 finished")
        ok(pg.evaluate("__calls") == [10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        ok(frame.evaluate("window.__skView()") == g1, f"{name}: reels show exactly the server grid")
        pg.wait_for_timeout(1200)
        ok("991.70" in txt("#bal"), f"{name}: balance = server balance ({txt('#bal')})")
        ok(abs(frame.evaluate("window.__skState().win") - 1.7) < 1e-9, f"{name}: win shown = server payout ({frame.evaluate('window.__skState().win')})")
        # round 2: 3 crowns -> 2 server free spins (test list), total win 40
        g2 = [["crown","giraffe","giraffe"],["zebra","rhino","zebra"],["elephant","crown","giraffe"],["zebra","zebra","rhino"],["giraffe","crown","elephant"]]
        fs_grid = [["zebra","zebra","giraffe"],["zebra","giraffe","rhino"],["zebra","giraffe","giraffe"],["seven","giraffe","crown"],["rhino","rhino","giraffe"]]
        pg.evaluate("""([g,f])=>{__queue.push({grid:g,win:40,scatters:3,wins:[{line:-1,symbol:'crown',count:3,amount:34,cells:[[0,0],[2,1],[4,1]],tag:'scatter'}],
          freeSpins:[{grid:f,wins:[],win:0},{grid:f,wins:[{line:1,symbol:'zebra',count:3,amount:6,cells:[[0,0],[1,0],[2,0]]}],win:6}]})}""", [g2, fs_grid])
        fr.locator("#hSpin").click(force=True)
        seen_fs = set(); t = 0
        while t < 45000:
            seen_fs.add(txt("#fs").strip())
            if t > 1500 and not frame.evaluate("window.__skState().busy"): break
            pg.wait_for_timeout(200); t += 200
            if t == 9000: pg.screenshot(path=f"{SHOTS}/sk_{name}_fs.png")
        ok({"2", "1"} <= seen_fs, f"{name}: free-spin counter counts down on the Free Spins panel (seen {sorted(seen_fs)})")
        pg.wait_for_timeout(1200)
        ok(pg.evaluate("__calls") == [10, 10], f"{name}: free spins did NOT send extra bets {pg.evaluate('__calls')}")
        ok("1,021.70" in txt("#bal"), f"{name}: balance after free spins = server balance ({txt('#bal')})")
        ok(frame.evaluate("window.__skView()") == fs_grid, f"{name}: reels end on the last server free-spin grid")
        ok(abs(frame.evaluate("window.__skState().win") - 40) < 1e-9, f"{name}: final win = whole round payout ({frame.evaluate('window.__skState().win')})")
        ok(txt("#fs").strip() == "0", f"{name}: free-spin counter back to 0 after the bonus")
        # round 3: server error -> balance restored, reels settle, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        fr.locator("#hSpin").click(force=True); ok(wait_idle(pg, frame), f"{name}: error round ends"); pg.wait_for_timeout(1200)
        ok("1,021.70" in txt("#bal"), f"{name}: error restores the balance ({txt('#bal')})")
        # slam: Spin while running stops the reels quickly
        t0 = time.time(); fr.locator("#hSpin").click(force=True); pg.wait_for_timeout(700); fr.locator("#hSpin").click(force=True)
        ok(wait_idle(pg, frame, 6000), f"{name}: tapping Stop ends the spin quickly ({time.time()-t0:.1f}s)")
        ok(pg.evaluate("__calls") == [10, 10, 10, 10] , f"{name}: slam did not send a second bet {pg.evaluate('__calls')}")
        pg.wait_for_timeout(500)
        # bet controls
        fr.locator("#hPlusB").click(force=True); pg.wait_for_timeout(200)
        ok("20.00" in txt("#betv"), f"{name}: + raises the bet to the next server step ({txt('#betv')})")
        ok("68.00" in txt("#jv"), f"{name}: JACKPOT plate follows the bet ({txt('#jv')})")
        fr.locator("#hMax").click(force=True); pg.wait_for_timeout(200)
        ok("100.00" in txt("#betv"), f"{name}: Max Bet = highest allowed step and does not spin ({txt('#betv')}, calls {len(pg.evaluate('__calls'))})")
        ok(len(pg.evaluate("__calls")) == 4, f"{name}: Max Bet did not start a spin")
        fr.locator("#hMinus").click(force=True); pg.wait_for_timeout(200)
        ok("50.00" in txt("#betv"), f"{name}: - lowers the bet ({txt('#betv')})")
        for _ in range(3): fr.locator("#hMinus").click(force=True); pg.wait_for_timeout(120)
        ok("5.00" in txt("#betv") or "10.00" in txt("#betv"), f"{name}: bet steps down ({txt('#betv')})")
        # Auto Play dialog + a short run
        fr.locator("#hAuto").click(force=True); pg.wait_for_timeout(300)
        ok("25" in fr.locator(".box").inner_text() and "real money" in fr.locator(".box").inner_text(), f"{name}: auto play dialog (max 25, real-money warning)")
        n0 = len(pg.evaluate("__calls"))
        fr.locator(".mdl[data-n='5']").click(force=True); pg.wait_for_timeout(900)
        ok(frame.evaluate("window.__skState().autoLeft") > 0 and frame.evaluate("getComputedStyle(document.getElementById('autoov')).display") == "flex", f"{name}: Auto Play running, Stop shown on the Auto button")
        fr.locator("#hAuto").click(force=True); pg.wait_for_timeout(300)
        ok(frame.evaluate("window.__skState().autoLeft") == 0, f"{name}: Auto button stops Auto Play")
        wait_idle(pg, frame); pg.wait_for_timeout(500)
        ok(len(pg.evaluate("__calls")) == n0 + 1, f"{name}: stopped Auto Play finished its running spin only ({len(pg.evaluate('__calls'))-n0} spin)")
        # bonuses / menu / info / navigation
        fr.locator("#hBon").click(force=True); pg.wait_for_timeout(300)
        ok("8 FREE SPINS" in fr.locator(".box").inner_text() and "Daily bonus" not in fr.locator(".box").inner_text(), f"{name}: Bonuses text from the server table (no fake daily bonus)")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#hMenu").click(force=True); pg.wait_for_timeout(400)
        ok("Game info" in fr.locator(".box").inner_text() and "Back to lobby" in fr.locator(".box").inner_text() and "Demo" not in fr.locator(".box").inner_text(), f"{name}: menu opens (no demo items)")
        fr.locator("#s4").click(force=True); pg.wait_for_timeout(400); pg.screenshot(path=f"{SHOTS}/sk_{name}_info.png")
        ok("3 or more crowns anywhere = 8 FREE SPINS" in fr.locator(".box").inner_text(), f"{name}: paytable from the server table")
        fr.locator(".box .x").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#hSnd").click(force=True); pg.wait_for_timeout(200)
        ok(frame.evaluate("getComputedStyle(document.getElementById('mute')).display") == "block", f"{name}: Sound button mutes (slash shown)")
        fr.locator("#hSnd").click(force=True); pg.wait_for_timeout(200)
        fr.locator("#hPlus").click(force=True); fr.locator("#hRank").click(force=True); fr.locator("#hMenu").click(force=True); pg.wait_for_timeout(300); fr.locator("#s8").click(force=True); pg.wait_for_timeout(300)
        fr.locator("#hExit").click(force=True); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits") == ["wallet", "leaderboard", "lobby", "lobby"], f"{name}: wallet / ranking / menu > Back to lobby / Exit route to the app {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
