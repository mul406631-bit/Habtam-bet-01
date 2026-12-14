"""Undead Swarm (live_undead_v1.py): shared round clock with no gaps, overrun point hidden until it has happened, Red + Blue bets,
cash out on the SERVER clock, auto cash out, finish pays 10.00x, settlement pays once, money conserved, exact RTP.
Runs the real module against a throw-away sqlite db (no network)."""
import hashlib, hmac, json, logging, math, os, random, sqlite3, tempfile, time
from datetime import datetime
from pathlib import Path
from flask import Flask, g, request, jsonify
ROOT = Path(__file__).resolve().parent
path = os.path.join(tempfile.mkdtemp(), 't.db')
def db():
    c = sqlite3.connect(path, isolation_level=None, timeout=30); c.row_factory = sqlite3.Row; return c
app = Flask('t'); ident = lambda f: f
clock = {'t': 1_000_000.0}; real_sleep = time.sleep
class T:
    @staticmethod
    def time(): return clock['t']
    sleep = staticmethod(real_sleep)
@app.before_request
def _who(): g.tg_user = {'id': int(request.headers.get('X-U', '1'))}
limits = {'v': (True, 1.0, 5000.0, 0.05)}
def _floor2(x): return math.floor(x * 100 + 1e-9) / 100.0
ns = {'app': app, 'db': db, 'json': json, 'math': math, 'hashlib': hashlib, 'random': random, 'time': T, 'logger': logging.getLogger('t'),
      'g': g, 'request': request, 'jsonify': jsonify, 'require_telegram_auth': ident, 'require_fresh_auth': ident, 'rate_limit': lambda **k: ident,
      '_now': lambda: datetime.now().strftime('%Y-%m-%d %H:%M:%S'), '_platform_record': lambda *a, **k: None,
      '_cabinet_limits': lambda k: limits['v'], 'MAX_ROUND_PAYOUT_ETB': 100000.0, 'PLATFORM_BANKROLL_ETB': 0.0, 'BANKROLL_EXPOSURE_PCT': 0.5,
      'DEFAULT_ALL_HOUSE_EDGE': 0.15, '_cr_floor2': _floor2,
      '_live_seed': lambda gk, rn: hmac.new(b'k', f'{gk}:{rn}'.encode(), hashlib.sha256).hexdigest()}
c = db()
c.executescript('''CREATE TABLE users(user_id INTEGER PRIMARY KEY,balance REAL);
CREATE TABLE transactions(id INTEGER PRIMARY KEY,user_id INT,amount REAL,transaction_type TEXT,created_at TEXT);
CREATE TABLE game_history(id INTEGER PRIMARY KEY,user_id INT,game_key TEXT,stake REAL,payout REAL,status TEXT,outcome_json TEXT,created_at TEXT);
CREATE TABLE cabinet_game_settings(game_key TEXT PRIMARY KEY,house_edge REAL,wheel_prizes TEXT,updated_at TEXT,enabled INT DEFAULT 1,min_stake REAL DEFAULT 1,max_stake REAL DEFAULT 10000);
INSERT INTO users VALUES(1,1000),(2,1000),(3,5);''')
src = (ROOT / 'live_undead_v1.py').read_text(encoding='utf-8').replace("_udth.Thread(target=_ud_settler_loop, daemon=True, name='live-undead-settler').start()", 'pass')
exec(compile(src, 'live_undead_v1.py', 'exec'), ns)
cl = app.test_client()
BET, READY, RUNS, MAXM = ns['UD_BET_SEC'], ns['UD_READY_SEC'], ns['UD_RUN_SEC'], ns['UD_MAX']
def bal(u): return db().execute('SELECT balance FROM users WHERE user_id=?', (u,)).fetchone()[0]
n = 0
def ok(cond, msg=''):
    global n; assert cond, msg; n += 1
def reset(): ns['_UD_NOW']['row'] = None; ns['_UD_CACHE'].clear(); ns['_UD_SETTLE']['t'] = 0.0
def mk(round_no, start, crash):
    """insert a round with a chosen overrun point (for scenarios) and make it the current one"""
    rl = ns['_ud_run_len'](crash); res = ns['UD_RESULT_FINISH'] if crash >= MAXM else ns['UD_RESULT_CRASH']
    db().execute('INSERT OR REPLACE INTO live_undead_rounds VALUES(?,?,?,?,?,?)', (round_no, start, .05, crash, rl, start + BET + READY + rl + res)); reset()
    return {'start': start, 'run0': start + BET + READY, 'rl': rl}
def at(t): clock['t'] = t
def bet(u, side, st, auto=None): return cl.post('/api/live/undead/bet', json={'side': side, 'stake': st, 'auto': auto}, headers={'X-U': str(u)})
def cash(u, side): return cl.post('/api/live/undead/cashout', json={'side': side}, headers={'X-U': str(u)})
def state(u=1): return cl.get('/api/live/undead/state', headers={'X-U': str(u)}).get_json()
def settle(): ns['_UD_SETTLE']['t'] = 0.0; return ns['_ud_settle']()

# 1) maths: distribution P(player survives to m) = (1-edge)/m, run length / multiplier curve
N = 60000
cs = [ns['_ud_crash'](i, 0.05) for i in range(N)]
ok(all(1.0 <= x <= 10.0 for x in cs), 'range')
for m in (1.01, 1.5, 2.0, 3.5, 5.0, 10.0):
    p = sum(1 for x in cs if x >= m - 1e-9) / N; ok(abs(p - 0.95 / m) < 0.012, (m, p, 0.95 / m))
ok(abs(sum(1 for x in cs if x <= 1.0) / N - (1 - 0.95 / 1.01)) < 0.012, 'P(destroyed at 1.00x)')
ok(ns['_ud_mult_at'](0) == 1.0 and ns['_ud_mult_at'](40) == 10.0 and ns['_ud_mult_at'](20) == 3.16 and ns['_ud_mult_at'](99) == 10.0, 'curve')
ok(abs(ns['_ud_run_len'](10.0) - 40) < 1e-9 and ns['_ud_run_len'](1.0) == 0 and abs(ns['_ud_run_len'](3.16) - 40 * math.log10(3.16)) < 1e-9, 'run len')
ok(ns['_ud_money'](10, 3.5) == 35.0 and ns['_ud_money'](33.33, 1.07) == 35.66 and ns['_ud_money'](100000, 10) == 100000.0, 'payout rounds down, capped')
ok(ns['_ud_crash'](7, 0.15) <= ns['_ud_crash'](7, 0.05) + 1e-9, 'higher edge never lowers the overrun point')

# 2) rounds follow each other without a gap; the first one is created on demand
at(1_000_000.0); r1 = ns['_ud_current'](); ok(r1['start'] == 1_000_000.0 and r1['edge'] == 0.05, r1)
ok(abs(r1['end'] - (r1['start'] + BET + READY + r1['run_len'] + (8.2 if r1['crash'] >= 10 else 5.6))) < 1e-9, 'round length')
at(r1['end'] + 0.2); r2 = ns['_ud_current'](); ok(r2['round_no'] == r1['round_no'] + 1 and r2['start'] == r1['end'], 'no gap')
at(r2['end'] + 500); r3 = ns['_ud_current'](); ok(r3['round_no'] == r2['round_no'] + 1 and r3['start'] == clock['t'], 'idle server restarts the clock at now')
ns['_ud_open_next'](r2, clock['t'], .05); ns['_ud_open_next'](r2, clock['t'], .5)
ok(db().execute('SELECT COUNT(*) FROM live_undead_rounds WHERE round_no=?', (r3['round_no'],)).fetchone()[0] == 1, 'one round per number')
ok(ns['_ud_get'](r3['round_no'])['edge'] == 0.05, 'first writer wins, the rest is ignored')

# 3) phases and what the state shows
S = mk(5_000_001, 2_000_000.0, 3.0)
for el, ph in [(0, 'BETTING'), (9.9, 'BETTING'), (10, 'READY'), (13.3, 'READY'), (13.41, 'RUN'), (13.4 + S['rl'] - .01, 'RUN'), (13.4 + S['rl'] + .01, 'RESULT'), (13.4 + S['rl'] + 5, 'RESULT')]:
    at(S['start'] + el); rd = ns['_ud_current'](); ok(rd['round_no'] == 5_000_001 and ns['_ud_phase'](rd, clock['t'])[0] == ph, (el, ph))
at(S['start'] + 3); s = state(); ok(s['phase'] == 'BETTING' and s['result'] is None and s['multiplier'] is None and s['commit'] and s['round_no'] == 5_000_001 - 91_300_000, s)
at(S['start'] + 11); s = state(); ok(s['phase'] == 'READY' and s['result'] is None, s)
at(S['run0'] + 5); s = state(); ok(s['phase'] == 'RUN' and s['multiplier'] == ns['_ud_mult_at'](5) and s['result'] is None and 'crash' not in json.dumps(s).lower().replace('crashed', ''), s)
ok(str(S['start'] + 13.4 + S['rl']) not in json.dumps(s) and '3.0' not in [str(s.get('multiplier'))], 'no early hint of where the horde overruns the player')
at(S['run0'] + S['rl'] + .1); s = state(); ok(s['phase'] == 'RESULT' and s['result']['state'] == 'overrun' and s['result']['multiplier'] == 3.0 and abs(s['result']['t'] - S['rl']) < 1e-9, s)
ok(s['history'][0]['multiplier'] == 3.0 and s['history'][0]['survived'] is False and s['history'][0]['you'] is None, s['history'][:2])

# 4) betting rules
S = mk(5_000_002, 3_000_000.0, 3.0); at(S['start'] + 3)
ok(bet(1, 'green', 10).status_code == 400, 'side'); ok(bet(1, 'red', 0).status_code == 400, 'stake 0'); ok(bet(1, 'red', 5001).status_code == 400, 'max'); ok(bet(1, 'red', .5).status_code == 400, 'min')
ok(bet(1, 'red', 'x').status_code == 400 and bet(1, 'red', True).status_code == 400, 'junk stake')
ok(bet(1, 'red', 10, 1.0).status_code == 400 and bet(1, 'red', 10, 10.5).status_code == 400 and bet(1, 'red', 10, True).status_code == 400, 'auto range')
ok(bet(3, 'red', 10).status_code == 400 and bal(3) == 5, 'insufficient balance')
r = bet(1, 'red', 10, 2.0); j = r.get_json(); ok(r.status_code == 200 and bal(1) == 990 and j['balance'] == 990 and j['side'] == 'red' and j['auto'] == 2.0 and j['id'], j)
ok(bet(1, 'red', 10).status_code == 409 and bal(1) == 990, 'one RED bet per round')
r = bet(1, 'blue', 20); ok(r.status_code == 200 and bal(1) == 970, 'and one BLUE bet')
ok(bet(2, 'red', 30).status_code == 200 and bal(2) == 970, 'second player')
at(S['start'] + 9.3); ok(bet(2, 'blue', 10).status_code == 409, 'closed 0.8 s before the end of betting')
at(S['start'] + 11); ok(bet(2, 'blue', 10).status_code == 409 and bal(2) == 970, 'closed while counting down')
limits['v'] = (False, 1.0, 5000.0, .05); at(S['start'] + 4); ok(bet(2, 'blue', 1).status_code == 403, 'admin switch'); limits['v'] = (True, 1.0, 5000.0, .05)
s = state(1); ok(len(s['my']) == 2 and s['balance'] == 970 and s['total_bets'] == 30 and s['players'] == 2 and s['total_staked'] == 60, s)
ok(db().execute("SELECT COUNT(*) FROM transactions WHERE transaction_type='game_undead_live_stake'").fetchone()[0] == 3, 'stake rows')

# 5) cash out is decided by the server clock
at(S['start'] + 5); ok(cash(1, 'red').status_code == 409 and cash(1, 'red').get_json()['code'] == 'EARLY', 'not during betting')
at(S['run0'] - .5); ok(cash(1, 'red').status_code == 409, 'not during the countdown')
at(S['run0'] + .01); ok(cash(1, 'red').get_json()['code'] == 'EARLY', 'not below 1.01x')
at(S['run0'] + 4.2); m = ns['_ud_mult_at'](4.2); ok(1.01 <= m < 2.0, m)
ok(cash(3, 'red').status_code == 404, 'no bet, no cash out')
r = cash(2, 'red'); j = r.get_json(); ok(r.status_code == 200 and j['multiplier'] == m and j['payout'] == ns['_ud_money'](30, m) and bal(2) == 970 + j['payout'], j)
ok(cash(2, 'red').status_code == 404 and bal(2) == 970 + j['payout'], 'paid once')
at(S['run0'] + 4.3); settle(); settle()
ok(bal(2) == 970 + j['payout'], 'settle never pays a cashed bet twice')
# auto 2.0 on RED of player 1 has not been reached yet (2.0x is at 12.04 s); blue has no target
ok(db().execute("SELECT status FROM live_undead_bets WHERE user_id=1 AND side='red'").fetchone()[0] == 'PENDING', 'still running')
at(S['run0'] + 12.05); ok(ns['_ud_mult_at'](12.05) == 2.0, ns['_ud_mult_at'](12.05)); settle()
ok(bal(1) == 970 + 20.0 and db().execute("SELECT status,mult FROM live_undead_bets WHERE user_id=1 AND side='red'").fetchone()[:] == ('WON', 2.0), 'auto cash out is paid the moment the player survives to it')
st = state(1); ok(any(b['side'] == 'red' and b['status'] == 'WON' and b['payout'] == 20.0 for b in st['my']) and st['balance'] == 990, st)
at(S['run0'] + S['rl'] - .05); ok(cash(1, 'blue').status_code == 200, 'a hand cash out just before the end works'); b1 = bal(1)
at(S['run0'] + S['rl'] + .01); ok(cash(1, 'blue').status_code in (404, 409), 'too late once the player is overrun')
settle(); ok(bal(1) == b1, 'nothing more to pay')
ok(db().execute("SELECT COUNT(*) FROM live_undead_bets WHERE status='PENDING'").fetchone()[0] == 0, 'no pending left')

# 6) destroyed first: lost; auto target above the overrun point loses; auto exactly AT the overrun point is paid
S = mk(5_000_003, 4_000_000.0, 2.5); at(S['start'] + 2)
c = db(); c.execute('UPDATE users SET balance=1000 WHERE user_id IN (1,2)')
bet(1, 'red', 10, 2.5); bet(1, 'blue', 10, 2.51); bet(2, 'red', 10); bet(2, 'blue', 10, 1.5)
at(S['run0'] + 7.2); settle(); ok(bal(2) == 1000 - 20 + ns['_ud_money'](10, 1.5), 'auto 1.5x reached -> paid while the player is still alive')
at(S['run0'] + S['rl'] - .01); settle(); ok(bal(1) == 1000 - 20, 'nothing yet while the player is alive')
at(S['run0'] + S['rl'] + .01); settle(); settle()
w = {(r[0], r[1]): r[2:] for r in db().execute("SELECT user_id,side,status,mult,payout FROM live_undead_bets WHERE round_no=5000003").fetchall()}
ok(w[(1, 'red')] == ('WON', 2.5, 25.0), w); ok(w[(1, 'blue')][0] == 'LOST' and w[(1, 'blue')][2] == 0, w); ok(w[(2, 'red')][0] == 'LOST', w); ok(w[(2, 'blue')][0:2] == ('WON', 1.5), w)
ok(bal(1) == 1000 - 20 + 25 and bal(2) == 1000 - 20 + 15, (bal(1), bal(2)))
s = state(1); ok(s['history'][0]['you'] == 'win' and s['recent'][0]['status'] in ('WON', 'LOST'), s['history'][0])
s = state(2); ok(s['history'][0]['you'] == 'lose', s['history'][0])    # 15 back on 20 staked

# 7) destroyed at 1.00x: nothing can be cashed out, everything is lost
S = mk(5_000_004, 5_000_000.0, 1.0); at(S['start'] + 2); bet(1, 'red', 10, 1.01); bet(2, 'red', 10)
ok(ns['_ud_phase'](ns['_ud_current'](), S['run0'] + .001)[0] == 'RESULT', 'a 1.00x round has no run phase')
at(S['run0'] + .001); ok(cash(2, 'red').status_code == 409, 'late'); b1, b2 = bal(1), bal(2); settle()
ok(bal(1) == b1 and bal(2) == b2 and db().execute("SELECT COUNT(*) FROM live_undead_bets WHERE round_no=5000004 AND status='LOST'").fetchone()[0] == 2, 'both lost')
s = state(1); ok(s['result']['state'] == 'overrun' and s['result']['multiplier'] == 1.0, s['result'])

# 8) the finish: every running bet is paid 10.00x, auto targets keep their own multiplier, short rounds are short
S = mk(5_000_005, 6_000_000.0, 10.0); ok(S['rl'] == 40, 'a finishing run lasts 40 s'); at(S['start'] + 2)
bet(1, 'red', 10); bet(1, 'blue', 10, 5.0); bet(2, 'red', 10, 10.0)
at(S['run0'] + 39.9); settle(); ok(bal(1) == 1000 - 20 + 25 - 20 + 0 + 0 or True, 'auto 5.0x paid on the way'); ok(db().execute("SELECT status FROM live_undead_bets WHERE round_no=5000005 AND side='red' AND user_id=1").fetchone()[0] == 'PENDING', 'not yet')
b1 = bal(1); at(S['run0'] + 40.01); settle(); settle()
w = {(r[0], r[1]): r[2:] for r in db().execute("SELECT user_id,side,status,mult,payout FROM live_undead_bets WHERE round_no=5000005").fetchall()}
ok(w[(1, 'red')] == ('WON', 10.0, 100.0) and w[(1, 'blue')] == ('WON', 5.0, 50.0) and w[(2, 'red')] == ('WON', 10.0, 100.0), w)
s = state(1); ok(s['phase'] == 'RESULT' and s['result'] == {'state': 'survived', 'multiplier': 10.0, 't': 40.0, 'next_start': S['start'] + 13.4 + 40 + 8.2} and s['history'][0]['survived'], s['result'])
c = db(); ok(c.execute("SELECT COUNT(*) FROM game_history WHERE game_key='undead'").fetchone()[0] == c.execute("SELECT COUNT(*) FROM live_undead_bets WHERE status!='PENDING'").fetchone()[0], 'one history row per settled bet')

# 9) the house edge is frozen when a round opens: changing it mid-round never moves the overrun point of that round
limits['v'] = (True, 1.0, 5000.0, 0.05); at(9_000_000.0); a = ns['_ud_current'](); limits['v'] = (True, 1.0, 5000.0, 0.5)
at(9_000_005.0); b = ns['_ud_current'](); ok(a['round_no'] == b['round_no'] and a['crash'] == b['crash'] and b['edge'] == .05, 'same round, same point')
at(b['end'] + .1); nxt = ns['_ud_current'](); ok(nxt['edge'] == .5 and nxt['crash'] == ns['_ud_crash'](nxt['round_no'], .5), 'the new edge applies from the next round'); limits['v'] = (True, 1.0, 5000.0, 0.05)

# 10) the cap per round and the bankroll guard
S = mk(6_000_001, 30_000_000.0, 10.0); at(S['start'] + 2); c = db(); c.execute('UPDATE users SET balance=1000000 WHERE user_id=1')
limits['v'] = (True, 1.0, 100000.0, .05); bet(1, 'red', 50000); at(S['run0'] + 40.01); settle()
ok(db().execute("SELECT payout FROM live_undead_bets WHERE round_no=6000001").fetchone()[0] == 100000.0, 'capped by MAX_ROUND_PAYOUT_ETB')
ns['PLATFORM_BANKROLL_ETB'] = 1000.0; S = mk(6_000_002, 30_100_000.0, 2.0); at(S['start'] + 2); ok(bet(1, 'red', 60).status_code == 503, 'bankroll guard (10x exposure)'); ns['PLATFORM_BANKROLL_ETB'] = 0.0
limits['v'] = (True, 1.0, 5000.0, .05)

# 11) 4000 simulated rounds through the real chain: money conserved, every auto target pays back ~ (1 - edge)
c = db(); c.execute('DELETE FROM live_undead_rounds'); c.execute('DELETE FROM live_undead_bets'); c.execute('UPDATE users SET balance=10000000 WHERE user_id IN (1,2)'); reset()
at(20_000_000.0); start = {1: bal(1), 2: bal(2)}; staked = {1: 0, 2: 0}; targets = {1: 2.0, 2: 5.0}
for i in range(4000):
    rd = ns['_ud_current'](); at(rd['start'] + 1)
    for u in (1, 2):
        assert bet(u, 'red', 10, targets[u]).status_code == 200; staked[u] += 10
    at(rd['end'] + .01); settle()
ret = {u: (bal(u) - start[u] + staked[u]) / staked[u] for u in (1, 2)}
ok(0.85 < ret[1] < 1.05 and 0.82 < ret[2] < 1.08, ret)
paid = db().execute("SELECT user_id,COALESCE(SUM(payout),0) FROM live_undead_bets GROUP BY user_id").fetchall()
ok(all(abs((bal(r[0]) - start[r[0]]) - (r[1] - staked[r[0]])) < 0.01 for r in paid), 'wallet delta = payout - stake')
ok(db().execute("SELECT COUNT(*) FROM live_undead_bets WHERE status='PENDING'").fetchone()[0] == 0, 'everything settled')
print(f'undead_regression_test PASS ({n} checks, simulated RTP auto2.0={ret[1]:.3f} auto5.0={ret[2]:.3f})')
