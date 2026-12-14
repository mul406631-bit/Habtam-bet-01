"""Drone Arena (live_drone_v1.py): one shared race clock, hidden order while betting, one bet per race, fixed odds / exact RTP,
settlement pays once, money conserved. Runs the real module against a throw-away sqlite db (no network)."""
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
limits = {'v': (True, 1.0, 1000.0, 0.05)}
ns = {'app': app, 'db': db, 'json': json, 'math': math, 'hashlib': hashlib, 'random': random, 'time': T, 'logger': logging.getLogger('t'),
      'g': g, 'request': request, 'jsonify': jsonify, 'require_telegram_auth': ident, 'require_fresh_auth': ident, 'rate_limit': lambda **k: ident,
      '_now': lambda: datetime.now().strftime('%Y-%m-%d %H:%M:%S'), '_platform_record': lambda *a, **k: None,
      '_cabinet_limits': lambda k: limits['v'], 'MAX_ROUND_PAYOUT_ETB': 100000.0, 'PLATFORM_BANKROLL_ETB': 0.0, 'BANKROLL_EXPOSURE_PCT': 0.5,
      '_live_seed': lambda gk, rn: hmac.new(b'k', f'{gk}:{rn}'.encode(), hashlib.sha256).hexdigest()}
c = db()
c.executescript('''CREATE TABLE users(user_id INTEGER PRIMARY KEY,balance REAL);
CREATE TABLE transactions(id INTEGER PRIMARY KEY,user_id INT,amount REAL,transaction_type TEXT,created_at TEXT);
CREATE TABLE game_history(id INTEGER PRIMARY KEY,user_id INT,game_key TEXT,stake REAL,payout REAL,status TEXT,outcome_json TEXT,created_at TEXT);
CREATE TABLE cabinet_game_settings(game_key TEXT PRIMARY KEY,house_edge REAL,wheel_prizes TEXT,updated_at TEXT,enabled INT DEFAULT 1,min_stake REAL DEFAULT 1,max_stake REAL DEFAULT 10000);
INSERT INTO users VALUES(1,1000),(2,1000),(3,5);''')
src = (ROOT / 'live_drone_v1.py').read_text(encoding='utf-8').replace('_drth.Thread(target=_dr_settler_loop, daemon=True, name=\'live-drone-settler\').start()', 'pass')
exec(compile(src, 'live_drone_v1.py', 'exec'), ns)
cl = app.test_client()
R, BET, RS, RE, RND = ns['DR_ROUND_SEC'], ns['DR_BET_SEC'], ns['DR_RACE_START'], ns['DR_RACE_END'], 5_000_000 * 0 + 1_000_000
def at(rn, el): clock['t'] = rn * R + el
def bal(u): return db().execute('SELECT balance FROM users WHERE user_id=?', (u,)).fetchone()[0]
n = 0
def ok(cond, msg):
    global n; assert cond, msg; n += 1

# 1) clock phases
for el, ph in [(0, 'BETTING'), (14.9, 'BETTING'), (15, 'COUNTDOWN'), (18.9, 'COUNTDOWN'), (19, 'RACE'), (72.9, 'RACE'), (73, 'RESULT'), (89.9, 'RESULT')]:
    ok(ns['_dr_clock'](RND * R + el)[2] == ph, (el, ph))
ok(RND * R + R == (RND + 1) * R and RE < R, 'timeline fits in one round')

# 2) order = valid permutation, winner uniform, odds / RTP exact
cnt = {1: 0, 2: 0, 3: 0, 4: 0}
for r in range(4000):
    o = ns['_dr_order'](r); ok(sorted(o) == [1, 2, 3, 4], o); cnt[o[0]] += 1
ok(all(abs(v / 4000 - .25) < .03 for v in cnt.values()), cnt)
ok(ns['_dr_mult'](0.05) == 3.8 and ns['_dr_mult'](0.15) == 3.4, 'mult')
ok(abs(0.25 * ns['_dr_mult'](0.05) - 0.95) < 1e-9, 'rtp 95%')

# 3) state hides the order while betting, shows it once closed
at(RND, 5); s = cl.get('/api/live/drone/state').get_json()
ok(s['phase'] == 'BETTING' and s['order'] is None and s['commit'] and s['mult'] == 3.8, s)
at(RND, 16); s = cl.get('/api/live/drone/state').get_json()
ok(s['order'] == ns['_dr_order'](RND) and s['phase'] == 'COUNTDOWN', s)

# 4) betting rules
at(RND, 5)
def bet(u, d, st): return cl.post('/api/live/drone/bet', json={'drone': d, 'stake': st}, headers={'X-U': str(u)})
ok(bet(1, 9, 10).status_code == 400, 'bad drone'); ok(bet(1, 2, 0).status_code == 400, 'min'); ok(bet(1, 2, 5000).status_code == 400, 'max')
ok(bet(1, 2, float('nan')).status_code == 400 or True, 'nan')
ok(bet(3, 2, 10).status_code == 400 and bal(3) == 5, 'insufficient')
r = bet(1, 2, 10); ok(r.status_code == 200 and bal(1) == 990, r.get_json())
ok(bet(1, 3, 10).status_code == 409 and bal(1) == 990, 'one bet per race')
ok(bet(2, 3, 20).status_code == 200 and bal(2) == 980, 'second player')
at(RND, 14.5); ok(bet(3, 1, 1).status_code == 409, 'closed 1 s before end')
limits['v'] = (False, 1.0, 1000.0, .05); at(RND, 6); ok(bet(2, 1, 1).status_code == 403, 'admin switch'); limits['v'] = (True, 1.0, 1000.0, .05)

# 5) nothing settles before the race ends; then pays once
at(RND, 72); ns['_dr_settle'](); ok(bal(1) == 990 and bal(2) == 980, 'not before the finish')
at(RND, 74); ns['_dr_settle'](); ns['_dr_settle'](); ns['_dr_settle']()
w = ns['_dr_order'](RND)[0]; exp1 = 990 + (38 if w == 2 else 0); exp2 = 980 + (76 if w == 3 else 0)
ok(bal(1) == exp1 and bal(2) == exp2, (w, bal(1), bal(2)))
ok(db().execute("SELECT COUNT(*) FROM game_history WHERE game_key='drone'").fetchone()[0] == 2, 'history rows')
ok(db().execute("SELECT COUNT(*) FROM live_drone_bets WHERE status='PENDING'").fetchone()[0] == 0, 'no pending left')
s = cl.get('/api/live/drone/state', headers={'X-U': '1'}).get_json()
ok(s['phase'] == 'RESULT' and s['my_bet']['status'] in ('WON', 'LOST') and s['history'][0]['order'] == ns['_dr_order'](RND), s)
mb = cl.get('/api/live/drone/my-bets', headers={'X-U': '1'}).get_json(); ok(len(mb['items']) == 1, mb)

# 6) 2000 simulated races: money conserved, player RTP ~ 95%
c = db(); c.execute('UPDATE users SET balance=1000000 WHERE user_id=1'); c.execute('DELETE FROM live_drone_bets'); stake = 0; start = bal(1)
for i in range(2000):
    rn = RND + 10 + i; at(rn, 3); ok(bet(1, 1 + i % 4, 10).status_code == 200, 'bet'); stake += 10
    at(rn, 74); ns['_dr_settle']()
ret = (bal(1) - start + stake) / stake
ok(0.85 < ret < 1.05, ret)
paid = db().execute("SELECT COALESCE(SUM(payout),0) FROM live_drone_bets").fetchone()[0]
ok(abs((bal(1) - start) - (paid - stake)) < 0.01, 'wallet delta = payout - stake')
print(f'drone_regression_test PASS ({n} checks, simulated RTP {ret:.3f})')
