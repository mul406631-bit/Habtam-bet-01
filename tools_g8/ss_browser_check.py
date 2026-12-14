"""Sunshine Fruits frame in headless Chromium with a MOCK host (no server): the frame must send the exact bet, draw the server grid, show only server amounts,
take no extra bet in free spins, restore the balance on an error, and every control must work. Run: python3 tools_g8/ss_browser_check.py"""
import os, sys, threading, http.server, functools, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
class Q(H.func):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = True
def check(n, c):
    global ok; print(("PASS " if c else "FAIL ") + n); ok = ok and bool(c)
W = lambda g: g
def cols(m): return m
def run(vw, vh, tag, shot):
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": vw, "height": vh}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://127.0.0.1:%d/tools_g8/ss_mock_host.html" % port); fr = pg.frame_locator("#f")
        fr.locator("#bal").wait_for(); pg.wait_for_function("document.getElementById('f').contentDocument.querySelector('#bal').textContent.indexOf('1,000.00')>=0", timeout=8000)
        ev = lambda js: pg.evaluate("(function(){var d=document.getElementById('f').contentDocument,w=document.getElementById('f').contentWindow;return " + js + "})()")
        idle = lambda: pg.wait_for_function("!document.getElementById('f').contentDocument.querySelector('#spin').classList.contains('busy')", timeout=40000)
        check(tag + " balance from host", "1,000.00" in fr.locator("#bal").inner_text())
        check(tag + " default bet 10", "10.00" in fr.locator("#bv").inner_text())
        wl = fr.locator("#wl").inner_text(); check(tag + " real recent winners (Abebe, Selam; html escaped)", "Abebe" in wl and "Selam" in wl and "<b>Dawit</b>" in wl and fr.locator("#wl b b").count() == 0)
        check(tag + " prize boards = server paytable x bet (5 SEVENS 34.00)", "5 SEVENS" in fr.locator("#j1").inner_text() and "34.00" in fr.locator("#j1").inner_text())
        # losing spin
        fr.locator("#spin").click(); idle()
        check(tag + " spin sends exact bet 10", ev("parent.__calls.slice()") == [10])
        check(tag + " balance after loss 990", "990.00" in fr.locator("#bal").inner_text())
        # winning spin (line 1 = middle row, 5 cherries)
        win_grid = [["orange", "cherry", "melon"] for _ in range(5)]
        pg.evaluate("window.__queue.push({grid:%s,win:12.5,wins:[{line:0,symbol:'cherry',count:5,amount:12.5,cells:[[0,1],[1,1],[2,1],[3,1],[4,1]]}],freeSpins:[],scatters:0})" % str(win_grid).replace("'", '"'))
        fr.locator("#spin").click(); time.sleep(5.2)
        check(tag + " win pop shows server amount 12.50", "12.50" in fr.locator("#wv").inner_text())
        idle(); check(tag + " balance after win 992.50 (990-10+12.5)", "992.50" in fr.locator("#bal").inner_text())
        # free spins: one stake only
        g0 = [["bell", "cherry", "melon"], ["orange", "bell", "melon"], ["melon", "cherry", "bell"], ["orange", "cherry", "melon"], ["orange", "cherry", "melon"]]
        fsg = [["orange", "cherry", "melon"] for _ in range(5)]
        fsw = [{"line": 0, "symbol": "cherry", "count": 5, "amount": 2.0, "cells": [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]]}]
        import json
        q = {"grid": g0, "win": 34.0, "wins": [{"line": -1, "symbol": "bell", "count": 3, "amount": 34.0, "cells": [[0, 0], [1, 1], [2, 2]], "tag": "scatter"}],
             "freeSpins": [{"grid": fsg, "wins": fsw, "win": 0.0} for _ in range(2)], "scatters": 3}
        calls0 = len(ev("parent.__calls")); pg.evaluate("window.__queue.push(%s)" % json.dumps(q))
        fr.locator("#spin").click(); idle()
        check(tag + " free spins: ONE stake only (calls +1)", len(ev("parent.__calls")) == calls0 + 1)
        check(tag + " free spins: balance = before - stake + server win", abs(float(fr.locator("#bal").inner_text().replace(",", "").replace(" Br", "")) - (992.5 - 10 + 34)) < 0.01)
        # server error restores balance
        before = ev("parent.__bal()"); pg.evaluate("window.__queue.push({error:'boom'})")
        fr.locator("#spin").click(); idle(); time.sleep(1.0)   # balance counter tweens for 0.7 s
        check(tag + " error: balance restored from host", abs(float(fr.locator("#bal").inner_text().replace(",", "").replace(" Br", "")) - before) < 0.01)
        # controls
        fr.locator(".chip[data-v='50']").click(); check(tag + " chip 50", "50.00" in fr.locator("#bv").inner_text())
        check(tag + " boards follow the bet (5 SEVENS 170.00)", "170.00" in fr.locator("#j1").inner_text())
        fr.locator("#minus").click(); check(tag + " minus -> 20", "20.00" in fr.locator("#bv").inner_text())
        fr.locator("#plus").click(); fr.locator("#plus").click(); check(tag + " plus x2 -> 100", "100.00" in fr.locator("#bv").inner_text())
        fr.locator("#max").click(); check(tag + " max bet = highest affordable (100)", "100.00" in fr.locator("#bv").inner_text())
        fr.locator(".chip[data-v='5']").click()
        fr.locator("#menu").click(); check(tag + " menu opens", fr.locator(".mrow").count() == 5)
        fr.locator("[data-act='paytable']").click(); check(tag + " paytable shows server x-values", "×3.4" in fr.locator(".box").inner_text() and "FREE SPINS" in fr.locator(".box").inner_text())
        fr.locator(".x").click()
        fr.locator("#menu").click(); fr.locator("[data-act='goWallet']").click(); check(tag + " wallet -> host.openWallet", "wallet" in ev("parent.__exits")); fr.locator(".x").click()
        fr.locator("#rank").click(); check(tag + " ranking -> leaderboard", "leaderboard" in ev("parent.__exits"))
        fr.locator("#topup").click()
        fr.locator("#menu").click(); fr.locator("[data-act='goBack']").click(); check(tag + " back -> lobby", "lobby" in ev("parent.__exits")); fr.locator(".x").click()
        # auto play: stops at the limit and sends bets
        c1 = len(ev("parent.__calls")); fr.locator("#auto").click(); time.sleep(7); fr.locator("#auto").click(); idle()
        check(tag + " auto play spins repeatedly then stops", len(ev("parent.__calls")) >= c1 + 2 and "Auto Play" in fr.locator("#autoT").inner_text())
        pg.screenshot(path=shot)
        check(tag + " no JS errors (%s)" % "; ".join(errs)[:200], not errs)
        b.close()
run(1100, 760, "[wide]", "/tmp/ss_wide.png")
run(390, 844, "[phone]", "/tmp/ss_phone.png")
srv.shutdown(); sys.exit(0 if ok else 1)
