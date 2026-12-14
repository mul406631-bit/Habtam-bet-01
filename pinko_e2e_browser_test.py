"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Plinko -> the new Pinko frame, drops balls through the REAL engine and checks game_history + users.balance + what the frame shows."""
import hashlib, hmac, json, os, re, sys, tempfile, threading, time
os.makedirs("/tmp/e2e", exist_ok=True)
from urllib.parse import urlencode
ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0, ROOT)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1", MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.15")
import webapp_api as w
import plinko_math as P
from flask import send_from_directory, abort
@w.app.route('/', defaults={'p': 'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT, p)
UID = 5191
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit(); conn.close()
def bal():
    c = w.db(); r = c.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0]; c.close(); return round(r, 2)
def hist():
    c = w.db(); r = c.execute("SELECT * FROM game_history WHERE user_id=? AND game_key='plinko' ORDER BY id", (UID,)).fetchall(); c.close(); return r
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5091, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))
SHOT = os.environ.get("PINKO_SHOTS", "/tmp/e2e")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1000, "height": 563}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    # ignored: no internet in the sandbox (external scripts/fonts of the lobby) and the deliberate 400 of the "insufficient balance" step
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and not any(x in m.text for x in ("favicon", "ERR_NAME_NOT_RESOLVED", "ERR_INTERNET_DISCONNECTED", "status of 400")) else None)
    pg.goto("http://127.0.0.1:5091/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmPinkoOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_pinko_live.js")
    pg.evaluate("goToPage('plinko')"); pg.wait_for_selector("#pk-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#pk-overlay iframe"); fr.locator("#drop").wait_for(timeout=15000)
    F = [f for f in pg.frames if f != pg.main_frame][0]
    t = lambda sel: fr.locator(sel).inner_text()
    F.wait_for_function("window.__PK && window.__PK.st && window.__PK.bal > 0", timeout=15000); time.sleep(.6)
    ok(abs(num(t("#balance")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#balance"))
    s = pg.evaluate("apiFetch('/games/plinko/settings')"); edge = float(s["house_edge"])
    mults = F.evaluate("PINKO_CONFIG.mults")
    ok(mults == s["pinko_table"] and len(mults) == 11, f"slots show the server table x{mults[0]} ... x{mults[5]} ... x{mults[10]}")
    ok(abs(sum(p * m for p, m in zip(P.probs(10), mults)) - (1 - edge)) < 0.001, "slot table RTP == 1 - edge")
    ok(t("#histRows").strip() != "" and "appear here" in t("#histRows"), "no invented history before the first drop")
    ok(F.evaluate("document.getElementById('cv').width") > 0, "canvas board rendered")
    pg.screenshot(path=SHOT + "/pinko_landscape.png")

    # --- one drop
    b0 = bal(); F.evaluate("document.getElementById('bBox').click()"); fr.locator("#bi").fill("20"); fr.locator("#ok").click(); time.sleep(.3)
    ok(num(t("#bVal")) == 20.0, "bet box set to 20")
    fr.locator("#drop").evaluate("e=>e.click()")
    F.wait_for_function("window.__PK.pending===0 && window.__PK.balls.length>=1", timeout=15000)
    F.wait_for_function("window.__PK.last!==null", timeout=15000)
    time.sleep(1.2)
    h = hist(); ok(len(h) == 1, "one round in game_history")
    o = json.loads(h[0]["outcome_json"]); slot = sum(o["path"])
    last = F.evaluate("({slot:__PK.last.slot, win:__PK.last.win, mult:__PK.last.mult, path:__PK.last.path})")
    ok(last["path"] == o["path"] and last["slot"] == slot, f"ball path/slot on screen == server path (slot {slot})")
    ok(abs(last["win"] - float(h[0]["payout"])) < 0.005 and abs(last["mult"] - mults[slot]) < 0.0006, f"win {last['win']} / x{last['mult']} == server")
    ok(abs(bal() - (b0 - 20 + float(h[0]["payout"]))) < 0.011, f"wallet exact: {bal()}")
    time.sleep(1.0)
    ok(abs(num(t("#balance")) - bal()) < 0.011, f"shown balance == DB: {t('#balance')} vs {bal()}")
    ok("x" in t("#histRows"), "Game History shows the real drop: " + t("#histRows").replace("\n", " "))
    pg.screenshot(path=SHOT + "/pinko_after_drop.png")

    # --- several balls in the air + auto play (every ball one server round, strictly serialised)
    n0 = len(hist()); b0 = bal(); fr.locator("#auto").evaluate("e=>e.click()")     # first option = 10 balls
    F.wait_for_function("document.getElementById('autoT').textContent.indexOf('Auto')===0", timeout=5000)
    deadline = time.time() + 40
    while time.time() < deadline and len(hist()) < n0 + 10: time.sleep(.5)
    F.wait_for_function("window.__PK.pending===0", timeout=20000); time.sleep(2.5)
    hh = hist(); ok(len(hh) == n0 + 10, f"auto play x10 = exactly 10 more server rounds ({len(hh) - n0})")
    ok(F.evaluate("__PK.st.auto") == 0 and "Auto Play" in t("#autoT"), "auto play stopped by itself after 10")
    paid = sum(float(r["payout"]) for r in hh[n0:]); ok(abs(bal() - (b0 - 200 + paid)) < 0.02, f"wallet exact after 10 auto drops: {bal()}")
    ok(abs(num(t("#balance")) - bal()) < 0.011, f"shown balance == DB after auto: {t('#balance')}")
    ok(all(len(json.loads(r["outcome_json"])["path"]) == 10 for r in hh), "all server paths have 10 pegs")
    pg.screenshot(path=SHOT + "/pinko_after_auto.png")

    # --- menu screens are real
    F.evaluate("document.getElementById('menu').click()"); time.sleep(.4)
    fr.locator('[data-act="history"]').evaluate("e=>e.click()"); fr.locator(".modal .hrow").first.wait_for(timeout=8000)
    ok(fr.locator(".modal .hrow").count() == len(hist()), f"Round History lists the real rounds ({fr.locator('.modal .hrow').count()})")
    fr.locator(".modal .x").evaluate("e=>e.click()"); time.sleep(.4)
    F.evaluate("document.getElementById('menu').click()"); time.sleep(.3); fr.locator('[data-act="ranking"]').evaluate("e=>e.click()"); time.sleep(1.0)
    ok("Biggest real wins" in t(".modal"), "Ranking is the real 24h ranking")
    fr.locator(".modal .x").evaluate("e=>e.click()"); time.sleep(.4)
    F.evaluate("document.getElementById('logoBtn').click()"); time.sleep(.5)
    rt = t(".modal"); ok("house edge" in rt and ("%d%%" % round(edge * 100)) in rt and "chance" in rt, "How to Play shows the real table, chances and the house edge")
    pg.screenshot(path=SHOT + "/pinko_rules.png")
    fr.locator(".modal .x").evaluate("e=>e.click()"); time.sleep(.4)
    F.evaluate("document.getElementById('menu').click()"); time.sleep(.3); fr.locator('[data-act="proof"]').evaluate("e=>e.click()"); time.sleep(.5)
    seed_txt = fr.locator(".modal .mono").nth(1).inner_text().strip(); commit_txt = fr.locator(".modal .mono").nth(0).inner_text().strip()
    ok(len(seed_txt) == 64 and hashlib.sha256(seed_txt.encode()).hexdigest() == commit_txt, "Last Round Proof: sha256(server seed) == commit")
    fr.locator(".modal .x").evaluate("e=>e.click()"); time.sleep(.4)

    # --- Clear only clears the panel; the server history stays
    n = len(hist()); fr.locator("#clear").evaluate("e=>e.click()"); time.sleep(.5)
    ok("appear here" in t("#histRows") and len(hist()) == n, "Clear empties the panel only, server history untouched")

    # --- insufficient balance: nothing is staked, nothing breaks
    c = w.db(); c.execute("UPDATE users SET balance=? WHERE user_id=?", (5.0, UID)); c.commit(); c.close()
    pg.evaluate("refreshBalance && refreshBalance()"); F.evaluate("__PK.A.balance().then(b=>{__PK.st.balance=b})"); time.sleep(.5)
    F.evaluate("document.getElementById('wallet').click()"); time.sleep(.4); ok("Add funds" in t(".modal"), "wallet pill opens the real wallet modal"); fr.locator(".modal .x").evaluate("e=>e.click()"); time.sleep(.4)
    # the frame still believes the old balance until it syncs: the SERVER must be the one that refuses
    F.evaluate("__PK.st.bet=20"); n = len(hist())
    F.evaluate("window.__lastDrop = __PK.drop()"); time.sleep(1.8)
    ok(len(hist()) == n and bal() == 5.0, "server refuses a stake above the real balance; wallet untouched")
    F.wait_for_function("window.__PK.pending===0", timeout=10000); time.sleep(1.0)
    ok(abs(num(t("#balance")) - 5.0) < 0.011, "frame re-syncs to the real wallet after the refusal: " + t("#balance"))

    # --- back to lobby closes the frame and returns to the lobby
    F.evaluate("document.getElementById('menu').click()"); time.sleep(.3)
    try: F.evaluate("setTimeout(()=>document.querySelector('[data-act=exit]').click(),50)")
    except Exception: pass
    time.sleep(1.5)
    ok(pg.locator("#pk-overlay").count() == 0, "Back to lobby closes the game")

    # --- phone portrait: the board rotates like the demo
    pg2 = ctx.new_page(); pg2.set_viewport_size({"width": 390, "height": 780}); pg2.goto("http://127.0.0.1:5091/"); pg2.wait_for_function("typeof kdmPinkoOpen==='function'", timeout=20000)
    c = w.db(); c.execute("UPDATE users SET balance=? WHERE user_id=?", (500.0, UID)); c.commit(); c.close()
    pg2.evaluate("goToPage('plinko')"); pg2.wait_for_selector("#pk-overlay iframe", timeout=15000); time.sleep(2.0); pg2.screenshot(path=SHOT + "/pinko_portrait.png")
    ok(True, "portrait screenshot taken")
    b.close()
ok(not errs, "no JS errors: " + "; ".join(errs[:3]))
print("PINKO E2E", "PASS (%d/%d)" % (sum(R), len(R)) if all(R) else "FAIL (%d/%d)" % (sum(R), len(R))); sys.exit(0 if all(R) else 1)
