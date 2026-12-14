"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet. Opens Andar Bahar from the app the way the lobby does,
plays real rounds in a headless browser and checks the server database after every round: stake is taken once, the balance on screen == the wallet in the DB,
the joker and the cards on the table == the ones the server stored, the winner shown == the server winner, and the payout == stake x (1-edge)/P(side)."""
import hashlib, hmac, json, os, sys, tempfile, threading, time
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
UID = 5019
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def bal():
    c = w.db(); b = c.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0]; c.close(); return round(b, 2)
def last_round():
    c = w.db(); r = c.execute("SELECT stake,payout,outcome_json FROM game_history WHERE user_id=? AND game_key='andarbahar' ORDER BY id DESC LIMIT 1", (UID,)).fetchone()
    n = c.execute("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='andarbahar'", (UID,)).fetchone()[0]; c.close()
    return (float(r[0]), float(r[1]), json.loads(r[2])) if r else None, n
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
th = threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5083, threaded=True, use_reloader=False), daemon=True); th.start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
import re
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
AW = {"andar": 0.5150060024009604, "bahar": 0.4849939975990396}
RK = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']; SU = ['\u2660','\u2665','\u2666','\u2663']; lab = lambda x: RK[x % 13] + SU[x // 13]
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text else None)
    failed = []; pg.on("requestfailed", lambda r: failed.append(r.url) if "127.0.0.1" in r.url else None)
    pg.goto("http://127.0.0.1:5083/"); pg.wait_for_function("typeof goToPage==='function' && typeof setupAndarBahar==='function' && String(setupAndarBahar).includes('open.apply')", timeout=20000)
    ok(True, "app loaded with kdm_andarbahar_stage.js (setupAndarBahar is the new bridge)")
    ok(pg.evaluate("typeof GAMES!=='undefined' && JSON.stringify(GAMES).toLowerCase().includes('andarbahar')"), "lobby catalog has Andar Bahar")
    pg.evaluate("goToPage('andarbahar')"); pg.wait_for_selector("#ab-overlay iframe", timeout=15000)
    fr = [f for f in pg.frames if f != pg.main_frame][-1]; F = pg.frame_locator("#ab-overlay iframe"); F.locator("#balv").wait_for(); time.sleep(1.5)
    t = lambda sel: F.locator(sel).inner_text()
    num = lambda s: float(s.replace(",", "").split()[0])
    def hs(sel): x, y = fr.evaluate("(s)=>{const r=document.querySelector(s);return [r.offsetLeft+r.offsetWidth/2,r.offsetTop+r.offsetHeight/2]}", sel); tap(x, y)
    def tap(x, y):
        xy = fr.evaluate("([x,y])=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('stage')).transform);const p=m.transformPoint(new DOMPoint(x,y));return [p.x,p.y]}", [x, y]); pg.mouse.click(xy[0], xy[1])
    ok(abs(num(t("#balv")) - 1000.0) < 0.01, "frame shows the REAL wallet (1,000.00): " + t("#balv"))
    edge = fr.evaluate("()=>EDGE"); ok(abs(edge - 0.05) < 1e-9, "frame got the server house edge (%s)" % edge)
    ok(abs(float(t("#bnx").replace("x", "")) - round(max((1 - edge) / AW["andar"], (1 - edge) / AW["bahar"]), 2)) < 0.011, "banner = best real multiple (%s)" % t("#bnx"))
    pg.screenshot(path="/tmp/e2e/ab_idle.png")
    plan = [("andar", 100, 1), ("bahar", 50, 2), ("andar", 20, 1), ("bahar", 200, 1), ("andar", 10, 3), ("bahar", 100, 1)]
    wins = 0
    for i, (side, amt, taps) in enumerate(plan):
        fr.evaluate("(a)=>{bi=STEPS.indexOf(a);bet=a;showBet()}", amt)
        for _ in range(taps): hs("#bAndar" if side == "andar" else "#bBahar")
        stake = float(amt * taps); ok(abs(num(t("#sA" if side == "andar" else "#sB")) - stake) < 0.01, "round %d: %s x%d on %s -> stake %.2f" % (i + 1, amt, taps, side, stake))
        before = bal(); lr0, n0 = last_round()
        hs("#play"); time.sleep(1.8)
        lr, n1 = last_round()
        ok(n1 == n0 + 1 and abs(lr[0] - stake) < 0.011, "round %d: ONE server round with stake %.2f (rows %d -> %d)" % (i + 1, stake, n0, n1))
        o = lr[2]; want = round(stake * (1 - edge) / AW[side], 2) if o["winner"] == side else 0.0
        ok(abs(lr[1] - want) < 0.011, "round %d: server winner %s -> payout %.2f == stake x (1-edge)/P" % (i + 1, o["winner"], lr[1]))
        ok(abs(bal() - (before - stake + lr[1])) < 0.011, "round %d: wallet = before - stake + payout (%.2f)" % (i + 1, bal()))
        ok(abs(num(t("#balv")) - (before - stake)) < 0.011, "round %d: screen shows the stake on the table while dealing (%s)" % (i + 1, t("#balv")))
        deadline = time.time() + 90
        while time.time() < deadline and fr.evaluate("()=>state") != "idle": time.sleep(0.4)
        time.sleep(0.5)
        ok(abs(num(t("#balv")) - bal()) < 0.011, "round %d: balance on screen == wallet in the DB (%.2f vs %.2f)" % (i + 1, num(t("#balv")), bal()))
        ok(fr.evaluate("()=>results[0]") == ("A" if o["winner"] == "andar" else "B"), "round %d: Recent Results winner == server winner %s" % (i + 1, o["winner"]))
        wins += 1 if lr[1] > 0 else 0
    ok(True, "played %d real rounds, %d with a win" % (len(plan), wins))
    # cards on the table for one more round are the stored ones
    fr.evaluate("(a)=>{bi=STEPS.indexOf(a);bet=a;showBet()}", 50); hs("#bAndar"); lr0, n0 = last_round(); hs("#play")
    fr.wait_for_function("()=>document.querySelectorAll('#cards .card.hit').length===1", timeout=60000)
    lr, n1 = last_round(); o = lr[2]
    shown = fr.evaluate("()=>[...document.querySelectorAll('#cards .card')].map(e=>e.querySelector('.c b').textContent+e.querySelector('.c small').textContent)")
    seq = []
    for k in range(max(len(o["andar"]), len(o["bahar"]))):
        if k < len(o["andar"]): seq.append(o["andar"][k])
        if k < len(o["bahar"]): seq.append(o["bahar"][k])
    ok(n1 == n0 + 1 and shown == [lab(o["joker"])] + [lab(x) for x in seq], "table shows the stored joker + %d cards in the stored order" % len(seq))
    pg.screenshot(path="/tmp/e2e/ab_deal.png")
    deadline = time.time() + 90
    while time.time() < deadline and fr.evaluate("()=>state") != "idle": time.sleep(0.4)
    # menu -> Back to lobby closes the overlay and shows the lobby
    hs("#hMenu"); time.sleep(0.5); F.locator("#modal button", has_text="Back to lobby").click(force=True); time.sleep(0.8)
    ok(pg.locator("#ab-overlay").count() == 0, "Menu > Back to lobby closes the full-screen game")
    ok(pg.evaluate("document.querySelector('.page.active')&&document.querySelector('.page.active').id") == "page-lobby", "and shows the lobby")
    ok(not errs, "no JS errors: %s" % errs[:5])
    ok(not failed, "every local file (frame, bridge, art) loaded: %s" % failed[:5])
    b.close()
print("AB_E2E=" + ("PASS" if all(R) else "FAIL")); sys.exit(0 if all(R) else 1)
