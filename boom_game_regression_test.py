"""Boom (new design, real betting): the frame is wired to the live crash engine under its own game key "boomcrash", nothing in it can invent money,
the old 3x3 pool screen is replaced by the new frame, and the engine treats the new key like every other live crash game (own limits, RTP, cancel once)."""
import ast, hashlib, hmac, json, logging, math, os, re, sqlite3, subprocess, tempfile
from datetime import datetime
from pathlib import Path
ROOT = Path(__file__).resolve().parent
G = ROOT / 'boom_game'
rd = lambda p: p.read_text(encoding='utf-8')

# ---- 1) files, wiring, whitelist ----
html = rd(G / 'index.html'); mini = rd(ROOT / 'kdm_mini_app.py'); idx = rd(ROOT / 'index.html')
for ref in re.findall(r'(?:href|src)="([^":?]+\.[a-z0-9]+)(?:\?[^"]*)?"', html):
    assert (G / ref).is_file(), f'boom_game/index.html references missing {ref}'
    assert f'"/boom_game/{ref}"' in mini, f'/boom_game/{ref} missing from MINI_PUBLIC_ASSETS (404 in production)'
assert html.index('adapter.js') < html.index('config.js') < html.index('game.js'), 'adapter must load first'
css = rd(G / 'style.css')
for ref in re.findall(r'url\("\.\./([^")]+)"\)', css): assert f'"/{ref}"' in mini and (ROOT / ref).is_file(), ref
assert '"/kdm_boom_game.js"' in mini and 'kdm_boom_game.js' in idx and 'boom_game/index.html' in rd(ROOT / 'kdm_boom_game.js')
bridge = rd(ROOT / 'kdm_boom_game.js'); assert 'page === "boom"' in bridge and '__bmHost' in bridge and 'stopBoomPolling' in bridge
assert idx.index('app.js') < idx.index('kdm_boom_game.js'), 'bridge wraps goToPage, load it after app.js'

# ---- 2) no demo money / external dependencies in the frame ----
frame = ''.join(rd(G / f) for f in ('index.html', 'game.js', 'config.js', 'adapter.js', 'style.css'))
for bad in ('ToloBirrConfig', 'onDeposit', 'NAMES=', 'mkBots', 'balance:2450', 'balance: 2450', '(demo)', 'telegram-web-app.js', 'googleapis', 'crashPoint', 'localStorage'):
    assert bad not in frame, f'demo leftover in the boom frame: {bad}'
for need in ('/live/" + GK + "/crash-state', '/crash-bet', '/crash-cancel', '/cashout', 'GK = "boomcrash"'): assert need in rd(G / 'adapter.js'), need
game = rd(G / 'game.js')
for line in game.split('\n'):                                   # randomness only for drawing: never on a line that touches money / outcome
    if 'Math.random' in line: assert not re.search(r'\bS\.(bal|stake|crash|m|cashX)\b\s*=[^=]', line), line
assert 'S.bal +=' not in game and 'S.bal -=' not in game and 'S.bal+=' not in game, 'the balance is only ever set from the server'
assert 'A.placeBet' in game and 'A.cashOut' in game and 'A.cancelBet' in game

# ---- 3) server registration ----
eng = rd(ROOT / 'live_engine_v1.py'); web = rd(ROOT / 'webapp_api.py')
tree = ast.parse(eng)
keys = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'LIVE_CRASH_KEYS')
assert 'boomcrash' in keys and 'crash' in keys, keys
assert '"boomcrash": "aviator"' in web and '"boomcrash": "💣 Boom"' in web
assert 'value="boomcrash"' in idx and "boomcrash: \"boom\"" in rd(ROOT / 'app.js')

# ---- 4) engine: same maths and cancel-once for the new key ----
want = {'_live_clock', '_cr_point', '_cr_floor2', '_cr_phase', 'live_crash_cancel'}
consts = {'LIVE_ROUND_SEC', 'LIVE_BET_SEC', 'LIVE_NO_BASE', 'CR_BET_SEC', 'CR_MAX', 'CR_K', 'LIVE_CRASH_KEYS'}
nodes = []
for n in tree.body:
    if isinstance(n, ast.FunctionDef) and n.name in want: n.decorator_list = []; nodes.append(n)
    elif isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') in consts: nodes.append(n)
path = os.path.join(tempfile.mkdtemp(), 't.db')
def db():
    c = sqlite3.connect(path, isolation_level=None, timeout=30); c.row_factory = sqlite3.Row; return c
clock = {'t': 0.0}
class T:
    @staticmethod
    def time(): return clock['t']
class Req:
    body = {}
    @staticmethod
    def get_json(silent=True): return Req.body
class Gx: tg_user = {'id': 1}
ns = {'db': db, 'json': json, 'math': math, 'time': T, 'logger': logging.getLogger('t'), '_now': lambda: datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
      '_cabinet_limits': lambda k: (True, 1.0, 10000.0, 0.05), 'request': Req, 'g': Gx(), 'jsonify': lambda d: d,
      '_live_seed': lambda gk, rn: hmac.new(b'k', f'{gk}:{rn}'.encode(), hashlib.sha256).hexdigest()}
exec(compile(ast.Module(body=nodes, type_ignores=[]), '<boom>', 'exec'), ns)
for auto in (1.5, 2.0, 5.0, 10.0):                              # RTP of "always auto cash-out at x" is the configured 95% for the new key too
    N = 40000; ret = sum(auto for rn in range(N) if auto <= ns['_cr_floor2'](ns['_cr_point']('boomcrash', rn, 0.05)))
    assert abs(ret / N - 0.95) < 0.04, (auto, ret / N)
assert ns['_cr_point']('boomcrash', 123, 0.05) != ns['_cr_point']('crash', 123, 0.05), 'own rounds, not a copy of the Crash game'
c = db()
c.executescript('''CREATE TABLE users(user_id INTEGER PRIMARY KEY,balance REAL);
CREATE TABLE transactions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INT,amount REAL,transaction_type TEXT,created_at TEXT);
CREATE TABLE live_crash_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, game_key TEXT NOT NULL, round_no INTEGER NOT NULL, user_id INTEGER NOT NULL, slot TEXT NOT NULL, stake REAL NOT NULL, auto REAL,
  status TEXT NOT NULL DEFAULT 'PENDING', mult REAL, payout REAL, created_at TEXT NOT NULL, settled_at TEXT);
INSERT INTO users VALUES(1,90);''')
RN = 29_990_000
c.execute("INSERT INTO live_crash_bets(game_key,round_no,user_id,slot,stake,created_at) VALUES('boomcrash',?,1,'A',10,'2026-11-28 10:00:00')", (RN,))
c.execute("INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(1,-10,'game_boomcrash_live_stake','2026-11-28 10:00:00')")
def call(slot, at):
    clock['t'] = RN * 60 + at; Req.body = {'slot': slot}
    r = ns['live_crash_cancel']('boomcrash'); return r if isinstance(r, tuple) else (r, 200)
assert call('A', 5)[0]['ok'] and abs(c.execute('SELECT balance FROM users').fetchone()[0] - 100.0) < 1e-9, 'refund once'
assert call('A', 6)[1] == 404, 'second cancel must not pay again'
types = sorted(r[0] for r in c.execute('SELECT transaction_type FROM transactions'))
assert types == ['game_boomcrash_live_void', 'game_boomcrash_live_voidback'], types

# ---- 5) front-end logic tests (stubbed DOM + simulated server) ----
for t in ('boom_game_ui_test.js', 'boom_game_adapter_test.js'):
    r = subprocess.run(['node', str(ROOT / t)], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0 and 'PASS' in r.stdout, (t, r.stdout, r.stderr)
print('BOOM_GAME_REGRESSION=PASS')
