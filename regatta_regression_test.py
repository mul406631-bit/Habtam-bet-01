"""River Regatta (live_regatta_v1.py): one shared race clock, hidden order while betting, one bet per race, odds frozen per bet,
settlement pays once and only after the race, round-payout cap, bankroll guard, money conserved. Runs the real module against a
throw-away sqlite db (no network)."""
import hashlib, hmac, json, logging, math, os, random, sqlite3, tempfile, time
from datetime import datetime
from pathlib import Path
from flask import Flask, g, request, jsonify
ROOT = Path(__file__).resolve().parent
path = os.path.join(tempfile.mkdtemp(), 't.db')
def db():
    c = sqlite3.connect(path, isolation_level=None, timeout=30); c.row_factory = sqlite3.Row; return c
app = Flask('t'); ident = lambda f: f
clock = {'t': None}; real_time = time.time; real_sleep = time.sleep
class T:
    @staticmethod
    def time(): return clock['t'] if clock['t'] is not None else real_time()
    sleep = staticmethod(real_sleep)
@app.before_request
def _who(): g.tg_user = {'id': int(request.headers.get('X-U', '1'))}
limits = {'v': (True, 5.0, 1000.0, 0.15)}
ns = {'app': app, 'db': db, 'json': json, 'math': math, 'hashlib': hashlib, 'random': random, 'time': T, 'logger': logging.getLogger('t'),
      'g': g, 'request': request, 'jsonify': jsonify, 'require_telegram_auth': ident, 'require_fresh_auth': ident, 'rate_limit': lambda **k: ident,
      '_now': lambda: datetime.now().strftime('%Y-%m-%d %H:%M:%S'), '_platform_record': lambda *a, **k: None,
      '_cabinet_limits': lambda k: limits['v'], 'MAX_ROUND_PAYOUT_ETB': 100000.0, 'PLATFORM_BANKROLL_ETB': 0.0, 'BANKROLL_EXPOSURE_PCT': 0.5,
      'DEFAULT_ALL_HOUSE_EDGE': 0.15, '_live_seed': lambda gk, rn: hmac.new(b'k', f'{gk}:{rn}'.encode(), hashlib.sha256).hexdigest()}
c = db()
c.executescript('''CREATE TABLE users(user_id INTEGER PRIMARY KEY,balance REAL);
CREATE TABLE transactions(id INTEGER PRIMARY KEY,user_id INT,amount REAL,transaction_type TEXT,created_at TEXT);
CREATE TABLE game_history(id INTEGER PRIMARY KEY,user_id INT,game_key TEXT,stake REAL,payout REAL,status TEXT,outcome_json TEXT,created_at TEXT);
CREATE TABLE cabinet_game_settings(game_key TEXT PRIMARY KEY,house_edge REAL,wheel_prizes TEXT,updated_at TEXT,enabled INT DEFAULT 1,min_stake REAL DEFAULT 1,max_stake REAL DEFAULT 10000);
INSERT INTO users VALUES(1,1000),(2,1000),(3,5),(4,1000);''')
src = (ROOT / 'live_regatta_v1.py').read_text(encoding='utf-8').replace("_mrth.Thread(target=_mr_settler_loop, daemon=True, name='live-regatta-settler').start()", 'pass')
exec(compile(src, 'live_regatta_v1.py', 'exec'), ns)
cl = app.test_client()
R, BET, RS, RE, BASE = ns['MR_ROUND_SEC'], ns['MR_BET_SEC'], ns['MR_RACE_START'], ns['MR_RACE_END'], ns['MR_NO_BASE']
RND = BASE + 1000
def at(rn, el): clock['t'] = rn * R + el
def bal(u): return db().execute('SELECT balance FROM users WHERE user_id=?', (u,)).fetchone()[0]
def settle(): return ns['_mr_settle'](force=True)
n = 0
def ok(cond, msg):
    global n; assert cond, msg; n += 1

# 0) the one-time design limits were written by the module itself, the platform default edge is the row's edge
row = db().execute("SELECT min_stake,max_stake,house_edge FROM cabinet_game_settings WHERE game_key='regatta'").fetchone()
ok(row['min_stake'] == 5 and row['max_stake'] == 1000 and abs(row['house_edge'] - 0.15) < 1e-9, tuple(row))

# 1) clock phases
for el, ph in [(0, 'BETTING'), (14.9, 'BETTING'), (15, 'READY'), (18.9, 'READY'), (19, 'RACE'), (68.9, 'RACE'), (69, 'RESULT'), (77.9, 'RESULT')]:
    ok(ns['_mr_clock'](RND * R + el)[2] == ph, (el, ph))
ok(RE < R and RS == BET + ns['MR_READY_SEC'] and (R, BET, RS, RE) == (78, 15, 19, 69), 'timeline fits in one round')

# 2) order = valid permutation, winner uniform; odds / RTP exact; money rounds DOWN
cnt = {1: 0, 2: 0, 3: 0, 4: 0}
for r in range(4000):
    o = ns['_mr_order'](r); ok(sorted(o) == [1, 2, 3, 4], o); cnt[o[0]] += 1
ok(all(abs(v / 4000 - .25) < .03 for v in cnt.values()), cnt)
ok(ns['_mr_odds'](0.05) == 3.8 and ns['_mr_odds'](0.15) == 3.4 and ns['_mr_odds'](0.0) == 4.0, 'odds')
for e in (0.02, 0.05, 0.1, 0.15, 0.2, 0.33):
    rtp = 0.25 * ns['_mr_odds'](e); ok(rtp <= 1 - e + 1e-9 and rtp > 1 - e - 0.0025, (e, rtp))
ok(ns['_mr_money'](10, 3.4) == 34.0 and ns['_mr_money'](0.07, 3.4) == 0.23, 'money rounds down to the cent')
ok(ns['_mr_order'](RND) == ns['_mr_order'](RND), 'deterministic'); ok(ns['_mr_order'](RND) != ns['_mr_order'](RND + 1) or ns['_mr_order'](RND + 1) != ns['_mr_order'](RND + 2), 'varies')

# 3) state hides the order while betting, shows it once closed
at(RND, 5); s = cl.get('/api/live/regatta/state').get_json()
ok(s['phase'] == 'BETTING' and s['order'] is None and s['commit'] and s['odds'] == 3.4 and s['round_no'] == RND - BASE, s)
ok(s['bet_sec'] == BET and s['ready_sec'] == 4 and s['race_sec'] == ns['MR_RACE_SEC'] and s['round_sec'] == R and s['balance'] == 1000, s)
at(RND, 16); s = cl.get('/api/live/regatta/state').get_json()
ok(s['order'] == ns['_mr_order'](RND) and s['phase'] == 'READY', s)
ok(s['history'] and s['history'][0]['round_no'] == RND - 1 - BASE and s['history'][0]['order'] == ns['_mr_order'](RND - 1), 'history = finished races only')

# 4) betting rules
at(RND, 5)
def bet(u, boat, st, rno=None):
    body = {'boat': boat, 'stake': st}
    if rno is not None: body['round_no'] = rno
    return cl.post('/api/live/regatta/bet', json=body, headers={'X-U': str(u)})
ok(bet(1, 9, 10).status_code == 400, 'bad boat'); ok(bet(1, True, 10).status_code == 400, 'bool boat'); ok(bet(1, 2, 0).status_code == 400, 'zero')
ok(bet(1, 2, 4.99).status_code == 400, 'min'); ok(bet(1, 2, 5000).status_code == 400, 'max'); ok(bet(1, 2, True).status_code == 400, 'bool stake')
ok(bet(1, 2, 'abc').status_code == 400, 'text stake'); ok(bet(1, 2, float('nan')).status_code == 400, 'nan'); ok(bet(1, 2, float('inf')).status_code == 400, 'inf')
ok(bet(3, 2, 10).status_code == 400 and bal(3) == 5, 'insufficient')
ok(bet(1, 2, 10, rno=RND - BASE + 1).status_code == 409 and bal(1) == 1000, 'wrong race number is refused, nothing taken')
r = bet(1, 2, 10, rno=RND - BASE); j = r.get_json()
ok(r.status_code == 200 and bal(1) == 990 and j['odds'] == 3.4 and j['balance'] == 990 and j['round_no'] == RND - BASE, j)
ok(bet(1, 3, 10).status_code == 409 and bal(1) == 990, 'one bet per race')
limits['v'] = (True, 5.0, 1000.0, 0.05)                    # the admin lowers the edge: new bets get x3.80, the old bet keeps x3.40
j = bet(2, 3, 20).get_json(); ok(bal(2) == 980 and j['odds'] == 3.8, j)
at(RND, 14.5); ok(bet(4, 1, 5).status_code == 409 and bal(4) == 1000, 'closed 1 s before the end of betting')
limits['v'] = (False, 5.0, 1000.0, 0.05); at(RND, 6); ok(bet(4, 1, 5).status_code == 403, 'admin switch'); limits['v'] = (True, 5.0, 1000.0, 0.05)
ok(db().execute('SELECT COUNT(*) FROM live_regatta_bets').fetchone()[0] == 2, 'only the two valid bets exist')
ok(db().execute("SELECT COUNT(*) FROM transactions WHERE transaction_type='game_regatta_live_stake'").fetchone()[0] == 2, 'stake rows')

# 5) nothing settles before the race ends; then pays once with the odds frozen in the bet
at(RND, 68); settle(); ok(bal(1) == 990 and bal(2) == 980, 'not before the finish')
at(RND, 70); settle(); settle(); settle()
w = ns['_mr_order'](RND)[0]; exp1 = 990 + (34 if w == 2 else 0); exp2 = 980 + (76 if w == 3 else 0)
ok(bal(1) == exp1 and bal(2) == exp2, (w, bal(1), bal(2)))
ok(db().execute("SELECT COUNT(*) FROM game_history WHERE game_key='regatta'").fetchone()[0] == 2, 'history rows')
ok(db().execute("SELECT COUNT(*) FROM live_regatta_bets WHERE status='PENDING'").fetchone()[0] == 0, 'no pending left')
s = cl.get('/api/live/regatta/state', headers={'X-U': '1'}).get_json()
ok(s['phase'] == 'RESULT' and s['my_bet']['status'] in ('WON', 'LOST') and s['my_bet']['odds'] == 3.4 and s['history'][0]['order'] == ns['_mr_order'](RND), s)
ok(s['balance'] == exp1 and s['odds'] == 3.8, s)
if w in (2, 3): ok(s['top'] and s['top'][0]['name'].startswith('***'), s['top'])
mb = cl.get('/api/live/regatta/my-bets', headers={'X-U': '1'}).get_json(); ok(len(mb['items']) == 1 and mb['items'][0]['boat'] == 2, mb)
at(RND + 1, 3); s = cl.get('/api/live/regatta/state', headers={'X-U': '1'}).get_json()
ok(s['my_bet'] is None and s['my_prev']['round_no'] == RND - BASE, 'previous race bet is still visible in the next race')

# 6) payout cap and bankroll guard
limits['v'] = (True, 5.0, 1000.0, 0.15)
rn = RND + 5; at(rn, 2); ns['MAX_ROUND_PAYOUT_ETB'] = 20.0
ok(bet(1, ns['_mr_order'](rn)[0], 10).status_code == 200, 'winning boat'); at(rn, 72); before = bal(1); settle()
ok(abs(bal(1) - before - 20.0) < 1e-9, 'payout capped'); ns['MAX_ROUND_PAYOUT_ETB'] = 100000.0
rn = RND + 6; at(rn, 2); ns['PLATFORM_BANKROLL_ETB'] = 100.0
r = bet(1, 1, 50); ok(r.status_code == 503, r.get_json())
ok(bet(1, 1, 10).status_code == 200, 'small bet still fits'); ns['PLATFORM_BANKROLL_ETB'] = 0.0; at(rn, 72); settle()

# 7) 3000 simulated races: money conserved, player RTP ~ 85% at the 15% edge
c = db(); c.execute('UPDATE users SET balance=1000000 WHERE user_id=1'); c.execute('DELETE FROM live_regatta_bets'); stake = 0; start = bal(1)
for i in range(3000):
    rn = RND + 100 + i; at(rn, 3); ok(bet(1, 1 + i % 4, 10).status_code == 200, 'bet'); stake += 10
    at(rn, 72); settle()
ret = (bal(1) - start + stake) / stake
ok(0.75 < ret < 0.95, ret)
paid = db().execute("SELECT COALESCE(SUM(payout),0) FROM live_regatta_bets").fetchone()[0]
ok(abs((bal(1) - start) - (paid - stake)) < 0.01, 'wallet delta = payout - stake')
ok(db().execute("SELECT COUNT(*) FROM live_regatta_bets WHERE status='PENDING'").fetchone()[0] == 0, 'nothing left pending')
print(f'regatta_regression_test PASS ({n} checks, simulated RTP {ret:.3f})')
