"""Streak 777 frame in headless Chromium with a MOCK host (no server): sends the exact bet, draws the server grid, no extra bet in free spins,
restores the balance on error, no JS errors. Run: python3 tools_g8/s7_browser_check.py"""
import os, threading, http.server, functools, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ok = True
def check(n, c):
    global ok; print(("PASS " if c else "FAIL ") + n); ok = ok and bool(c)
G = lambda: [["cherry","orange","grapes"],["bar","seven","cherry"],["grapes","star","orange"],["cherry","cherry","seven"],["orange","bar","grapes"]]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1672, "height": 941}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto("http://127.0.0.1:%d/tools_g8/s7_mock_host.html" % port); time.sleep(2.5)
    pg.screenshot(path="/tmp/s7_idle.png")
    fr = [f for f in pg.frames if "streak777" in f.url or f != pg.main_frame][0]
    click = lambda x, y: pg.mouse.click(x, y)
    pg.evaluate("window.__queue.push({grid:%s,win:25,wins:[{line:0,symbol:'cherry',count:3,amount:25,cells:[[0,1],[1,1],[2,1]]}],freeSpins:[],scatters:1})" % __import__("json").dumps(G()))
    click(1556, 855); time.sleep(0.5)
    calls = pg.evaluate("window.__calls"); check("exact bet 10 sent", calls == [10])
    time.sleep(3.2); pg.screenshot(path="/tmp/s7_win.png"); time.sleep(3)
    check("balance = 1000-10+25", abs(pg.evaluate("window.__bal()") - 1015) < .01)
    pg.evaluate("window.__queue.push({error:'boom'})"); click(1556, 855); time.sleep(3)
    check("error does not change real balance", abs(pg.evaluate("window.__bal()") - 1015) < .01)
    fs = {"grid": G(), "wins": [], "win": 0}
    pg.evaluate("window.__queue.push({grid:%s,win:40,wins:[],freeSpins:[{grid:%s,wins:[{line:1,symbol:'seven',count:3,amount:40,cells:[[0,0],[1,0],[2,0]]}],win:40},{grid:%s,wins:[],win:0}],scatters:3})" % (__import__("json").dumps(G()),__import__("json").dumps(G()),__import__("json").dumps(G())))
    n0 = len(pg.evaluate("window.__calls")); click(1556, 855); time.sleep(5); pg.screenshot(path="/tmp/s7_fs.png"); time.sleep(12)
    check("free spins take a single stake", len(pg.evaluate("window.__calls")) == n0 + 1)
    check("balance after free-spin round", abs(pg.evaluate("window.__bal()") - 1045) < .01)
    click(1555, 66); time.sleep(.5); check("menu modal opens", "Paytable" in pg.frames[1].evaluate("document.getElementById('modal').innerText") if len(pg.frames)>1 else False)
    pg.screenshot(path="/tmp/s7_menu.png")
    check("no JS errors", not errs)
    if errs: print(errs[:5])
    b.close()
print("S7_BROWSER=" + ("PASS" if ok else "FAIL"))
