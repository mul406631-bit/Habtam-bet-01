"""Deposit screenshot rules through the real /api/deposit route: rejected own receipt may be re-sent; pending/approved/other user's stay blocked;
the unique-index race returns a clean 409 (not 500)."""
import hashlib, hmac, io, json, os, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
import webapp_api as w
def need(c, m):
    if not c: print("DEPOSIT_RESUBMIT=FAIL:", m); sys.exit(1)
def init_data(uid):
    f = {"auth_date": str(int(time.time())), "user": json.dumps({"id": uid, "first_name": "T"}, separators=(",", ":")), "query_id": "q"}
    s = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, s.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
# no real Telegram: pretend delivery to staff worked
w.get_staff_ids = lambda: [1]
w.tg_send_photo_bytes = lambda *a, **k: {"ok": True, "result": {"photo": [{"file_id": "F"}]}}
c = w.app.test_client()
def dep(uid, img):
    w._rate_limit_hits.clear()
    r = c.post("/api/deposit", data={"amount": "10", "screenshot": (io.BytesIO(img), "s.png")}, headers={"X-Telegram-Init-Data": init_data(uid)}, content_type="multipart/form-data")
    return r.status_code, r.get_json(silent=True) or {}
conn = w.db(); cur = conn.cursor()
for u in (1, 2): cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (u + 7000, 0.0, "2026-01-01 00:00:00"))
conn.commit(); A, B = 7001, 7002
st, r = dep(A, b"img-one"); need(st == 200, f"first deposit {st} {r}"); pid = r["payment_id"]
st, r = dep(A, b"img-one"); need(st == 409, "pending duplicate must stay blocked")
cur.execute("UPDATE payments SET status='rejected' WHERE id=?", (pid,)); conn.commit()
st, r = dep(B, b"img-one"); need(st == 409, "another user's rejected receipt must stay blocked")
st, r = dep(A, b"img-one"); need(st == 200, f"own rejected receipt must be re-sendable, got {st} {r}")
cur.execute("SELECT status,screenshot_hash FROM payments WHERE id=?", (pid,)); old = cur.fetchone()
need(old["status"] == "rejected", "old row keeps its rejected status")
cur.execute("UPDATE payments SET status='approved' WHERE id=?", (r["payment_id"],)); conn.commit()
st, r2 = dep(A, b"img-one"); need(st == 409, "approved duplicate must stay blocked")
# race: the pre-check passes but the unique index fires on INSERT -> clean 409
real = w.hashlib.sha256
img = b"race-img"; h = real(img).hexdigest()
cur.execute("INSERT INTO payments(user_id,first_name,amount,status,created_at,screenshot_hash) VALUES(?,?,?,?,?,?)", (B, "x", 5, "pending", "2026-01-01 00:00:00", h)); conn.commit()
orig = w.db
class FakeCur:  # make the first SELECT (pre-check) miss, as if the other request had not inserted yet
    def __init__(s, c): s.c = c; s.n = 0
    def execute(s, sql, *a):
        if "FROM payments WHERE screenshot_hash" in sql: return s.c.execute("SELECT id,user_id,status FROM payments WHERE 0")
        return s.c.execute(sql, *a)
    def __getattr__(s, k): return getattr(s.c, k)
class FakeConn:
    def __init__(s, c): s.c = c
    def cursor(s): return FakeCur(s.c.cursor())
    def __getattr__(s, k): return getattr(s.c, k)
w.db = lambda: FakeConn(orig())
w.app.config["PROPAGATE_EXCEPTIONS"]=True; w.app.testing=True
import traceback
try:
    st, r = dep(A, img)
except Exception: traceback.print_exc(); st, r = 0, {}
w.db = orig
need(st == 409, f"unique-index race must be 409, got {st} {r}")
print("DEPOSIT_RESUBMIT=PASS (own rejected receipt re-sendable; pending/approved/other-user blocked; race -> 409)")
