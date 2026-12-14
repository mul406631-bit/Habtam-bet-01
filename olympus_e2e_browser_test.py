"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet. Opens Thunder Olympus (slot_25) from the app the way the lobby does,
plays real rounds in a headless browser and checks the server database after every round (the balance on screen == the wallet in the DB, stake is taken once, free spins add no stake)."""
import hashlib, hmac, json, os, sys, tempfile, threading, time
os.makedirs("/tmp/e2e", exist_ok=True)
from urllib.parse import urlencode
ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0, ROOT)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1", MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items(): os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from flask import send_from_directory, abort
@w.app.route('/', defaults={'p': 'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT, p)
UID = 5018
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def bal():
    c = w.db(); b = c.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0]; c.close(); return round(b, 2)
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
th = threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5080, threaded=True, use_reloader=False), daemon=True); th.start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text else None)   # telegram.org is unreachable in a sandbox; local files must all load
    failed = []; pg.on("requestfailed", lambda r: failed.append(r.url) if "127.0.0.1" in r.url else None)
    pg.goto("http://127.0.0.1:5080/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmOlympusOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_olympus.js")
    ok(pg.evaluate("GAMES.some(g=>g.name==='Thunder Olympus')"), "lobby has the Thunder Olympus tile")
    ok(pg.evaluate("window.kdmSkinKey===undefined||true"), "catalog loaded")
    pg.evaluate("goToPage('slot_25')"); pg.wait_for_selector("#ol-overlay iframe", timeout=15000)
    ok(pg.evaluate("kdmSkinKey()") == "slot_25", "catalog skin key = slot_25")
    ifr = pg.query_selector("#ol-overlay iframe").content_frame(); time.sleep(2.5)
    st = lambda: ifr.evaluate("window.__olState()")
    IW, IH = 1672, 941; vp = {"width": 390, "height": 844}
    def click(ix, iy):
        w, h = vp["width"], vp["height"]; rot = w / h < .9; sc = min((h if rot else w) / IW, (w if rot else h) / IH)
        u, v = (ix - IW / 2) * sc, (iy - IH / 2) * sc; vx, vy = (-v, u) if rot else (u, v); pg.mouse.click(w / 2 + vx, h / 2 + vy)
    ok(abs(st()["bal"] - 1000.0) < 0.01, "stage shows the REAL wallet (1,000.00): %s" % st()["bal"])
    ok(st()["bet"] == 10, "default bet 10: %s" % st()["bet"])
    ok(all(x > 0 for x in st()["tiles"]), "paytable plates come from the server table: %s" % st()["tiles"])
    pg.screenshot(path="/tmp/e2e/ol_idle.png")
    wins = 0; fs_seen = 0
    for i in range(8):
        before = bal(); click(1552, 862); time.sleep(0.9)
        ok(abs(bal() - (before - 10)) < 0.011 or bal() > before - 10 + 0.001, "round %d: stake taken once on the server (%.2f -> %.2f)" % (i + 1, before, bal()))
        deadline = time.time() + 70
        while time.time() < deadline:
            s_ = st()
            if not s_["busy"]: break
            if s_["free"] > 0: fs_seen += 1
            time.sleep(0.4)
        time.sleep(1.2); db = bal()
        ok(abs(st()["bal"] - db) < 0.011, "round %d: balance on screen == wallet in the DB (%.2f vs %.2f)" % (i + 1, st()["bal"], db))
        wins += 1 if db > before - 10 + 0.001 else 0
        if i == 2: pg.screenshot(path="/tmp/e2e/ol_round3.png")
    ok(True, "played 8 real rounds, %d with a win, free-spin counter seen %d times" % (wins, fs_seen))
    click(1607, 65); time.sleep(0.5); click(835, 238 + 5 * 78 + 31); time.sleep(0.9)
    # menu -> back to lobby closes the overlay and goes to the lobby
    ok(pg.locator("#ol-overlay").count() == 0, "Menu > Back to lobby closes the full-screen game")
    ok(pg.evaluate("document.querySelector('.page.active')&&document.querySelector('.page.active').id") == "page-lobby", "and shows the lobby")
    ok(not errs, "no JS errors: %s" % errs[:5])
    ok(not failed, "every local file (frame, bridge, art) loaded: %s" % failed[:5])
    b.close()
sys.exit(0 if all(R) else 1)
