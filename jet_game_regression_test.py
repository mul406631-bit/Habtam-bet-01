"""Jet (new design, real betting): files/whitelist/wiring are complete, the frame contains no demo money or demo leftovers, and the adapter
only talks to the live engine key "jet" (state / bet / cancel / cashout). The server (live_engine_v1.py) is unchanged: crash-cancel is generic
over LIVE_CRASH_KEYS and 'jet' is in it (checked here). Browser behaviour is covered by jet_game_e2e_browser_test.py."""
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parent
G = ROOT / 'jet_game'
html = (G / 'index.html').read_text(encoding='utf-8')
mini = (ROOT / 'kdm_mini_app.py').read_text(encoding='utf-8')
main_html = (ROOT / 'index.html').read_text(encoding='utf-8')

# 1) every referenced file exists and is whitelisted (otherwise 404 in production)
for ref in re.findall(r'(?:href|src)="([^":?]+\.[a-z0-9]+)(?:\?[^"]*)?"', html):
    assert (G / ref).is_file(), f'jet_game/index.html references missing {ref}'
    assert f'"/jet_game/{ref}"' in mini, f'/jet_game/{ref} missing from MINI_PUBLIC_ASSETS'
for ref in re.findall(r'url\("\.\./([^")]+)"\)', (G / 'css/style.css').read_text(encoding='utf-8')):
    assert (G / ref).is_file() and f'"/jet_game/{ref}"' in mini, ref
for ref in re.findall(r'assets/img/[\w.-]+\.png', (G / 'js/app.js').read_text(encoding='utf-8') + html + (G / 'css/style.css').read_text(encoding='utf-8')):
    assert (G / ref).is_file() and f'"/jet_game/{ref}"' in mini, ref
assert '"/kdm_jet_game.js"' in mini and 'kdm_jet_game.js' in main_html
assert main_html.index('kdm_jet_game.js') > max(main_html.index(s) for s in ('kdm_jet.js', 'kdm_rocket.js', 'kdm_live_crash.js', 'kdm_skin_jet.js', 'kdm_aviator_pro.js')), 'bridge must load after the other Jet/Rocket hooks'
assert html.index('js/adapter.js') < html.index('js/config.js') < html.index('js/app.js'), 'adapter must load first'
bridge = (ROOT / 'kdm_jet_game.js').read_text(encoding='utf-8')
assert 's !== "jet"' in bridge and '__jtHost' in bridge and 'jet_game/index.html' in bridge

# 2) no demo money / demo leftovers in the frame
frame = ''.join((G / f).read_text(encoding='utf-8') for f in ('index.html', 'js/app.js', 'js/config.js', 'js/adapter.js'))
for bad in ('LuckBirrAdapter', 'LUCKBIRR_CONFIG', 'topUp', 'claimBonus', 'bonusReadyAt', 'startBalance: 1', 'Reset demo balance', 'telegram-web-app.js', 'A.reset', 'crashPoint'):
    assert bad not in frame, f'demo leftover in the jet frame: {bad}'
assert 'innerHTML = d.name' not in frame, 'player names must never be inserted as HTML'

# 3) adapter: server calls only, no outcome / balance logic
adapter = (G / 'js/adapter.js').read_text(encoding='utf-8')
for need in ('/live/" + GK + "/crash-state', '/crash-bet', '/crash-cancel', '/cashout', 'GK = "jet"', 'P.apiFetch', 'queuefail'):
    assert need in adapter, need
assert 'Math.random' not in adapter + (G / 'js/config.js').read_text(encoding='utf-8')
assert 'localStorage' not in adapter

# 4) server side: jet is a live crash key (state/bet/cancel/cashout routes are generic over it)
eng = (ROOT / 'live_engine_v1.py').read_text(encoding='utf-8')
keys = re.search(r"LIVE_CRASH_KEYS\s*=\s*\(([^)]*)\)", eng).group(1)
assert "'jet'" in keys, keys
for route in ('/api/live/<gk>/crash-state', '/api/live/<gk>/crash-bet', '/api/live/<gk>/crash-cancel', '/api/live/<gk>/cashout'):
    assert route in eng, route
print('JET_GAME_REGRESSION=PASS')
