"""Headless-Chromium check of the Thunder Olympus stage against a mock host (phone portrait + wide screen): real bet sent, the reels show exactly the server grid,
free spins play the server list without extra bets, the balance follows the server, errors restore the balance, bet controls / menu / paytable / navigation work,
no JS errors. The whole stage is one canvas, so clicks are mapped from artwork coordinates (1672x941) to the screen exactly like the game does. Needs playwright + chromium."""
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("OL_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8770"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = c
IW, IH = 1672, 941
def click(pg, vp, ix, iy):
    w, h = vp["width"], vp["height"]; rot = w / h < .9; sc = min((h if rot else w) / IW, (w if rot else h) / IH)
    u, v = (ix - IW / 2) * sc, (iy - IH / 2) * sc
    vx, vy = (-v, u) if rot else (u, v)
    pg.mouse.click(w / 2 + vx, h / 2 + vy)
def center(r): return (r[0] + r[2] / 2, r[1] + r[3] / 2)
SPIN, PLUS, MINUS, MAX, AUTO = center((1440,800,225,125)), center((346,848,72,62)), center((30,848,72,62)), center((1270,815,155,105)), center((1095,815,160,105))
ADD, RANK, BONUS, MENU, C5 = center((918,24,60,60)), center((1160,15,120,100)), center((1295,15,118,100)), center((1550,15,115,100)), center((584,812,112,112))
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760})):
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8770/tools_g8/ol_mock_host.html"); pg.wait_for_timeout(3000)
        frame = pg.frames[-1]; st = lambda: frame.evaluate("window.__olState()")
        pg.screenshot(path=f"{SHOTS}/ol_{name}_idle.png")
        s0 = st()
        ok(abs(s0["bal"] - 1000) < 0.01, f"{name}: real balance loaded ({s0['bal']})")
        ok(s0["rows"] == 3, f"{name}: Recent Winners from the server ({s0['rows']})")
        ok([round(x, 2) for x in s0["tiles"]] == [34.0, 10.2, 850.0], f"{name}: plates = server paytable x bet {s0['tiles']}")
        g1 = [["emerald","ruby","temple"],["emerald","zeus","orb"],["emerald","orb","ruby"],["temple","temple","zeus"],["orb","orb","ruby"]]
        pg.evaluate("""(g)=>{__queue.push({grid:g,win:1.7,scatters:0,freeSpins:[],wins:[{line:1,symbol:'emerald',count:3,amount:1.7,cells:[[0,0],[1,0],[2,0]]}]})}""", g1)
        click(pg, vp, *SPIN); pg.wait_for_timeout(1300); pg.screenshot(path=f"{SHOTS}/ol_{name}_spinning.png")
        ok(st()["state"] == "spinning" and st()["busy"], f"{name}: round is running (reels spin until the server grid arrives)")
        pg.wait_for_timeout(3600); pg.screenshot(path=f"{SHOTS}/ol_{name}_win1.png"); pg.wait_for_timeout(2200)
        ok(pg.evaluate("__calls") == [10], f"{name}: spin sent the real bet {pg.evaluate('__calls')}")
        ok(frame.evaluate("window.__olView()") == g1, f"{name}: reels show exactly the server grid")
        ok(abs(st()["bal"] - 991.70) < 0.011, f"{name}: balance = server balance ({st()['bal']})")
        ok(not st()["busy"], f"{name}: round finished, spin usable again")
        # round 2: 3 scatters -> 2 server free spins, total win 40
        g2 = [["orb","ruby","ruby"],["emerald","zeus","emerald"],["temple","orb","ruby"],["emerald","emerald","zeus"],["ruby","orb","temple"]]
        fs_grid = [["emerald","emerald","ruby"],["emerald","ruby","temple"],["emerald","ruby","ruby"],["zeus","ruby","orb"],["temple","temple","ruby"]]
        pg.evaluate("""([g,f])=>{__queue.push({grid:g,win:40,scatters:3,wins:[{line:-1,symbol:'orb',count:3,amount:34,cells:[[0,0],[2,1],[4,1]],tag:'scatter'}],
          freeSpins:[{grid:f,wins:[],win:0},{grid:f,wins:[{line:1,symbol:'emerald',count:3,amount:6,cells:[[0,0],[1,0],[2,0]]}],win:6}]})}""", [g2, fs_grid])
        click(pg, vp, *SPIN); pg.wait_for_timeout(7600); pg.screenshot(path=f"{SHOTS}/ol_{name}_fs.png")
        ok(st()["free"] in (1, 2) and st()["busy"], f"{name}: free-spin counter while the bonus runs (free={st()['free']})")
        pg.wait_for_timeout(15000)
        ok(pg.evaluate("__calls") == [10, 10], f"{name}: free spins did NOT send extra bets {pg.evaluate('__calls')}")
        ok(abs(st()["bal"] - 1021.70) < 0.011, f"{name}: balance after free spins = server balance ({st()['bal']})")
        ok(frame.evaluate("window.__olView()") == fs_grid, f"{name}: reels end on the last server free-spin grid")
        ok(abs(st()["lastWin"] - 40) < 0.011 and not st()["busy"], f"{name}: whole-round win = server payout ({st()['lastWin']})")
        pg.screenshot(path=f"{SHOTS}/ol_{name}_after_fs.png")
        # round 3: server error -> balance restored, reels settle, no crash
        pg.evaluate("__queue.push({error:'server busy'})")
        click(pg, vp, *SPIN); pg.wait_for_timeout(4500); pg.screenshot(path=f"{SHOTS}/ol_{name}_error.png")
        ok(abs(st()["bal"] - 1021.70) < 0.011 and not st()["busy"], f"{name}: error restores the balance and unlocks spin ({st()['bal']})")
        # bet controls
        click(pg, vp, *PLUS); pg.wait_for_timeout(250)
        ok(st()["bet"] == 20, f"{name}: + raises the bet to the next server step ({st()['bet']})")
        ok(abs(st()["tiles"][0] - 68) < 0.01, f"{name}: plates follow the bet ({st()['tiles']})")
        click(pg, vp, *MAX); pg.wait_for_timeout(250)
        ok(st()["bet"] == 100, f"{name}: Max Bet = highest allowed step ({st()['bet']})")
        click(pg, vp, *MINUS); pg.wait_for_timeout(250); pg.mouse.up()
        ok(st()["bet"] == 50, f"{name}: - lowers the bet ({st()['bet']})")
        click(pg, vp, *C5); pg.wait_for_timeout(250)
        ok(st()["bet"] == 5, f"{name}: chip 5 sets the bet ({st()['bet']})")
        # modals
        click(pg, vp, *AUTO); pg.wait_for_timeout(300); pg.screenshot(path=f"{SHOTS}/ol_{name}_auto.png")
        ok(st()["modal"] == "auto", f"{name}: auto play dialog opens")
        click(pg, vp, 1085, 175); pg.wait_for_timeout(250); ok(st()["modal"] is None, f"{name}: dialog closes")
        click(pg, vp, *BONUS); pg.wait_for_timeout(300); pg.screenshot(path=f"{SHOTS}/ol_{name}_bonus.png"); ok(st()["modal"] == "bonus", f"{name}: bonuses info opens (no daily claim)")
        click(pg, vp, 1085, 175); pg.wait_for_timeout(250)
        click(pg, vp, *MENU); pg.wait_for_timeout(300); pg.screenshot(path=f"{SHOTS}/ol_{name}_menu.png"); ok(st()["modal"] == "menu", f"{name}: menu opens")
        click(pg, vp, 835, 238 + 2 * 78 + 31); pg.wait_for_timeout(300); pg.screenshot(path=f"{SHOTS}/ol_{name}_pay.png"); ok(st()["modal"] == "pay", f"{name}: paytable opens")
        click(pg, vp, 1085, 175); pg.wait_for_timeout(250)
        click(pg, vp, *ADD); click(pg, vp, *RANK); pg.wait_for_timeout(300)
        click(pg, vp, *MENU); pg.wait_for_timeout(300); click(pg, vp, 835, 238 + 5 * 78 + 31); pg.wait_for_timeout(300)
        ok(pg.evaluate("__exits") == ["wallet", "leaderboard", "lobby"], f"{name}: wallet / ranking / back to lobby route to the app {pg.evaluate('__exits')}")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:", errs[:8])
sys.exit(1 if errs or not all(out.values()) else 0)
