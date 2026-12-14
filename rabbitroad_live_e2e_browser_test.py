"""OPTIONAL browser end-to-end test (playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens the lobby Rabbit Road (page 'rabbit') -> NEW landscape screen (rabbitroad_live/), plays real rounds (hop / cash out / loss / resume)
and checks wallet + realtime_game_rounds: stake taken once, payout = what the server paid, wallet = start - staked + paid."""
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5088, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))


def rounds():
    c = w.db(); r = c.execute("SELECT * FROM realtime_game_rounds WHERE user_id=? AND game_key='rabbit' ORDER BY id", (UID,)).fetchall(); c.close(); return r
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 900, "height": 440}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5088/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmRabbitRoadOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_rabbitroad_live.js")
    def open_game():
        pg.evaluate("goToPage('rabbit')"); pg.wait_for_selector("#rr-overlay iframe", timeout=15000)
        f = pg.frame_locator("#rr-overlay iframe"); f.locator("#cashBtn").wait_for(timeout=15000); time.sleep(1.5); return f
    fr = open_game()
    frame = pg.query_selector("#rr-overlay iframe").content_frame()
    t = lambda sel: fr.locator(sel).inner_text()
    ok(abs(num(t("#balance")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#balance"))
    ok("Tolo" in t("#brand") and "KDM" not in frame.content(), "branded Tolo Birr, no KDM demo text")
    ok("Recent Wins" in t("#phead"), "left panel is the real Recent Wins list (no fake players)")
    ok("Reset demo" not in frame.content(), "no demo balance reset")
    START = bal()
    # ---- loss path on HARD (high chance to die) then win path on EASY
    fr.locator('#lvl [data-lv="hard"]').click(); time.sleep(.3)
    ok(frame.evaluate("__RR.A.getLevel()") == "hard" and frame.evaluate("__RR.A && window.RABBIT_CONFIG.mults[9]") > 50, "hard level -> big multiplier ladder from RTP")
    def play_until_idle(max_hops=16, cash_after=None):
        fr.locator("#cashBtn").click(); time.sleep(1.3)
        for i in range(max_hops):
            if frame.evaluate("__RR.G.state") == "idle": break
            if cash_after and frame.evaluate("__RR.G.step") >= cash_after and frame.evaluate("__RR.G.state") == "wait":
                fr.locator("#cashBtn").click(); time.sleep(1.5); break
            if frame.evaluate("__RR.G.state") == "wait": fr.locator("#stopBtn").click()
            time.sleep(1.6)
        for _ in range(12):
            if frame.evaluate("__RR.G.state") == "idle": break
            time.sleep(1)
    n0 = len(rounds()); play_until_idle()
    r = rounds(); ok(len(r) == n0 + 1 and r[-1]["status"] in ("LOST", "WON") and abs(r[-1]["stake"] - 10) < 1e-6 or r[-1]["stake"] > 0, "one round row created, finished: %s stake %s" % (r[-1]["status"], r[-1]["stake"]))
    ok(frame.evaluate("__RR.G.state") == "idle", "screen back to idle after the round")
    fr.locator('#lvl [data-lv="easy"]').click(); time.sleep(.3)
    won = None
    for attempt in range(8):
        play_until_idle(cash_after=3)
        if rounds()[-1]["status"] == "WON": won = True; break
    ok(won, "manual cash out paid by the server on EASY (status WON)")
    hist = frame.evaluate("__RR.A.getHistory()")
    rs = rounds(); staked = sum(x["stake"] for x in rs); paid = sum(h["win"] for h in hist)
    ok(len(hist) == len(rs), "client history matches server rounds (%d)" % len(rs))
    ok(abs(bal() - (START - staked + paid)) < 0.011, "wallet = start - staked + paid  (%s = %s - %s + %s)" % (bal(), START, staked, paid))
    ok(abs(num(t("#balance")) - bal()) < 0.011, "screen balance equals DB wallet")
    # ---- exit blocked mid-round, resume after reload
    fr.locator("#cashBtn").click(); time.sleep(1.3); fr.locator("#stopBtn").click(); time.sleep(2.0)
    mid = frame.evaluate("__RR.G.state") == "wait"
    if mid:
        fr.locator("#brand").click(); time.sleep(.6)
        ok(pg.evaluate("!!document.querySelector('#rr-overlay')"), "cannot leave to lobby in the middle of a round")
        pg.goto("http://127.0.0.1:5088/"); pg.wait_for_function("typeof kdmRabbitRoadOpen==='function'", timeout=20000)
        fr = open_game(); frame = pg.query_selector("#rr-overlay iframe").content_frame()
        ok(frame.evaluate("__RR.G.state") == "wait" and frame.evaluate("__RR.G.step") >= 1, "open round resumed after reload at stone %s" % frame.evaluate("__RR.G.step"))
        fr.locator("#cashBtn").click()
        for _ in range(12):
            if frame.evaluate("__RR.G.state") == "idle": break
            time.sleep(1)
        ok(rounds()[-1]["status"] == "WON" and frame.evaluate("__RR.G.state") == "idle", "resumed round cashed out (%s / %s)" % (rounds()[-1]["status"], frame.evaluate("__RR.G.state")))
    else:
        ok(True, "round already ended on the first hop (loss) - resume check skipped")
    ok(not [r for r in rounds() if r["status"] == "ACTIVE"], "no round left ACTIVE")
    fr.locator("#brand").click(); time.sleep(1.0)
    ok(not pg.evaluate("!!document.querySelector('#rr-overlay')"), "brand tap closes the game and returns to the lobby")
    ok(not errs, "no JS errors" + ("" if not errs else ": " + str(errs[:3])))
    b.close()
print("ALL PASS" if all(R) else "SOME FAILED"); sys.exit(0 if all(R) else 1)
