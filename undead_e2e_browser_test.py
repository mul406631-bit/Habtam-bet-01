"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet. Opens Undead Swarm from the app the
way the lobby does, bets RED and BLUE through the screen, cashes out by hand, waits for the shared server round to end and checks the database:
stakes taken once, a second bet in the round refused, payout from the SERVER multiplier, wallet = bets, next round opens by itself. About 2 minutes."""
import hashlib, hmac, json, math, os, re, sys, tempfile, threading, time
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
UID = 5041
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5086, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 640, "height": 360}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "409" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text and "404" not in m.text else None)
    pg.goto("http://127.0.0.1:5086/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmUndeadOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_undead.js")
    ok(pg.evaluate("GAMES.some(g=>g.key==='undead'&&g.name==='Undead Swarm')"), "lobby has the Undead Swarm tile")
    pg.evaluate("goToPage('undead')"); pg.wait_for_selector("#ud-overlay iframe", timeout=15000)
    FR = "document.querySelector('#ud-overlay iframe').contentDocument"
    pg.wait_for_function("(()=>{const d=%s;return d&&d.getElementById('loading')&&d.getElementById('loading').classList.contains('done');})()" % FR, timeout=90000)
    ev = lambda js: pg.evaluate("(()=>{const d=%s;%s})()" % (FR, js))
    txt = lambda sel: ev("return (d.querySelector('%s')||{textContent:''}).textContent" % sel)
    num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))
    def shows(v, secs=14):
        e = time.time() + secs
        while time.time() < e:
            try:
                if abs(num(txt("#money")) - v) < 0.011: return True
            except Exception: pass
            time.sleep(0.4)
        return False
    ok(shows(1000.0), "frame shows the REAL wallet: " + txt("#money"))
    ok(ev("return !d.getElementById('startnow') && !d.getElementById('demo') && !d.getElementById('adminnav')"), "no demo controls (start now / demo banner)")
    ok(ev("return !!d.querySelector('#nav [data-open=home]')"), "menu has Home (back to the lobby)")
    def shot(path):          # software WebGL can be slow: a missing picture never fails the test
        try: pg.screenshot(path=path, timeout=60000)
        except Exception as e: print("note: screenshot skipped:", str(e)[:60])
    phase = lambda: ev("return d.body.dataset.phase")
    def wait_phase(p, secs=150, min_left=0):
        e = time.time() + secs
        while time.time() < e:
            if phase() == p and (min_left == 0 or ev("return parseFloat(d.getElementById('left').textContent.split(':').pop())||0") >= min_left): return True
            time.sleep(0.25)
        return False
    placed = False                      # a slow machine can miss a window: the server then (correctly) refuses, so wait for a fresh one
    for attempt in range(4):
        if not wait_phase("betting", 150, 4.5): continue
        before = bal()
        ev("const p=d.querySelectorAll('#pills .pill')[2];if(p.classList.contains('on'))p.click();"); time.sleep(0.2)     # 3.5x target OFF: RED is cashed out by hand
        ev("d.querySelector('#bet-red .place').click();"); time.sleep(1.6)
        if abs(bal() - (before - 100)) < 0.011: placed = True; break
    ok(placed, "a betting window was open and RED (default 100) was taken once on the server (%.2f -> %.2f)" % (before, bal()))
    ev("const p=d.querySelectorAll('#pills .pill')[1];if(!p.classList.contains('on'))p.click();d.querySelector('#bet-blue .place').click();"); time.sleep(1.6)   # 2.00x target, BLUE
    rows = [tuple(r) for r in w.db().execute("SELECT side,stake,auto,status FROM live_undead_bets WHERE user_id=? ORDER BY id", (UID,)).fetchall()]
    ok(rows == [("red", 100.0, None, "PENDING"), ("blue", 100.0, 2.0, "PENDING")], "bet rows stored on the server (red by hand, blue auto 2.00x): %s" % (rows,))
    ok(abs(bal() - (before - 200)) < 0.011 and shows(before - 200), "screen balance = wallet after two bets: " + txt("#money"))
    r = pg.evaluate("apiFetch('/live/undead/bet',{method:'POST',json:{side:'red',stake:10}}).then(()=>'accepted',e=>String(e.message||e))")
    ok("accepted" != r and abs(bal() - (before - 200)) < 0.011, "a second RED bet in the same round is refused by the server: %s" % r)
    shot("/tmp/e2e/undead_betting.png")
    ok(wait_phase("run", 40), "the run starts for everyone (phase=%s)" % phase())
    e = time.time() + 20
    while time.time() < e and phase() == "run" and num(txt("#mult")) < 1.10: time.sleep(0.05)       # tap as soon as it is worth cashing out
    m1 = num(txt("#mult")); ok(m1 > 1.0, "multiplier climbs from the server clock: " + txt("#mult"))
    # cash out RED by hand through the screen
    ev("d.querySelector('#bet-red .place').click();"); time.sleep(1.0)
    red = w.db().execute("SELECT status,mult,payout FROM live_undead_bets WHERE user_id=? AND side='red'", (UID,)).fetchone()
    car_over = phase() in ("overrun", "survived")
    if red["status"] == "WON":
        ok(1.01 <= red["mult"] <= 10 and abs(red["payout"] - math.floor(100 * red["mult"] * 100 + 1e-6) / 100) < 0.011, "hand cash out paid by the SERVER multiplier: %sx -> %s" % (red["mult"], red["payout"]))
    else:
        ok(car_over or red["status"] == "LOST", "the player was overrun before the tap (a real outcome): %s" % (tuple(red),))
    ok(wait_phase("overrun", 60) or phase() == "survived", "the player is overrun or survives (phase=%s)" % phase())
    time.sleep(2.2)
    shot("/tmp/e2e/undead_result.png")
    rows = [tuple(r) for r in w.db().execute("SELECT side,status,mult,payout FROM live_undead_bets WHERE user_id=? ORDER BY id", (UID,)).fetchall()]
    ok(all(r[1] in ("WON", "LOST") for r in rows), "both bets are settled by the server: %s" % (rows,))
    paid = sum(r[3] or 0 for r in rows); ok(abs(bal() - (before - 200 + paid)) < 0.011, "wallet = before - stakes + payouts (%.2f)" % bal())
    ok(shows(bal()), "screen balance = wallet after the round: " + txt("#money"))
    hist = ev("return d.querySelectorAll('#recentList li').length")
    ok(hist > 0, "recent results are shown")
    # next round opens by itself on the same shared clock, and the result of the old one is in the history table
    ok(wait_phase("betting", 40), "the next round opens by itself")
    st = pg.evaluate("apiFetch('/live/undead/state')")
    ok(st["history"] and st["history"][0]["multiplier"] >= 1.0 and st["commit"] and len(st["last_seed"]) == 64, "state: history + commit/seed present")
    leaked = pg.evaluate("apiFetch('/live/undead/state').then(s=>JSON.stringify(s))")
    ok('"crash"' not in leaked, "state never carries a raw overrun-point field")
    # exit button gives the lobby back
    ev("d.querySelector('#nav [data-open=home]').click();"); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#ud-overlay')"), "exit closes the full-screen game")
    ok(not errs, "no console/page errors: %s" % errs[:5])
    b.close()
print("%d/%d checks passed" % (sum(R), len(R)))
sys.exit(0 if all(R) else 1)
