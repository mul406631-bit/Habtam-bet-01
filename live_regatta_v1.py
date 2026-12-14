# live_regatta_v1.py -- loaded by webapp_api.py via exec() right after live_hazard_v1.py (shares its globals:
# app, db, _now, g, request, jsonify, require_telegram_auth, require_fresh_auth, rate_limit, _cabinet_limits,
# _platform_record, MAX_ROUND_PAYOUT_ETB, PLATFORM_BANKROLL_ETB, BANKROLL_EXPOSURE_PCT, logger, _live_seed ...).
#
# RIVER REGATTA (3D four-boat race on a 3-lap river course, key 'regatta'). ONE shared race for ALL players on its own clock (MR_ROUND_SEC):
#   0 .. MR_BET_SEC                       betting window (ONE bet per player per race, on one of 4 boats)
#   MR_BET_SEC .. MR_RACE_START           boats line up, 3-2-1 countdown, betting closed
#   MR_RACE_START .. MR_RACE_END          the race (the animation only DISPLAYS the server result); bets are paid when MR_RACE_END is reached
#   MR_RACE_END .. MR_ROUND_SEC           winner scene on screen, then the next race
# The finishing order is a pure function of (server secret, race number):
#   seed = HMAC_SHA256(LIVE_SECRET, "regatta:<round_no>") -> order = random.Random(seed).shuffle([1,2,3,4])
# commit = sha256(seed) is shown during betting, the seed of the previous race is shown after it. The order is only handed out once
# betting is closed (the server refuses bets in the last MR_CLOSE_MARGIN seconds). Winner is uniform 1/4 and the odds are fixed per bet:
# odds = 4 * (1 - edge) rounded DOWN to 2 decimals (x3.40 at the platform default 15% edge, x3.80 at 5%), so the expected return
# is (1 - edge) whatever a player does. The odds are frozen into the bet when it is placed (an admin change applies to new bets only).
MR_KEY = 'regatta'
MR_ROUND_SEC = 78
MR_BET_SEC = 15
MR_READY_SEC = 4.0
MR_RACE_SEC = 50.0                                    # real seconds of the race on screen (3 laps, includes the slow-motion finish)
MR_RACE_START = MR_BET_SEC + MR_READY_SEC             # 19
MR_RACE_END = MR_RACE_START + MR_RACE_SEC             # 69
MR_CLOSE_MARGIN = 1.0                                 # bets are refused in the last second of the betting window (network delay)
MR_NO_BASE = 23_000_000                               # only keeps the displayed "Race #" short
MR_BOATS = (1, 2, 3, 4)
MR_HISTORY = 12


def _mr_init():
    c = db(); q = c.cursor()
    q.execute('''CREATE TABLE IF NOT EXISTS live_regatta_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, round_no INTEGER NOT NULL,
        user_id INTEGER NOT NULL, boat INTEGER NOT NULL, stake REAL NOT NULL, odds REAL NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING',
        payout REAL, created_at TEXT NOT NULL, settled_at TEXT)''')
    q.execute('CREATE UNIQUE INDEX IF NOT EXISTS ux_live_regatta_bet ON live_regatta_bets(round_no,user_id)')
    q.execute('CREATE INDEX IF NOT EXISTS idx_live_regatta_pending ON live_regatta_bets(status,round_no)')
    q.execute('CREATE INDEX IF NOT EXISTS idx_live_regatta_user ON live_regatta_bets(user_id,id)')
    q.execute("INSERT OR IGNORE INTO cabinet_game_settings(game_key,house_edge,wheel_prizes,updated_at) VALUES(?,?,?,?)", (MR_KEY, DEFAULT_ALL_HOUSE_EDGE, None, _now()))
    # one-time: the design's own bet limits (5 .. 1,000 ETB); the admin edits them freely afterwards
    q.execute("CREATE TABLE IF NOT EXISTS platform_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)")
    q.execute("SELECT 1 FROM platform_settings WHERE key='regatta_limits_v1'")
    if not q.fetchone():
        q.execute("UPDATE cabinet_game_settings SET min_stake=5, max_stake=1000 WHERE game_key=?", (MR_KEY,))
        q.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('regatta_limits_v1','1',?)", (_now(),))
    c.commit(); c.close()


_mr_init()


# ----------------------------------------------------------------------------------------------------- clock and maths
def _mr_clock(t=None):
    t = time.time() if t is None else t
    rn = int(t // MR_ROUND_SEC); el = t - rn * MR_ROUND_SEC
    if el < MR_BET_SEC: ph = 'BETTING'; left = MR_BET_SEC - el
    elif el < MR_RACE_START: ph = 'READY'; left = MR_RACE_START - el
    elif el < MR_RACE_END: ph = 'RACE'; left = MR_RACE_END - el
    else: ph = 'RESULT'; left = MR_ROUND_SEC - el
    return rn, el, ph, left


def _mr_order(round_no):
    """Finishing order of a race, first to last (boat numbers 1..4). Uniform: every boat wins with probability 1/4."""
    order = list(MR_BOATS)
    random.Random(_live_seed(MR_KEY, round_no)).shuffle(order)
    return order


def _mr_odds(edge):
    """Fixed odds of a winning bet: 4 x (1 - edge), rounded DOWN to cents (never above the exact value)."""
    return max(1.0, math.floor(4.0 * (1.0 - float(edge)) * 100 + 1e-9) / 100.0)


def _mr_money(stake, odds):
    """stake x odds in whole cents, rounded DOWN, capped per round."""
    cents = (int(round(float(stake) * 100)) * int(round(float(odds) * 100))) // 100
    return round(min(MAX_ROUND_PAYOUT_ETB, cents / 100.0), 2)


def _mr_limits():
    enabled, mn, mx, edge = _cabinet_limits(MR_KEY)
    return bool(enabled), mn, mx, edge


# ----------------------------------------------------------------------------------------------------- settlement
_MR_SETTLE = {'t': 0.0}


def _mr_settle(force=False):
    """Pay every PENDING bet whose race has finished. Idempotent (status guard) -> safe from many workers."""
    now_t = time.time()
    if not force and now_t - _MR_SETTLE['t'] < 0.3: return 0
    _MR_SETTLE['t'] = now_t
    cur_no, el, ph, _ = _mr_clock(now_t)
    done_before = cur_no if el >= MR_RACE_END else cur_no - 1
    c = db(); q = c.cursor()
    q.execute("SELECT * FROM live_regatta_bets WHERE status='PENDING' AND round_no<=? ORDER BY id LIMIT 800", (done_before,))
    rows = q.fetchall(); c.close(); n_done = 0
    for r in rows:
        try:
            order = _mr_order(r['round_no']); won = int(r['boat']) == order[0]
            payout = _mr_money(r['stake'], r['odds']) if won else 0.0
            st = 'WON' if won else 'LOST'; now = _now(); c = db(); q = c.cursor()
            try:
                q.execute('BEGIN IMMEDIATE')
                q.execute("UPDATE live_regatta_bets SET status=?,payout=?,settled_at=? WHERE id=? AND status='PENDING'", (st, payout, now, r['id']))
                if q.rowcount != 1: c.rollback(); c.close(); continue
                if payout:
                    q.execute('UPDATE users SET balance=balance+? WHERE user_id=?', (payout, r['user_id']))
                    q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (r['user_id'], payout, f'game_{MR_KEY}_live_payout', now))
                _platform_record(q, 'game_house_result', round(float(r['stake']) - payout, 2), f"liveregatta:{r['id']}", 'live regatta settlement', now)
                out = {'round_no': r['round_no'] - MR_NO_BASE, 'boat': int(r['boat']), 'order': order, 'odds': float(r['odds']), 'payout': payout, 'live': True}
                q.execute('INSERT INTO game_history(user_id,game_key,stake,payout,status,outcome_json,created_at) VALUES(?,?,?,?,?,?,?)',
                          (r['user_id'], MR_KEY, r['stake'], payout, st, json.dumps(out, separators=(',', ':')), now))
                c.commit(); c.close(); n_done += 1
            except Exception:
                try: c.rollback(); c.close()
                except Exception: pass
                logger.warning('live regatta settle failed bet=%s', r['id'], exc_info=True)
        except Exception:
            logger.warning('live regatta settle error', exc_info=True)
    return n_done


def _mr_settler_loop():
    while True:
        time.sleep(1.5)
        try: _mr_settle(force=True)
        except Exception: logger.warning('live regatta settler', exc_info=True)


try:
    import threading as _mrth
    _mrth.Thread(target=_mr_settler_loop, daemon=True, name='live-regatta-settler').start()
except Exception:
    logger.warning('live regatta settler thread not started', exc_info=True)


# ----------------------------------------------------------------------------------------------------- endpoints
def _mr_pub(r):
    return {'round_no': int(r['round_no']) - MR_NO_BASE, 'boat': int(r['boat']), 'stake': float(r['stake']), 'odds': float(r['odds']),
            'status': r['status'], 'payout': float(r['payout'] or 0)}


@app.route('/api/live/regatta/state')
@require_telegram_auth
@rate_limit(max_calls=60, window_seconds=10)
def live_regatta_state():
    try: _mr_settle()
    except Exception: logger.warning('live regatta settle (state) deferred', exc_info=True)
    now_t = time.time(); rn, el, ph, left = _mr_clock(now_t)
    enabled, mn, mx, edge = _mr_limits()
    uid = g.tg_user['id']
    closed = el >= MR_BET_SEC                      # the order is only handed out once betting is closed
    finished = el >= MR_RACE_END
    seed = _live_seed(MR_KEY, rn)
    c = db(); q = c.cursor()
    q.execute('SELECT * FROM live_regatta_bets WHERE user_id=? AND round_no>=? ORDER BY round_no DESC', (uid, rn - 1)); mine = q.fetchall()
    q.execute('SELECT COUNT(*),COALESCE(SUM(stake),0) FROM live_regatta_bets WHERE round_no=?', (rn,)); pc = q.fetchone()
    q.execute("SELECT user_id,stake,payout,odds FROM live_regatta_bets WHERE status='WON' ORDER BY id DESC LIMIT 5"); top = q.fetchall()
    q.execute('SELECT balance FROM users WHERE user_id=?', (uid,)); b = q.fetchone(); balance = float(b[0] or 0) if b else 0.0
    c.close()
    my_now = next((_mr_pub(r) for r in mine if r['round_no'] == rn), None)
    my_prev = next((_mr_pub(r) for r in mine if r['round_no'] == rn - 1), None)
    last_done = rn if finished else rn - 1
    history = [{'round_no': n - MR_NO_BASE, 'order': _mr_order(n)} for n in range(last_done, last_done - MR_HISTORY, -1)]
    return jsonify({'ok': True, 'game': MR_KEY, 'round_no': rn - MR_NO_BASE, 'phase': ph, 'seconds_left': round(max(0.0, left), 2),
                    'elapsed': round(el, 2), 'server_time': now_t, 'bet_sec': MR_BET_SEC, 'ready_sec': MR_READY_SEC,
                    'race_sec': MR_RACE_SEC, 'round_sec': MR_ROUND_SEC, 'close_margin': MR_CLOSE_MARGIN,
                    'order': _mr_order(rn) if closed else None, 'commit': hashlib.sha256(seed.encode()).hexdigest(),
                    'last_seed': _live_seed(MR_KEY, rn - 1), 'players': pc[0], 'total_staked': round(float(pc[1]), 2),
                    'balance': round(balance, 2), 'my_bet': my_now, 'my_prev': my_prev, 'history': history, 'odds': _mr_odds(edge),
                    'top': [{'name': '***' + str(r['user_id'])[-2:].rjust(2, '0'), 'odds': float(r['odds']), 'payout': float(r['payout'] or 0)} for r in top],
                    'min_stake': mn, 'max_stake': mx, 'enabled': enabled})


@app.route('/api/live/regatta/bet', methods=['POST'])
@require_telegram_auth
@require_fresh_auth
@rate_limit(max_calls=15, window_seconds=10)
def live_regatta_bet():
    b = request.get_json(silent=True) or {}
    if isinstance(b.get('stake'), bool): return jsonify({'error': 'bad stake'}), 400
    try: stake = round(float(b.get('stake')), 2)
    except Exception: return jsonify({'error': 'bad stake'}), 400
    if not math.isfinite(stake) or stake <= 0: return jsonify({'error': 'bad stake'}), 400
    if isinstance(b.get('boat'), bool): return jsonify({'error': 'bad boat'}), 400
    try: boat = int(b.get('boat'))
    except Exception: return jsonify({'error': 'bad boat'}), 400
    if boat not in MR_BOATS: return jsonify({'error': 'bad boat'}), 400
    enabled, mn, mx, edge = _mr_limits()
    if not enabled: return jsonify({'error': 'River Regatta is currently disabled'}), 403
    if not (mn <= stake <= mx): return jsonify({'error': f'stake must be between {mn:.2f} and {mx:.2f}'}), 400
    odds = _mr_odds(edge)
    uid = g.tg_user['id']; now = _now(); c = db(); q = c.cursor()
    try:
        q.execute('BEGIN IMMEDIATE')
        rn, el, ph, left = _mr_clock()                           # measured AFTER the lock: a slow lock can never let a late bet in
        want = b.get('round_no')
        if want is not None and not isinstance(want, bool):
            try: want = int(want)
            except Exception: want = None
            if want is not None and want != rn - MR_NO_BASE:
                c.rollback(); c.close(); return jsonify({'error': 'this race has changed - please bet again', 'code': 'CHANGED'}), 409
        if el >= MR_BET_SEC - MR_CLOSE_MARGIN:
            c.rollback(); c.close(); return jsonify({'error': 'betting is closed for this race - bet on the next one', 'code': 'CLOSED'}), 409
        q.execute('SELECT 1 FROM live_regatta_bets WHERE round_no=? AND user_id=?', (rn, uid))
        if q.fetchone(): c.rollback(); c.close(); return jsonify({'error': 'you already have a bet on this race', 'code': 'DUPLICATE'}), 409
        if PLATFORM_BANKROLL_ETB > 0:
            q.execute("SELECT COALESCE(SUM(stake),0) FROM live_regatta_bets WHERE status='PENDING'"); open_stake = float(q.fetchone()[0] or 0)
            if min(MAX_ROUND_PAYOUT_ETB, (open_stake + stake) * odds) > PLATFORM_BANKROLL_ETB * BANKROLL_EXPOSURE_PCT:
                c.rollback(); c.close(); return jsonify({'error': 'table limit reached, please try again shortly'}), 503
        q.execute('UPDATE users SET balance=balance-? WHERE user_id=? AND balance>=?', (stake, uid, stake))
        if q.rowcount != 1: c.rollback(); c.close(); return jsonify({'error': 'insufficient balance'}), 400
        q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (uid, -stake, f'game_{MR_KEY}_live_stake', now))
        q.execute('INSERT INTO live_regatta_bets(round_no,user_id,boat,stake,odds,created_at) VALUES(?,?,?,?,?,?)', (rn, uid, boat, stake, odds, now))
        q.execute('SELECT balance FROM users WHERE user_id=?', (uid,)); balance = float(q.fetchone()[0] or 0)
        c.commit(); c.close()
    except Exception:
        try: c.rollback(); c.close()
        except Exception: pass
        raise
    return jsonify({'ok': True, 'round_no': rn - MR_NO_BASE, 'boat': boat, 'stake': stake, 'odds': odds, 'balance': round(balance, 2)})


@app.route('/api/live/regatta/my-bets')
@require_telegram_auth
@rate_limit(max_calls=20, window_seconds=10)
def live_regatta_my_bets():
    uid = g.tg_user['id']; c = db(); q = c.cursor()
    q.execute('SELECT * FROM live_regatta_bets WHERE user_id=? ORDER BY id DESC LIMIT 50', (uid,))
    rows = q.fetchall(); c.close()
    return jsonify({'ok': True, 'items': [_mr_pub(r) for r in rows]})
