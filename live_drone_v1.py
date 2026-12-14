# live_drone_v1.py -- loaded by webapp_api.py via exec() right after live_engine_v1.py (shares its globals:
# app, db, _now, g, request, jsonify, require_telegram_auth, require_fresh_auth, rate_limit, _cabinet_limits,
# _platform_record, MAX_ROUND_PAYOUT_ETB, PLATFORM_BANKROLL_ETB, BANKROLL_EXPOSURE_PCT, logger, _live_seed ...).
#
# DRONE ARENA (3D drone race, key 'drone'). ONE shared race for ALL players on its own clock (DR_ROUND_SEC):
#   0 .. DR_BET_SEC                     betting window (one bet per player per race, on one of 4 drones)
#   DR_BET_SEC .. DR_RACE_START         3-2-1 countdown, betting closed
#   DR_RACE_START .. DR_RACE_END        the race (the animation only DISPLAYS the server result; the winner crosses the line
#                                       ~52 s after the start); bets are paid when DR_RACE_END is reached
#   DR_RACE_END .. DR_ROUND_SEC         winner on screen, then the next round (the client waits for the next server round)
# The finishing order is a pure function of (server secret, round number):
#   seed = HMAC_SHA256(LIVE_SECRET, "drone:<round_no>") -> order = random.Random(seed).shuffle([1,2,3,4])
# commit = sha256(seed) is shown during betting, the seed is revealed after the round (verifiable). The order is only
# handed out once betting is closed. Winner is uniform 1/4, fixed odds 4*(1-edge) (x3.8 at the default 5% edge),
# so the expected return is exactly (1-edge) whatever a player does.
DR_KEY = 'drone'
DR_ROUND_SEC = 90
DR_BET_SEC = 15
DR_COUNTDOWN_SEC = 4
DR_RACE_SEC = 54
DR_RACE_START = DR_BET_SEC + DR_COUNTDOWN_SEC          # 19
DR_RACE_END = DR_RACE_START + DR_RACE_SEC              # 73
DR_NO_BASE = 29_000_000                                # only keeps the displayed "Race #" short
DR_DRONES = (1, 2, 3, 4)


def _dr_init():
    c = db(); q = c.cursor()
    q.execute('''CREATE TABLE IF NOT EXISTS live_drone_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, round_no INTEGER NOT NULL,
        user_id INTEGER NOT NULL, drone INTEGER NOT NULL, stake REAL NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING',
        mult REAL, payout REAL, created_at TEXT NOT NULL, settled_at TEXT)''')
    q.execute('CREATE UNIQUE INDEX IF NOT EXISTS ux_live_drone_bet ON live_drone_bets(round_no,user_id)')
    q.execute('CREATE INDEX IF NOT EXISTS idx_live_drone_pending ON live_drone_bets(status,round_no)')
    q.execute("INSERT OR IGNORE INTO cabinet_game_settings(game_key,house_edge,wheel_prizes,updated_at) VALUES(?,?,?,?)", (DR_KEY, globals().get("DEFAULT_ALL_HOUSE_EDGE", 0.40), None, _now()))
    c.commit(); c.close()


_dr_init()


def _dr_clock(t=None):
    t = time.time() if t is None else t
    rn = int(t // DR_ROUND_SEC); el = t - rn * DR_ROUND_SEC
    if el < DR_BET_SEC: ph = 'BETTING'; left = DR_BET_SEC - el
    elif el < DR_RACE_START: ph = 'COUNTDOWN'; left = DR_RACE_START - el
    elif el < DR_RACE_END: ph = 'RACE'; left = DR_RACE_END - el
    else: ph = 'RESULT'; left = DR_ROUND_SEC - el
    return rn, el, ph, left


def _dr_order(round_no):
    order = list(DR_DRONES)
    random.Random(_live_seed(DR_KEY, round_no)).shuffle(order)
    return order


def _dr_mult(edge):
    return round(4.0 * (1.0 - float(edge)), 4)


def _dr_settle():
    """Settle every PENDING bet whose race has finished. Idempotent (status guard) -> safe from many workers."""
    cur_no, el, ph, _ = _dr_clock()
    done_before = cur_no if el >= DR_RACE_END else cur_no - 1
    c = db(); q = c.cursor()
    q.execute("SELECT * FROM live_drone_bets WHERE status='PENDING' AND round_no<=? ORDER BY id LIMIT 800", (done_before,))
    rows = q.fetchall(); c.close()
    if not rows: return 0
    _, _, _, edge = _cabinet_limits(DR_KEY); mult_w = _dr_mult(edge); n_done = 0
    for r in rows:
        try:
            order = _dr_order(r['round_no']); won = int(r['drone']) == order[0]
            mult = mult_w if won else 0.0
            payout = round(min(MAX_ROUND_PAYOUT_ETB, float(r['stake']) * mult), 2) if won else 0.0
            st = 'WON' if won else 'LOST'; now = _now(); c = db(); q = c.cursor()
            try:
                q.execute('BEGIN IMMEDIATE')
                q.execute("UPDATE live_drone_bets SET status=?,mult=?,payout=?,settled_at=? WHERE id=? AND status='PENDING'", (st, mult, payout, now, r['id']))
                if q.rowcount != 1: c.rollback(); c.close(); continue
                if payout:
                    q.execute('UPDATE users SET balance=balance+? WHERE user_id=?', (payout, r['user_id']))
                    q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (r['user_id'], payout, f'game_{DR_KEY}_live_payout', now))
                _platform_record(q, 'game_house_result', round(float(r['stake']) - payout, 2), f"livedrone:{r['id']}", 'live drone settlement', now)
                out = {'round_no': r['round_no'] - DR_NO_BASE, 'drone': int(r['drone']), 'order': order, 'multiplier': mult, 'payout': payout, 'live': True}
                q.execute('INSERT INTO game_history(user_id,game_key,stake,payout,status,outcome_json,created_at) VALUES(?,?,?,?,?,?,?)',
                          (r['user_id'], DR_KEY, r['stake'], payout, st, json.dumps(out, separators=(',', ':')), now))
                c.commit(); c.close(); n_done += 1
            except Exception:
                try: c.rollback(); c.close()
                except Exception: pass
                logger.warning('live drone settle failed bet=%s', r['id'], exc_info=True)
        except Exception:
            logger.warning('live drone settle error', exc_info=True)
    return n_done


def _dr_settler_loop():
    while True:
        time.sleep(2)
        try: _dr_settle()
        except Exception: logger.warning('live drone settler', exc_info=True)


try:
    import threading as _drth
    _drth.Thread(target=_dr_settler_loop, daemon=True, name='live-drone-settler').start()
except Exception:
    logger.warning('live drone settler thread not started', exc_info=True)


def _dr_limits():
    enabled, mn, mx, edge = _cabinet_limits(DR_KEY)
    return bool(enabled), mn, mx, edge


@app.route('/api/live/drone/state')
@require_telegram_auth
@rate_limit(max_calls=40, window_seconds=10)
def live_drone_state():
    try: _dr_settle()
    except Exception: logger.warning('live drone settle (state) deferred', exc_info=True)
    now_t = time.time(); rn, el, ph, left = _dr_clock(now_t)
    enabled, mn, mx, edge = _dr_limits()
    uid = g.tg_user['id']
    closed = el >= DR_BET_SEC                      # the order is only handed out once betting is closed
    finished = el >= DR_RACE_END
    seed = _live_seed(DR_KEY, rn)
    c = db(); q = c.cursor()
    q.execute('SELECT round_no,drone,stake,status,mult,payout FROM live_drone_bets WHERE user_id=? AND round_no>=? ORDER BY round_no DESC', (uid, rn - 1))
    mine = q.fetchall()
    q.execute('SELECT COUNT(*),COALESCE(SUM(stake),0) FROM live_drone_bets WHERE round_no=?', (rn,)); pc = q.fetchone()
    q.execute("SELECT user_id,stake,payout,mult FROM live_drone_bets WHERE status='WON' ORDER BY id DESC LIMIT 5"); top = q.fetchall()
    c.close()

    def pub(r): return {'round_no': r['round_no'] - DR_NO_BASE, 'drone': int(r['drone']), 'stake': float(r['stake']), 'status': r['status'],
                        'mult': r['mult'], 'payout': r['payout']}
    my_now = next((pub(r) for r in mine if r['round_no'] == rn), None)
    my_prev = next((pub(r) for r in mine if r['round_no'] == rn - 1), None)
    last_done = (rn if finished else rn - 1)
    history = [{'round_no': n - DR_NO_BASE, 'order': _dr_order(n)} for n in range(last_done, last_done - 12, -1)]
    return jsonify({'ok': True, 'game': DR_KEY, 'round_no': rn - DR_NO_BASE, 'phase': ph, 'seconds_left': round(max(0.0, left), 2),
                    'elapsed': round(el, 2), 'server_time': now_t, 'bet_sec': DR_BET_SEC, 'countdown_sec': DR_COUNTDOWN_SEC,
                    'race_sec': DR_RACE_SEC, 'round_sec': DR_ROUND_SEC,
                    'order': _dr_order(rn) if closed else None, 'commit': hashlib.sha256(seed.encode()).hexdigest(),
                    'last_seed': _live_seed(DR_KEY, rn - 1), 'players': pc[0], 'total_staked': round(float(pc[1]), 2),
                    'my_bet': my_now, 'my_prev': my_prev, 'history': history, 'mult': _dr_mult(edge),
                    'top': [{'name': '***' + str(r['user_id'])[-2:].rjust(2, '0'), 'mult': r['mult'], 'payout': r['payout']} for r in top],
                    'min_stake': mn, 'max_stake': mx, 'enabled': enabled})


@app.route('/api/live/drone/bet', methods=['POST'])
@require_telegram_auth
@require_fresh_auth
@rate_limit(max_calls=15, window_seconds=10)
def live_drone_bet():
    b = request.get_json(silent=True) or {}
    try: stake = round(float(b.get('stake')), 2)
    except Exception: return jsonify({'error': 'bad stake'}), 400
    if not math.isfinite(stake): return jsonify({'error': 'bad stake'}), 400
    try: drone = int(b.get('drone'))
    except Exception: return jsonify({'error': 'bad drone'}), 400
    if drone not in DR_DRONES: return jsonify({'error': 'bad drone'}), 400
    enabled, mn, mx, edge = _dr_limits()
    if not enabled: return jsonify({'error': 'Drone Arena is currently disabled'}), 403
    if not (mn <= stake <= mx): return jsonify({'error': f'stake must be between {mn:.2f} and {mx:.2f}'}), 400
    rn, el, ph, left = _dr_clock()
    if el >= DR_BET_SEC - 1.0: return jsonify({'error': 'betting is closed for this race - bet on the next one', 'code': 'CLOSED'}), 409
    mult = _dr_mult(edge)
    uid = g.tg_user['id']; now = _now(); c = db(); q = c.cursor()
    try:
        q.execute('BEGIN IMMEDIATE')
        q.execute('SELECT 1 FROM live_drone_bets WHERE round_no=? AND user_id=?', (rn, uid))
        if q.fetchone(): c.rollback(); c.close(); return jsonify({'error': 'you already have a bet on this race', 'code': 'DUPLICATE'}), 409
        if PLATFORM_BANKROLL_ETB > 0:
            q.execute("SELECT COALESCE(SUM(stake),0) FROM live_drone_bets WHERE status='PENDING'"); open_stake = float(q.fetchone()[0] or 0)
            if min(MAX_ROUND_PAYOUT_ETB, (open_stake + stake) * mult) > PLATFORM_BANKROLL_ETB * BANKROLL_EXPOSURE_PCT:
                c.rollback(); c.close(); return jsonify({'error': 'table limit reached, please try again shortly'}), 503
        q.execute('UPDATE users SET balance=balance-? WHERE user_id=? AND balance>=?', (stake, uid, stake))
        if q.rowcount != 1: c.rollback(); c.close(); return jsonify({'error': 'insufficient balance'}), 400
        q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (uid, -stake, f'game_{DR_KEY}_live_stake', now))
        q.execute('INSERT INTO live_drone_bets(round_no,user_id,drone,stake,created_at) VALUES(?,?,?,?,?)', (rn, uid, drone, stake, now))
        c.commit(); c.close()
    except Exception:
        try: c.rollback(); c.close()
        except Exception: pass
        raise
    return jsonify({'ok': True, 'round_no': rn - DR_NO_BASE, 'drone': drone, 'stake': stake, 'multiplier': mult})


@app.route('/api/live/drone/my-bets')
@require_telegram_auth
@rate_limit(max_calls=20, window_seconds=10)
def live_drone_my_bets():
    uid = g.tg_user['id']; c = db(); q = c.cursor()
    q.execute('SELECT round_no,drone,stake,status,mult,payout FROM live_drone_bets WHERE user_id=? ORDER BY id DESC LIMIT 50', (uid,))
    rows = q.fetchall(); c.close()
    return jsonify({'ok': True, 'items': [{'round_no': r['round_no'] - DR_NO_BASE, 'drone': int(r['drone']), 'stake': float(r['stake']),
                                          'status': r['status'], 'mult': r['mult'], 'payout': float(r['payout'] or 0)} for r in rows]})
