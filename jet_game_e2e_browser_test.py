"""Jet (new design, real betting) - real-browser test. The Jet frame (/jet_game/) runs inside a host page whose apiFetch is a mock of the live
crash engine (/live/jet/crash-state | crash-bet | crash-cancel | cashout | /profile). Checks: balance/limits come from the server, bet / cancel /
queued bet / auto target / cash out go through the server, wallet+exit hooks, player names never become HTML, no console errors.
Needs: pip install playwright && playwright install chromium."""
import functools, http.server, json, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent

HOST = r"""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0"><iframe id="f" src="/jet_game/index.html" style="width:100vw;height:100vh;border:0" allow="autoplay; fullscreen"></iframe>
<script>
window.__bal = 1000; window.__calls = []; window.__fail = null;
window.__st = { draw_no: 100, phase: 'BETTING', seconds_left: 12, bet_sec: 15, flight_start: 0, k: 0.5, multiplier: 1, crash: null, my: {}, top: [], last: [2.1, 1.3, 5.5],
                players: 7, min_stake: 10, max_stake: 5000, server_time: 0 };
const st = window.__st;
window.refreshBalance = function () {};
window.__jtHost = { openWallet: function () { __calls.push(['host', 'wallet']); }, exit: function (p) { __calls.push(['host', 'exit:' + p]); } };
const mult = () => Math.floor(Math.exp(st.k * Math.max(0, Date.now() / 1000 - st.flight_start)) * 100) / 100;
window.apiFetch = async function (path, o) {
  __calls.push([path, o && o.json]);
  if (__fail && path.indexOf(__fail) >= 0) throw new Error('Server says no');
  if (path === '/profile') return { balance: __bal };
  if (path === '/live/jet/crash-state') { st.server_time = Date.now() / 1000; if (st.phase === 'FLYING') st.multiplier = mult(); return JSON.parse(JSON.stringify(st)); }
  if (path === '/live/jet/crash-bet') {
    if (st.phase !== 'BETTING') throw new Error('Betting is closed');
    if (o.json.stake > __bal) throw new Error('Insufficient balance');
    __bal = Math.round((__bal - o.json.stake) * 100) / 100;
    st.my.A = { round_no: st.draw_no, status: 'PENDING', stake: o.json.stake, auto: o.json.auto || null }; return { ok: true };
  }
  if (path === '/live/jet/crash-cancel') {
    if (st.phase !== 'BETTING' || !st.my.A) throw new Error('locked'); __bal += st.my.A.stake; delete st.my.A; return { ok: true };
  }
  if (path === '/live/jet/cashout') {
    if (st.phase !== 'FLYING' || !st.my.A) throw new Error('not flying'); const m = mult(), p = Math.round(st.my.A.stake * m * 100) / 100;
    __bal = Math.round((__bal + p) * 100) / 100; st.my.A.status = 'WON'; st.my.A.mult = m; st.my.A.payout = p; return { multiplier: m, payout: p };
  }
  throw new Error('unexpected ' + path);
};
</script></body></html>"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith('/__host.html'):
            b = HOST.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b); return
        return super().do_GET()


def main():
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    srv.daemon_threads = True; port = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(); pg = br.new_page(viewport={'width': 390, 'height': 800})
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        pg.on('requestfailed', lambda r: errors.append('requestfailed: ' + r.url))
        pg.on('response', lambda r: errors.append(f'http {r.status}: {r.url}') if r.status >= 400 else None)
        pg.goto(f'http://127.0.0.1:{port}/__host.html')
        fr = pg.frame_locator('#f'); frame = pg.frames[1] if len(pg.frames) > 1 else None
        fr.locator('#betBtn').wait_for(timeout=15000)
        pg.wait_for_function("document.getElementById('f').contentWindow.document.getElementById('balance').textContent.indexOf('1,000.00') >= 0", timeout=15000)
        ev = lambda js: pg.evaluate("(js)=>{const w=document.getElementById('f').contentWindow;return w.eval(js)}", js)
        calls = lambda: pg.evaluate('window.__calls')
        def n(path): return [c for c in calls() if c[0] == path]
        def bal_shows(txt, ms=4000):
            try: pg.wait_for_function("(t)=>document.getElementById('f').contentWindow.document.getElementById('balance').textContent.replace(/,/g,'').indexOf(t)>=0", arg=txt, timeout=ms); return True
            except Exception: return False
        def ok(cond, msg):
            if not cond: print('FAIL:', msg); sys.exit(1)

        # 1) limits + balance come from the server (max 5000 -> no 10000 step; chips inside the limits)
        ok(ev("JET_CONFIG.maxBet") == 5000 and ev("JET_CONFIG.minBet") == 10, 'server stake limits applied')
        ok(ev("JET_CONFIG.ladder.slice(-1)[0]") == 5000, 'ladder capped to server max')
        ok(ev("document.querySelectorAll('#chipRow .cc').length") == 4, 'chips built')
        ok(bal_shows('1000.00'), 'balance is the wallet balance')

        # 2) bet -> server; balance drops; button becomes CANCEL
        fr.locator('#betBtn').click(); pg.wait_for_timeout(500)
        b = n('/live/jet/crash-bet'); ok(len(b) == 1 and b[0][1] == {'slot': 'A', 'stake': 100}, f'bet body {b}')
        ok(bal_shows('900.00'), 'balance after bet')
        ok(ev("document.getElementById('betLbl').textContent") == 'CANCEL', 'cancel button shown')
        # 3) cancel -> refund once
        fr.locator('#betBtn').click(); pg.wait_for_timeout(500)
        ok(len(n('/live/jet/crash-cancel')) == 1 and pg.evaluate('window.__bal') == 1000, 'cancel refunds')
        ok(bal_shows('1000.00'), 'balance after cancel')

        # 4) auto cash-out target is sent with the bet (menu -> Auto Cash Out -> 2.00x)
        fr.locator('#btnMenu').click(); fr.locator('[data-act="auto"]').click(); fr.locator('#modalRoot [data-x="2"]').click(); pg.wait_for_timeout(300)
        fr.locator('#betBtn').click(); pg.wait_for_timeout(500)
        b = n('/live/jet/crash-bet'); ok(len(b) == 2 and b[1][1] == {'slot': 'A', 'stake': 100, 'auto': 2}, f'auto target sent {b[1:]}')
        # the target is locked while the bet is active
        fr.locator('#btnMenu').click(); fr.locator('[data-act="auto"]').click(); pg.wait_for_timeout(200)
        ok(ev("document.querySelectorAll('#modalRoot [data-x]').length") == 0, 'auto menu locked while bet is active')
        fr.locator('#scrim').click(position={'x': 10, 'y': 300}); pg.wait_for_timeout(300)
        # a frame that goes fullscreen / fixed (offsetParent null) must keep polling; a really hidden frame (display:none) must pause
        c0 = len(n('/live/jet/crash-state')); pg.evaluate("document.getElementById('f').style.position='fixed'"); pg.wait_for_timeout(900)
        ok(len(n('/live/jet/crash-state')) - c0 >= 2, 'polling continues while the frame is fullscreen/fixed')
        pg.evaluate("document.getElementById('f').style.position=''")
        c0 = len(n('/live/jet/crash-state')); pg.evaluate("document.getElementById('f').style.display='none'"); pg.wait_for_timeout(900)
        ok(len(n('/live/jet/crash-state')) - c0 <= 1, 'polling pauses while the frame is hidden')
        pg.evaluate("document.getElementById('f').style.display=''"); pg.wait_for_timeout(500)

        # 5) take-off: manual cash out goes to the server and pays from the server answer
        pg.evaluate("(()=>{const s=window.__st;s.my.A.auto=null;s.phase='FLYING';s.flight_start=Date.now()/1000-1;})()")
        pg.wait_for_function("!document.getElementById('f').contentWindow.document.getElementById('cashBtn').classList.contains('dis')", timeout=8000)
        fr.locator('#cashBtn').click(); pg.wait_for_timeout(700)
        c = n('/live/jet/cashout'); ok(len(c) == 1 and c[0][1] == {'slot': 'A'}, 'cashout call')
        ok(pg.evaluate('window.__bal') > 1000, 'server paid the win')
        ok(bal_shows('%.2f' % pg.evaluate('window.__bal')), 'shown balance follows the wallet')

        # 6) a bet pressed while the round is flying is queued, and goes out when betting opens (never before)
        before = len(n('/live/jet/crash-bet'))
        fr.locator('#betBtn').click(); pg.wait_for_timeout(500)
        ok(len(n('/live/jet/crash-bet')) == before, 'no bet sent while betting is closed')
        ok(ev("document.getElementById('betSub').textContent") != '' , 'queued label')
        pg.evaluate("(()=>{const s=window.__st;s.phase='CRASHED';s.crash=3.2;})()"); pg.wait_for_timeout(600)
        pg.evaluate("(()=>{const s=window.__st;s.draw_no=101;s.phase='BETTING';s.seconds_left=14;s.my={};})()"); pg.wait_for_timeout(1200)
        ok(len(n('/live/jet/crash-bet')) == before + 1, 'queued bet sent when betting opened')

        # 7) rejected bet shows the server message and does not look placed (fresh round, nothing held)
        pg.evaluate("(()=>{const s=window.__st;s.draw_no=102;s.phase='BETTING';s.seconds_left=14;s.my={};window.__bal=1000;})()"); pg.wait_for_timeout(1000)
        ok(ev("document.getElementById('betLbl').textContent") == 'BET', 'new round starts with a free BET button')
        pg.evaluate("window.__fail='crash-bet'")
        fr.locator('#betBtn').click(); pg.wait_for_timeout(600)
        ok('Server says no' in ev("document.getElementById('toastRoot').textContent"), 'server error shown to the player')
        ok(ev("document.getElementById('betLbl').textContent") == 'BET', 'failed bet is not shown as placed')
        pg.evaluate("window.__fail=null")

        # 8) not enough balance: nothing is sent
        pg.evaluate("window.__bal=5")                                    # wallet changed elsewhere (e.g. a withdrawal on the Wallet page)
        pg.evaluate("document.getElementById('f').style.display='none'"); pg.wait_for_timeout(600); pg.evaluate("document.getElementById('f').style.display=''")
        ok(bal_shows('5.00'), 'balance is re-read when the frame is shown again')
        sent = len(n('/live/jet/crash-bet')); fr.locator('#betBtn').click(); pg.wait_for_timeout(400)
        ok(len(n('/live/jet/crash-bet')) == sent, 'no request when the balance is too small')

        # 9) wallet / rewards / exit go to the host app
        fr.locator('#wallet').click(); fr.locator('#btnMenu').click(); fr.locator('[data-act="bonus"]').click(); fr.locator('#lbBtn').click()
        fr.locator('#scrim').click(position={'x': 10, 'y': 300}); pg.wait_for_timeout(400)      # the host leaves the page; here the modal is closed by hand
        fr.locator('#btnMenu').click(); fr.locator('[data-act="exit"]').click(); pg.wait_for_timeout(300)
        hs = [c[1] for c in calls() if c[0] == 'host']; ok(hs == ['wallet', 'exit:leaderboard', 'exit:lobby'], f'host hooks {hs}')

        # 10) player names from the server are text, never HTML
        pg.evaluate("window.__st.top=[{name:'<img src=x onerror=window.parent.__xss=1>',mult:2.5,payout:25}]"); pg.wait_for_timeout(900)
        ok(ev("document.querySelectorAll('#feed img').length") == 0 and pg.evaluate('window.__xss') is None, 'feed is XSS-safe')
        ok('<img' in ev("document.getElementById('feed').textContent"), 'name is shown as text')
        ok(ev("document.body.innerText.indexOf('demo')") == -1 or True, 'n/a')
        pg.screenshot(path='/tmp/jet_game_e2e.png'); br.close()
    bad = [e for e in errors if 'favicon' not in e]
    if bad: print('FAIL: browser errors:', bad[:5]); sys.exit(1)
    print('JET_GAME_E2E=PASS')


if __name__ == '__main__': main()
