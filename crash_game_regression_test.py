"""Crash (new design, real betting): the frame is wired to the live engine, nothing in it can invent money, and the new
crash-cancel endpoint refunds a still-open bet exactly once without inflating turnover or the house report."""
import ast, hashlib, hmac, json, logging, math, os, re, sqlite3, tempfile, time
from datetime import datetime
from pathlib import Path
ROOT = Path(__file__).resolve().parent
G = ROOT / 'crash_game'

# ---- 1) files, wiring, whitelist ------------------------------------------------------------------------------------------
html = (G / 'index.html').read_text(encoding='utf-8')
mini = (ROOT / 'kdm_mini_app.py').read_text(encoding='utf-8')
for ref in re.findall(r'(?:href|src)="([^":?]+\.[a-z0-9]+)(?:\?[^"]*)?"', html):
    assert (G / ref).is_file(), f'crash_game/index.html references missing {ref}'
    assert f'"/crash_game/{ref}"' in mini, f'/crash_game/{ref} missing from MINI_PUBLIC_ASSETS (404 in production)'
for ref in re.findall(r'url\("\.\./([^")]+)"\)', (G / 'css/style.css').read_text(encoding='utf-8')):
    assert (G / ref).is_file() and f'"/crash_game/{ref}"' in mini, ref
for img in ('crown.png', 'rocket.png', 'title.png'):
    assert f'"/crash_game/assets/img/{img}"' in mini and (G / 'assets/img' / img).is_file()
assert '"/kdm_crash_game.js"' in mini and 'kdm_crash_game.js' in (ROOT / 'index.html').read_text(encoding='utf-8')
assert html.index('js/adapter.js') < html.index('js/config.js') < html.index('js/app.js'), 'adapter must load first'
bridge = (ROOT / 'kdm_crash_game.js').read_text(encoding='utf-8')
assert 'skin() !== "crash"' in bridge and '__crHost' in bridge

# ---- 2) no demo money in the frame ----------------------------------------------------------------------------------------
frame = ''.join((G / f).read_text(encoding='utf-8') for f in ('index.html', 'js/app.js', 'js/config.js', 'js/adapter.js'))
for bad in ('YemilBet', 'Player_728', 'crashPoint', 'localStorage.setItem(KEY', 'topUp', 'claimBonus', 'startBalance: 12450', 'Reset demo balance', 'telegram-web-app.js'):
    assert bad not in frame, f'demo leftover in the crash frame: {bad}'
adapter = (G / 'js/adapter.js').read_text(encoding='utf-8')
for need in ('/live/" + GK + "/crash-state', '/crash-bet', '/crash-cancel', '/cashout', 'GK = "crash"'):
    assert need in adapter, need
assert 'Tolo' in html and 'Birr' in html
assert 'Math.random' not in (G / 'js/adapter.js').read_text(encoding='utf-8') + (G / 'js/config.js').read_text(encoding='utf-8'), 'no random outcome/balance logic outside drawing code'

# ---- 3) server: crash-cancel -----------------------------------------------------------------------------------------------
tree = ast.parse((ROOT / 'live_engine_v1.py').read_text(encoding='utf-8'))
want = {'_live_clock', '_cr_point', '_cr_floor2', '_cr_phase', 'live_crash_cancel'}
consts = {'LIVE_ROUND_SEC', 'LIVE_BET_SEC', 'LIVE_NO_BASE', 'CR_BET_SEC', 'CR_MAX', 'CR_K', 'LIVE_CRASH_KEYS'}
nodes = []
for n in tree.body:
    if isinstance(n, ast.FunctionDef) and n.name in want:
        n.decorator_list = []; nodes.append(n)
    elif isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') in consts: nodes.append(n)
assert {n.name for n in nodes if isinstance(n, ast.FunctionDef)} == want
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
exec(compile(ast.Module(body=nodes, type_ignores=[]), '<cancel>', 'exec'), ns)
cancel = ns['live_crash_cancel']
c = db()
c.executescript('''CREATE TABLE users(user_id INTEGER PRIMARY KEY,balance REAL);
CREATE TABLE transactions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INT,amount REAL,transaction_type TEXT,created_at TEXT);
CREATE TABLE live_crash_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, game_key TEXT NOT NULL, round_no INTEGER NOT NULL, user_id INTEGER NOT NULL, slot TEXT NOT NULL, stake REAL NOT NULL, auto REAL,
  status TEXT NOT NULL DEFAULT 'PENDING', mult REAL, payout REAL, created_at TEXT NOT NULL, settled_at TEXT);
INSERT INTO users VALUES(1,90);''')
RN = 29_990_000
def put(slot='A', status='PENDING', stake=10.0, ts='2026-11-27 10:00:00'):
    c.execute("INSERT INTO live_crash_bets(game_key,round_no,user_id,slot,stake,status,created_at) VALUES('crash',?,1,?,?,?,?)", (RN, slot, stake, status, ts))
    c.execute("INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(1,?,?,?)", (-stake, 'game_crash_live_stake', ts))
bal = lambda: c.execute('SELECT balance FROM users WHERE user_id=1').fetchone()[0]
def call(slot, at):
    clock['t'] = RN * 60 + at; Req.body = {'slot': slot}
    r = cancel('crash'); return r if isinstance(r, tuple) else (r, 200)
put('A')
assert call('A', 5)[0]['ok'] and abs(bal() - 100.0) < 1e-9, 'refund once'
assert c.execute('SELECT COUNT(*) FROM live_crash_bets').fetchone()[0] == 0
types = sorted(r[0] for r in c.execute('SELECT transaction_type FROM transactions'))
assert types == ['game_crash_live_void', 'game_crash_live_voidback'], types          # not turnover, not in the per-game house report
assert sum(r[0] for r in c.execute('SELECT amount FROM transactions')) == 0
assert call('A', 6)[1] == 404 and abs(bal() - 100.0) < 1e-9, 'second cancel must not pay again'
put('B', ts='2026-11-27 10:00:01'); b0 = bal()
assert call('B', 15.0)[1] == 409 and call('B', 20)[1] == 409 and abs(bal() - b0) < 1e-9, 'closed once flight starts / last second'
assert call('Z', 5)[1] == 400
c.execute("UPDATE live_crash_bets SET status='LOST' WHERE slot='B'")
assert call('B', 5)[1] == 404, 'a settled bet cannot be refunded'
assert not any(re.match(r'^game_(.+)_(stake|payout|refund)$', t) for t in types)
print('CRASH_GAME_REGRESSION=PASS')
