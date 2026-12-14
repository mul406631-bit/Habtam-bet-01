"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Drone Arena from the app the way the lobby does, waits for the shared server round, places ONE real bet through the screen and checks the
database: the stake is taken once, a second bet in the same race is refused, the winning drone is the server's, and after the race the wallet and
the bet row agree with the payout. Takes about 2-3 minutes (it waits for a real 90 s server round)."""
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
UID = 5031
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5085, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "409" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text else None)
    failed = []; pg.on("requestfailed", lambda r: failed.append(r.url) if "127.0.0.1" in r.url else None)
    pg.goto("http://127.0.0.1:5085/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmDroneOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_drone.js")
    ok(pg.evaluate("GAMES.some(g=>g.key==='drone'&&g.name==='Drone Arena')"), "lobby has the Drone Arena tile")
    pg.evaluate("goToPage('drone')"); pg.wait_for_selector("#dr-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#dr-overlay iframe"); fr.locator("#balance").wait_for(timeout=20000)
    # wait until the 3D scene runs and the real wallet is shown
    pg.wait_for_function("(()=>{const f=document.querySelector('#dr-overlay iframe');return f&&f.contentDocument&&f.contentDocument.getElementById('loading')&&f.contentDocument.getElementById('loading').classList.contains('done');})()", timeout=60000)
    num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))
    t = lambda sel: fr.locator(sel).inner_text()
    def shows(v, secs=12):          # the balance counter animates; slow software rendering needs a moment
        e = time.time() + secs
        while time.time() < e:
            if abs(num(t("#balance")) - v) < 0.011: return True
            time.sleep(0.4)
        return False
    ok(shows(1000.0), "frame shows the REAL wallet: " + t("#balance"))
    ok(fr.locator("#startnow").count() == 0 and fr.locator("#adminnav").count() == 0 and fr.locator("#demo").count() == 0, "no demo controls (start now / admin / demo banner)")
    ok(abs(float(t("#odds").split()[-1].rstrip("x")) - 3.8) < 0.011, "odds come from the server: " + t("#odds"))
    # wait for an open betting window (>= 5 s left) of a fresh race
    t0 = time.time()
    while time.time() - t0 < 180:
        left = t("#left"); secs = int(left.split(":")[0]) * 60 + int(left.split(":")[1]) if ":" in left else 0
        if fr.locator("#place").is_enabled() and "PLACE BET" in t("#placetext") and secs >= 9: break
        time.sleep(0.4)
    ok("PLACE BET" in t("#placetext"), "betting window is open: " + t("#placetext"))
    before = bal()
    pg.evaluate("(()=>{const d=document.querySelector('#dr-overlay iframe').contentDocument;d.querySelectorAll('#drones button')[2].click();d.getElementById('place').click();})()"); time.sleep(1.5)
    ok(abs(bal() - (before - 10)) < 0.011, "stake taken once on the server (%.2f -> %.2f)" % (before, bal()))
    ok("PLACED" in t("#placetext"), "button shows the bet is placed: " + t("#placetext"))
    row = one("SELECT round_no,drone,stake,status FROM live_drone_bets WHERE user_id=?", UID)
    ok(row and row["drone"] == 3 and row["stake"] == 10 and row["status"] == "PENDING", "bet row on drone 3 stored on the server: %s" % (str(tuple(row)) if row else None,))
    ok(shows(before - 10), "screen balance = wallet: " + t("#balance"))
    # a second bet on the same race must be refused by the server
    r = pg.evaluate("apiFetch('/live/drone/bet',{method:'POST',json:{drone:1,stake:5}}).then(()=>'accepted',e=>String(e.message||e))")
    ok(r != "accepted" and abs(bal() - (before - 10)) < 0.011, "second bet in the same race refused: " + str(r))
    # wait for the whole race: the screen must go through countdown -> race -> winner and pay
    seen = set(); deadline = time.time() + 110
    while time.time() < deadline:
        ph = pg.evaluate("document.querySelector('#dr-overlay iframe').contentDocument.body.dataset.phase")
        seen.add(ph)
        if one("SELECT status FROM live_drone_bets WHERE user_id=?", UID)["status"] != "PENDING": break
        time.sleep(1)
    st = one("SELECT round_no,drone,stake,status,payout FROM live_drone_bets WHERE user_id=?", UID)
    ok(st["status"] in ("WON", "LOST"), "the server settled the bet after the race: %s" % (str(tuple(st)),))
    order = w._dr_order(st["round_no"]); won = order[0] == 3
    ok((st["status"] == "WON") == won, "result = the server's finishing order %s" % order)
    exp = round(before - 10 + (10 * w._dr_mult(0.05) if won else 0), 2)
    ok(abs(bal() - exp) < 0.02, "wallet after the race %.2f == expected %.2f" % (bal(), exp))
    ok(one("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='drone'", UID)[0] == 1, "one history row written")
    time.sleep(2)
    try: pg.screenshot(path="/tmp/e2e/drone_result.png", timeout=90000)
    except Exception as e: print("note: screenshot skipped (software WebGL is slow):", type(e).__name__)
    ok("race" in seen or "celebration" in seen or "ready" in seen, "the screen ran through the race phases: %s" % sorted(x for x in seen if x))
    ok(not [e for e in errs if "WebGL" not in e], "no JS errors: %s" % errs[:3])
    ok(not failed, "all files load: %s" % failed[:3])
    pg.evaluate("window.__drHost.exit('lobby')"); time.sleep(0.5)
    ok(pg.evaluate("!document.getElementById('dr-overlay')"), "Exit closes the overlay")
    b.close()
print("drone_e2e_browser_test %s (%d/%d)" % ("PASS" if all(R) else "FAIL", sum(R), len(R)))
sys.exit(0 if all(R) else 1)
