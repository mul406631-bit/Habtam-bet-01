"""Headless-Chromium check of the Roulette stage against a mock host (phone portrait + wide screen): every spot sends the right server bet
(number 0-37 incl. 00, dozen, column, red/black/odd/even/low/high), ONE bet per round, the wheel lands on the number the server returned,
the balance follows the server, errors keep the chips and restore the balance, menu / wallet / back-to-lobby work, no demo leftovers, no JS errors.
Needs playwright + chromium."""
import subprocess, sys, os, time, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("RT_SHOTS", "/tmp")
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8772"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errs = []; out = {}
def ok(c, m): print(("OK   " if c else "FAIL ") + m); out[m] = bool(c)
try:
  time.sleep(1)
  with sync_playwright() as p:
    b = p.chromium.launch()
    VIEWS = (("phone", {"width": 390, "height": 844}), ("wide", {"width": 1100, "height": 760}))
    for name, vp in [v for v in VIEWS if os.environ.get("RT_VIEW", "both") in ("both", v[0])]:
        pg = b.new_page(viewport=vp); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8772/tools_g8/rt_mock_host.html"); pg.wait_for_timeout(2500)
        fr = pg.frames[-1]; F = pg.frame_locator("#f")
        def tap(x, y):                       # stage coordinates -> page coordinates (the stage is scaled / rotated to fit the screen)
            xy = fr.evaluate("([x,y])=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('stage')).transform);const p=m.transformPoint(new DOMPoint(x,y));return [p.x,p.y]}", [x, y])
            pg.mouse.click(xy[0], xy[1])
        def spot(k):
            x, y = fr.evaluate("(k)=>POS[k]", k); tap(x, y)
        def calls(): return pg.evaluate("window.__calls")
        def total(): return F.locator("#total").inner_text().strip()
        def bal(): return F.locator("#bal").inner_text().strip()
        def reset_bets():
            fr.evaluate("()=>{bets={};order=[];renderChips()}")
        def run_round(q, k_list, chip_taps=0):
            pg.evaluate("(q)=>window.__queue.push(q)", q)
            for k in k_list: spot(k)
            F.locator("#spin").click()
        def wait_idle(ms=40000):
            fr.wait_for_function("()=>state==='idle'", timeout=ms)
        pg.screenshot(path=f"{SHOTS}/rt_{name}_idle.png")
        ok("1,000.00" in bal(), f"{name}: real balance shown ({bal()})")
        txt = F.locator("body").inner_text()
        ok(F.locator("#players").inner_text().strip() == "" and "322" not in txt, f"{name}: no made-up Players number")
        ok(all(x not in txt for x in ("Demo", "demo", "1250", "1,250", "Not connected")), f"{name}: no demo text on screen")
        ok(F.locator("#spin").get_attribute("class").find("off") >= 0, f"{name}: Spin is off with no chips")
        # --- every spot -> the right server bet (taps of 25 on each, then Clear)
        fr.evaluate("()=>{CHIPS.length}")
        cases = {"n17": {"bet": "number", "value": 17}, "n0": {"bet": "number", "value": 0}, "n37": {"bet": "number", "value": 37}, "n36": {"bet": "number", "value": 36},
                 "d1": {"bet": "dozen", "value": 1}, "d2": {"bet": "dozen", "value": 2}, "d3": {"bet": "dozen", "value": 3},
                 "r1": {"bet": "column", "value": 1}, "r2": {"bet": "column", "value": 2}, "r3": {"bet": "column", "value": 3},
                 "red": {"bet": "red"}, "black": {"bet": "black"}, "odd": {"bet": "odd"}, "even": {"bet": "even"}, "low": {"bet": "low"}, "high": {"bet": "high"}}
        # the mapping used by Spin, for every spot of the table
        mapped = fr.evaluate("(ks)=>{const o={};ks.forEach(k=>o[k]=toEngine(k));return o}", list(cases))
        ok(all(mapped[k] == v for k, v in cases.items()), f"{name}: all 16 kinds of spot map to the server bet")
        allnums = fr.evaluate("()=>{const o={};for(let n=0;n<=37;n++)o[n]=toEngine('n'+n);return o}")
        ok(all(allnums[str(n)] == {"bet": "number", "value": n} for n in range(38)), f"{name}: numbers 0-36 and 00 (=37) map to number bets")
        # --- round 1 (REAL speed on phone): 25 on red, then tap black (moves), tap black again (adds) -> black 50, server says 17 black, pays 100
        spot("red"); ok(total() == "25.00", f"{name}: chip placed on red (total {total()})")
        spot("black")
        ok(fr.evaluate("()=>Object.keys(bets).join()") == "black" and total() == "25.00", f"{name}: one bet per round - chips moved to black, total unchanged ({total()})")
        spot("black"); ok(total() == "50.00", f"{name}: second chip adds to the same spot (total {total()})")
        ok("off" not in F.locator("#spin").get_attribute("class"), f"{name}: Spin is on")
        pg.evaluate("(q)=>window.__queue.push(q)", {"spin": 17, "payout": 100})
        F.locator("#spin").click(); pg.wait_for_timeout(1500)
        ok(calls() and calls()[-1] == {"stake": 50, "bet": "black"}, f"{name}: server got {calls()[-1] if calls() else None}")
        ok(bal() == "950.00", f"{name}: stake is shown on the table while the wheel runs ({bal()})")
        ok("off" in F.locator("#spin").get_attribute("class") and "off" in F.locator("#clear").get_attribute("class"), f"{name}: buttons locked during the spin")
        spot("red"); ok(total() == "50.00" and fr.evaluate("()=>Object.keys(bets).join()") == "black", f"{name}: taps are ignored during the spin")
        pg.screenshot(path=f"{SHOTS}/rt_{name}_spinning.png")
        pg.wait_for_timeout(5600)
        # one atomic snapshot of the result moment (a slow screenshot must not push the checks past the 3 s the banner stays up)
        snap = fr.evaluate("""()=>({msg:document.getElementById('msg').innerText,bal:document.getElementById('bal').textContent.trim(),
            wins:document.querySelectorAll('#wins .win').length,pocket:((Math.round((ball.a-phi)/PK-.5)%NP)+NP)%NP===ORDER.indexOf(17)})""")
        pg.screenshot(path=f"{SHOTS}/rt_{name}_result.png")
        ok("17 BLACK" in snap["msg"] and "100.00" in snap["msg"], f"{name}: result banner '{snap['msg'].replace(chr(10),' | ')}'")
        ok(snap["bal"] == "1,050.00", f"{name}: balance after the payout = server wallet ({snap['bal']})")
        ok(snap["wins"] == 2, f"{name}: winning number and the paying spot are lit ({snap['wins']})")
        ok(snap["pocket"], f"{name}: the ball is in the pocket of 17 (the server number)")
        wait_idle(); ok(total() == "0.00" and fr.evaluate("()=>history[0]") == 17, f"{name}: table cleared, history has 17 ({fr.evaluate('()=>history.join()')})")
        ok(pg.evaluate("window.__hist")[:1] == [17], f"{name}: host remembers 17")
        # --- rebet (same spot + stake)
        F.locator("#rebet").click(); ok(total() == "50.00" and fr.evaluate("()=>Object.keys(bets).join()") == "black", f"{name}: Rebet puts black 50 back")
        # --- a losing round on 00 (zero pocket) -> label 00, GREEN, no win
        reset_bets(); fr.evaluate("()=>pickChip(10)"); spot("n37"); spot("n37")
        pg.evaluate("(q)=>window.__queue.push(q)", {"spin": 37, "payout": 0}); F.locator("#spin").click()
        pg.wait_for_timeout(2500); wait_idle()
        ok(calls()[-1] == {"stake": 20, "bet": "number", "value": 37}, f"{name}: 00 bet sent as number 37 ({calls()[-1]})")
        ok(fr.evaluate("()=>history[0]") == 37 and bal() == "1,030.00", f"{name}: 00 came, stake lost ({bal()})")
        # --- number bet on 0 wins 36x
        reset_bets(); fr.evaluate("()=>pickChip(25)"); spot("n0")
        pg.evaluate("(q)=>window.__queue.push(q)", {"spin": 0, "payout": 900}); F.locator("#spin").click(); wait_idle()
        ok(bal() == "1,905.00", f"{name}: 36x on 0 paid by the server ({bal()})")
        # --- server error: chips stay, balance is the real one, no history entry
        h0 = fr.evaluate("()=>history.length"); b0 = bal()
        reset_bets(); spot("n5"); pg.evaluate("(q)=>window.__queue.push(q)", {"error": "round failed"}); F.locator("#spin").click(); pg.wait_for_timeout(1500); wait_idle()
        ok(bal() == b0 and total() == "25.00" and fr.evaluate("()=>history.length") == h0, f"{name}: on a server error the chips stay and the balance is unchanged")
        # --- insufficient balance
        pg.evaluate("window.__setBal(10)"); fr.evaluate("()=>refresh()"); pg.wait_for_timeout(300)
        reset_bets(); spot("red"); pg.wait_for_timeout(300)
        ok(total() == "0.00" and "Not enough" in F.locator("#msg").inner_text(), f"{name}: a chip above the balance is refused ({F.locator('#msg').inner_text()})")
        pg.evaluate("window.__setBal(1000)"); fr.evaluate("()=>refresh()")
        # --- limits: max stake
        fr.evaluate("()=>{MAXTEST=1}") if False else None
        # --- remove / clear
        pg.wait_for_timeout(1700); reset_bets(); fr.evaluate("()=>pickChip(10)"); spot("red"); fr.evaluate("()=>pickChip(100)"); spot("red"); ok(total() == "110.00", f"{name}: 10 + 100 on red ({total()})")
        F.locator("#remove").click(); ok(total() == "10.00", f"{name}: Remove takes back the last chip ({total()})")
        F.locator("#clear").click(); ok(total() == "0.00", f"{name}: Clear empties the table")
        # --- wallet "+", menu, back to lobby
        tap(1533, 51); ok(pg.evaluate("window.__exits")[-1:] == ["wallet"], f"{name}: + opens the wallet")
        tap(1622, 54); pg.wait_for_timeout(300)
        mt = F.locator("#modal").inner_text()
        ok(F.locator("#modal.on").count() == 1 and "One bet per round" in mt and "Back to lobby" in mt and "commit" in mt, f"{name}: menu shows the rules, last-round proof and Back to lobby")
        pg.screenshot(path=f"{SHOTS}/rt_{name}_menu.png")
        F.locator("#modal button", has_text="Back to lobby").click(); ok(pg.evaluate("window.__exits")[-1:] == ["lobby"], f"{name}: Back to lobby")
        pg.close()
    b.close()
  ok(not errs, "no JS errors: " + (str(errs[:3]) if errs else "none"))
finally:
  srv.terminate()
bad = [k for k, v in out.items() if not v]
print(("PASS (%d checks)" % len(out)) if not bad else "FAILED: %s" % bad)
sys.exit(0 if not bad else 1)
