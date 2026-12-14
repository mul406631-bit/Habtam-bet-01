"""Browser end-to-end test for Road Hen 2: real engine, real app, real wallet."""
import hashlib, hmac, json, os, re, sys, tempfile, threading, time
os.makedirs("/tmp/e2e", exist_ok=True)
from urllib.parse import urlencode
ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0, ROOT)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1", MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from flask import send_from_directory, abort
@w.app.route('/', defaults={'p': 'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT, p)
UID = 5043
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def one(sql, *a):
    c = w.db(); r = c.execute(sql, a).fetchone(); c.close(); return r
bal = lambda: round(one("SELECT balance FROM users WHERE user_id=?", UID)[0], 2)
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5089, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))


def rounds():
    c = w.db(); r = c.execute("SELECT * FROM realtime_game_rounds WHERE user_id=? AND game_key='roadhen2' ORDER BY id", (UID,)).fetchall(); c.close(); return r
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 900, "height": 440}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5089/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmRoadHen2Open==='function'", timeout=20000)
    def open_game():
        pg.evaluate("goToPage('roadhen2')"); pg.wait_for_selector("#rh2-overlay iframe", timeout=15000)
        f = pg.frame_locator("#rh2-overlay iframe"); f.locator("#cashBtn").wait_for(timeout=15000); time.sleep(2)
        return f, pg.query_selector("#rh2-overlay iframe").content_frame()
    fr, frame = open_game()
    state = lambda: frame.evaluate("__CR.G.state")
    def wait(s):
        for _ in range(40):
            if state() == s: return True
            time.sleep(.25)
        return False
    ok(abs(num(fr.locator("#balance").inner_text()) - 1000) < .01, "real wallet shown")
    pg.screenshot(path="/tmp/e2e/r2a.png")
    START = bal()
    for i in range(14):
        wait("idle"); fr.locator("#cashBtn").click(); wait("wait")
        fr.locator("#stopBtn").click(); time.sleep(.5)
        for _ in range(30):
            if state() in ("wait", "dead", "idle"): break
            time.sleep(.25)
        if state() == "wait": fr.locator("#cashBtn").click(); time.sleep(.8)
        wait("idle")
        st = {r["status"] for r in rounds()}
        if {"WON", "LOST"} <= st: break
    hist = frame.evaluate("__CR.A.getHistory()"); rs = rounds()
    ok({"WON", "LOST"} <= {r["status"] for r in rs}, "both win and loss played")
    ok(abs(bal() - (START - sum(r["stake"] for r in rs) + sum(h["win"] for h in hist))) < .011, "wallet = start - stakes + wins")
    for i in range(10):
        wait("idle"); fr.locator("#cashBtn").click(); wait("wait"); fr.locator("#stopBtn").click(); time.sleep(3)
        if state() == "wait": break
    if state() == "wait":
        pg.reload(); pg.wait_for_function("typeof kdmRoadHen2Open==='function'", timeout=20000)
        fr, frame = open_game()
        ok(state() == "wait" and frame.evaluate("__CR.G.step") == 1, "open round resumed after reload")
        pg.screenshot(path="/tmp/e2e/r2b.png")
        fr.locator("#cashBtn").click(); wait("idle")
    ok(not [r for r in rounds() if r["status"] == "ACTIVE"], "no round left open")
    fr.locator("#brand").click(); time.sleep(1)
    ok(not pg.evaluate("!!document.querySelector('#rh2-overlay')"), "back to lobby")
    ok(not errs, "no JS errors %s" % errs[:3])
    b.close()
print("ALL PASS" if all(R) else "SOME FAILED"); sys.exit(0 if all(R) else 1)
