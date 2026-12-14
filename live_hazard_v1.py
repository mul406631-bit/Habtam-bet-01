# live_hazard_v1.py -- loaded by webapp_api.py via exec() right after live_drone_v1.py (shares its globals:
# app, db, _now, g, request, jsonify, require_telegram_auth, require_fresh_auth, rate_limit, _cabinet_limits,
# _platform_record, MAX_ROUND_PAYOUT_ETB, PLATFORM_BANKROLL_ETB, BANKROLL_EXPOSURE_PCT, logger, _live_seed, _cr_floor2 ...).
#
# HAZARD ARENA (3D stunt-car game, key 'hazard'). ONE shared round for ALL players, same screen, same car, same destruction point.
# A round on the server clock (rounds follow each other without a gap; their length depends on where the car is destroyed):
#   0 .. HZ_BET_SEC                              betting window: one RED and one BLUE bet per player (stake + optional auto cash-out)
#   HZ_BET_SEC .. +HZ_READY_SEC                  3-2-1-GO, betting closed
#   then the RUN: the multiplier is 10^(t/40) (1.00x .. 10.00x in 40 s) until the car is destroyed (or reaches 10.00x = finish)
#   then HZ_RESULT_* seconds of result on screen, then the next round starts by itself.
# Where the car is destroyed is a pure function of (server secret, round number, house edge at the start of the round):
#   seed  = HMAC_SHA256(LIVE_SECRET, "hazard:<round_no>")         commit = sha256(seed) is shown during betting, the seed after the round
#   crash = clamp(floor2((1-edge) / (1-u)), 1.00, 10.00)           u in [0,1) from the seed
# P(car reaches m) = (1-edge)/m for every m in 1.01..10.00  ->  any auto cash-out target pays back exactly (1-edge) in the long run
# (cashing out by hand is worth very slightly less, because the car has to be alive at the NEXT cent too).
# The destruction point is NEVER sent to a client before it has happened; cash outs use the SERVER clock (the page only displays).
# Auto cash out pays its target if the car reaches it (also when it is destroyed exactly there). At 10.00x every running bet is paid 10.00x.
HZ_KEY = 'hazard'
HZ_BET_SEC = 10.0
HZ_READY_SEC = 3.4
HZ_RUN_SEC = 40.0
HZ_MAX = 10.0
HZ_MIN_CASH = 1.01
HZ_RESULT_CRASH = 5.6
HZ_RESULT_FINISH = 8.2
HZ_CLOSE_MARGIN = 0.8              # bets are refused in the last 0.8 s of the betting window (network delay)
HZ_IDLE_RESTART = 120.0            # if nobody asked for this long, a new round starts "now" instead of continuing the old chain
HZ_NO_BASE = 89_800_000            # only keeps the displayed "Round #" short
HZ_SIDES = ('red', 'blue')
HZ_HISTORY = 14


def _hz_init():
    c = db(); q = c.cursor()
    q.execute('''CREATE TABLE IF NOT EXISTS live_hazard_rounds(round_no INTEGER PRIMARY KEY, start_at REAL NOT NULL,
        edge REAL NOT NULL, crash REAL NOT NULL, run_len REAL NOT NULL, end_at REAL NOT NULL)''')
    q.execute('''CREATE TABLE IF NOT EXISTS live_hazard_bets(id INTEGER PRIMARY KEY AUTOINCREMENT, round_no INTEGER NOT NULL,
        user_id INTEGER NOT NULL, side TEXT NOT NULL, stake REAL NOT NULL, auto REAL, status TEXT NOT NULL DEFAULT 'PENDING',
        mult REAL, payout REAL, created_at TEXT NOT NULL, settled_at TEXT)''')
    q.execute('CREATE UNIQUE INDEX IF NOT EXISTS ux_live_hazard_bet ON live_hazard_bets(round_no,user_id,side)')
    q.execute('CREATE INDEX IF NOT EXISTS idx_live_hazard_pending ON live_hazard_bets(status,round_no)')
    q.execute('CREATE INDEX IF NOT EXISTS idx_live_hazard_user ON live_hazard_bets(user_id,round_no)')
    q.execute("INSERT OR IGNORE INTO cabinet_game_settings(game_key,house_edge,wheel_prizes,updated_at) VALUES(?,?,?,?)", (HZ_KEY, DEFAULT_ALL_HOUSE_EDGE, None, _now()))
    # one-time: the design's own bet limits (10 .. 5,000 ETB); the admin edits them freely afterwards
    q.execute("CREATE TABLE IF NOT EXISTS platform_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)")
    q.execute("SELECT 1 FROM platform_settings WHERE key='hazard_limits_v1'")
    if not q.fetchone():
        q.execute("UPDATE cabinet_game_settings SET min_stake=10, max_stake=5000 WHERE game_key=?", (HZ_KEY,))
        q.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('hazard_limits_v1','1',?)", (_now(),))
    c.commit(); c.close()


_hz_init()


# ----------------------------------------------------------------------------------------------------- the maths
def _hz_crash(round_no, edge):
    """Where the car is destroyed (2 decimals, 1.00 .. 10.00; 10.00 means it reaches the finish)."""
    h = _live_seed(HZ_KEY, round_no)
    u = int(h[:13], 16) / float(16 ** 13)                       # [0,1)
    return min(HZ_MAX, max(1.0, _cr_floor2((1.0 - float(edge)) / (1.0 - u))))


def _hz_run_len(c2):
    """Seconds the car is driven: until it is destroyed, or the full 40 s when it finishes."""
    if c2 >= HZ_MAX: return HZ_RUN_SEC
    if c2 <= 1.0: return 0.0
    return HZ_RUN_SEC * math.log10(c2)


def _hz_mult_at(run_el):
    """The multiplier shown after `run_el` seconds of running (same formula as the screen)."""
    if run_el <= 0: return 1.0
    return min(HZ_MAX, _cr_floor2(10.0 ** (min(run_el, HZ_RUN_SEC) / HZ_RUN_SEC)))


def _hz_money(stake, mult):
    """stake x multiplier in whole cents, rounded DOWN (the screen counts it the same way), capped per round."""
    cents = (int(round(float(stake) * 100)) * int(round(float(mult) * 100))) // 100
    return round(min(MAX_ROUND_PAYOUT_ETB, cents / 100.0), 2)


# ----------------------------------------------------------------------------------------------------- rounds
_HZ_CACHE = {}                   # round_no -> round dict (rounds never change once written)
_HZ_NOW = {'row': None}
_HZ_SETTLE = {'t': 0.0}


def _hz_dict(r):
    return {'round_no': int(r['round_no']), 'start': float(r['start_at']), 'edge': float(r['edge']),
            'crash': float(r['crash']), 'run_len': float(r['run_len']), 'end': float(r['end_at'])}


def _hz_get(round_no):
    d = _HZ_CACHE.get(round_no)
    if d: return d
    c = db(); q = c.cursor(); q.execute('SELECT * FROM live_hazard_rounds WHERE round_no=?', (round_no,)); r = q.fetchone(); c.close()
    if not r: return None
    d = _hz_dict(r)
    if len(_HZ_CACHE) > 80: _HZ_CACHE.clear()
    _HZ_CACHE[round_no] = d
    return d


def _hz_latest():
    c = db(); q = c.cursor(); q.execute('SELECT * FROM live_hazard_rounds ORDER BY round_no DESC LIMIT 1'); r = q.fetchone(); c.close()
    return _hz_dict(r) if r else None


def _hz_open_next(prev, now, edge):
    if prev is None:
        no = int(now) // 20; start = now
    else:
        no = prev['round_no'] + 1
        start = prev['end'] if (now - prev['end']) < HZ_IDLE_RESTART else now
    c2 = _hz_crash(no, edge); run_len = _hz_run_len(c2)
    end = start + HZ_BET_SEC + HZ_READY_SEC + run_len + (HZ_RESULT_FINISH if c2 >= HZ_MAX else HZ_RESULT_CRASH)
    c = db(); q = c.cursor()
    q.execute('INSERT OR IGNORE INTO live_hazard_rounds(round_no,start_at,edge,crash,run_len,end_at) VALUES(?,?,?,?,?,?)', (no, start, float(edge), c2, run_len, end))
    c.commit(); c.close()


def _hz_current(now=None):
    """The round that is on right now. When the last round has ended the next one is opened (idempotent: the round number is the primary
    key, so many workers asking at once still produce ONE round)."""
    now = time.time() if now is None else now
    cur = _HZ_NOW['row']
    if cur and cur['start'] <= now < cur['end']: return cur
    edge = None; last = None
    for _ in range(14):
        last = _hz_latest()
        if last is not None and now < last['end']:
            _HZ_NOW['row'] = last; return last
        if edge is None: edge = _cabinet_limits(HZ_KEY)[3]
        _hz_open_next(last, now, edge)
    last = _hz_latest(); _HZ_NOW['row'] = last
    return last


def _hz_phase(rd, now):
    """('BETTING'|'READY'|'RUN'|'RESULT', seconds since the round opened)."""
    el = now - rd['start']
    if el < HZ_BET_SEC: return 'BETTING', el
    if el < HZ_BET_SEC + HZ_READY_SEC: return 'READY', el
    if el - HZ_BET_SEC - HZ_READY_SEC < rd['run_len']: return 'RUN', el
    return 'RESULT', el


def _hz_run_el(rd, now):
    return now - rd['start'] - HZ_BET_SEC - HZ_READY_SEC


def _hz_limits():
    enabled, mn, mx, edge = _cabinet_limits(HZ_KEY)
    return bool(enabled), mn, mx, edge


# ----------------------------------------------------------------------------------------------------- settlement
def _hz_credit(q, bet_id, user_id, side, stake, mult, payout, now, rd):
    if payout:
        q.execute('UPDATE users SET balance=balance+? WHERE user_id=?', (payout, user_id))
        q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (user_id, payout, f'game_{HZ_KEY}_live_payout', now))
    _platform_record(q, 'game_house_result', round(float(stake) - payout, 2), f'livehazard:{bet_id}', 'live hazard settlement', now)
    out = {'round_no': rd['round_no'] - HZ_NO_BASE, 'side': side, 'crash': rd['crash'], 'multiplier': mult, 'payout': payout, 'live': True}
    q.execute('INSERT INTO game_history(user_id,game_key,stake,payout,status,outcome_json,created_at) VALUES(?,?,?,?,?,?,?)',
              (user_id, HZ_KEY, stake, payout, 'WON' if payout > float(stake) else 'LOST', json.dumps(out, separators=(',', ':')), now))


def _hz_pay(r, rd, mult):
    """Settle ONE pending bet at `mult` (0 = lost). Idempotent (status guard), safe from many workers. Returns the payout or None."""
    payout = _hz_money(r['stake'], mult) if mult > 0 else 0.0
    st = 'WON' if mult > 0 else 'LOST'; now = _now(); c = db(); q = c.cursor()
    try:
        q.execute('BEGIN IMMEDIATE')
        q.execute("UPDATE live_hazard_bets SET status=?,mult=?,payout=?,settled_at=? WHERE id=? AND status='PENDING'", (st, float(mult), payout, now, r['id']))
        if q.rowcount != 1: c.rollback(); c.close(); return None
        _hz_credit(q, r['id'], r['user_id'], r['side'], r['stake'], float(mult), payout, now, rd)
        c.commit(); c.close()
        return payout
    except Exception:
        try: c.rollback(); c.close()
        except Exception: pass
        logger.warning('live hazard settle failed bet=%s', r['id'], exc_info=True)
        return None


def _hz_settle(force=False):
    """Pay every pending bet whose outcome is now decided: auto cash-outs the car has reached, and (when the run is over) the rest
    (lost, or paid 10.00x if the car reached the finish)."""
    now = time.time()
    if not force and now - _HZ_SETTLE['t'] < 0.3: return 0
    _HZ_SETTLE['t'] = now
    c = db(); q = c.cursor()
    q.execute("SELECT DISTINCT round_no FROM live_hazard_bets WHERE status='PENDING' ORDER BY round_no LIMIT 40")
    rounds = [r[0] for r in q.fetchall()]; c.close(); n = 0
    for rno in rounds:
        rd = _hz_get(rno)
        if rd is None: logger.warning('live hazard: pending bets of unknown round %s', rno); continue
        run_el = _hz_run_el(rd, now)
        if run_el < 0: continue                                   # betting or countdown: nothing is decided yet
        over = run_el >= rd['run_len']; c2 = rd['crash']
        reach = c2 if over else min(_hz_mult_at(run_el), c2)      # the highest multiplier the car has reached so far
        c = db(); q = c.cursor()
        q.execute("SELECT * FROM live_hazard_bets WHERE round_no=? AND status='PENDING' ORDER BY id LIMIT 1000", (rno,)); rows = q.fetchall(); c.close()
        for r in rows:
            a = r['auto']
            if a is not None and HZ_MIN_CASH - 1e-9 <= float(a) <= reach + 1e-9: mult = float(a)
            elif over: mult = HZ_MAX if c2 >= HZ_MAX else 0.0
            else: continue
            if _hz_pay(r, rd, mult) is not None: n += 1
    return n


def _hz_prune():
    """Rounds older than 14 days with nothing pending are deleted (the bets and game_history keep the money record)."""
    c = db(); q = c.cursor()
    q.execute("DELETE FROM live_hazard_rounds WHERE end_at < ? AND round_no NOT IN (SELECT round_no FROM live_hazard_bets WHERE status='PENDING')", (time.time() - 14 * 86400,))
    c.commit(); c.close()


def _hz_settler_loop():
    tick = 0
    while True:
        time.sleep(1); tick += 1
        try:
            _hz_current(); _hz_settle(force=True)
            if tick % 3600 == 0: _hz_prune()
        except Exception:
            logger.warning('live hazard settler', exc_info=True)


try:
    import threading as _hzth
    _hzth.Thread(target=_hz_settler_loop, daemon=True, name='live-hazard-settler').start()
except Exception:
    logger.warning('live hazard settler thread not started', exc_info=True)


# ----------------------------------------------------------------------------------------------------- endpoints
def _hz_pubbet(r):
    return {'id': int(r['id']), 'round_no': int(r['round_no']) - HZ_NO_BASE, 'side': r['side'], 'stake': float(r['stake']),
            'auto': (float(r['auto']) if r['auto'] is not None else None), 'status': r['status'],
            'mult': (float(r['mult']) if r['mult'] is not None else None), 'payout': float(r['payout'] or 0)}


@app.route('/api/live/hazard/state')
@require_telegram_auth
@rate_limit(max_calls=90, window_seconds=10)
def live_hazard_state():
    try: _hz_settle()
    except Exception: logger.warning('live hazard settle (state) deferred', exc_info=True)
    now = time.time(); rd = _hz_current(now); ph, el = _hz_phase(rd, now)
    enabled, mn, mx, edge = _hz_limits()
    uid = g.tg_user['id']; rno = rd['round_no']
    result = None
    if ph == 'RESULT':                                              # the destruction point is revealed only after it has happened
        fin = rd['crash'] >= HZ_MAX
        result = {'state': 'finished' if fin else 'crashed', 'multiplier': HZ_MAX if fin else rd['crash'], 't': rd['run_len'], 'next_start': rd['end']}
    c = db(); q = c.cursor()
    q.execute('SELECT * FROM live_hazard_bets WHERE user_id=? AND round_no>=? ORDER BY round_no DESC, id', (uid, rno - 1)); mine = q.fetchall()
    q.execute('SELECT * FROM live_hazard_bets WHERE user_id=? ORDER BY id DESC LIMIT 20', (uid,)); recent = q.fetchall()
    q.execute('SELECT COALESCE(SUM(stake),0) FROM live_hazard_bets WHERE user_id=?', (uid,)); total = float(q.fetchone()[0] or 0)
    q.execute('SELECT balance FROM users WHERE user_id=?', (uid,)); b = q.fetchone(); balance = float(b[0] or 0) if b else 0.0
    q.execute('SELECT COUNT(DISTINCT user_id),COALESCE(SUM(stake),0) FROM live_hazard_bets WHERE round_no=?', (rno,)); pc = q.fetchone()
    q.execute('SELECT * FROM live_hazard_rounds WHERE round_no<=? ORDER BY round_no DESC LIMIT ?', (rno, HZ_HISTORY)); rounds = [_hz_dict(r) for r in q.fetchall()]
    done = [r for r in rounds if now - r['start'] - HZ_BET_SEC - HZ_READY_SEC >= r['run_len']]     # only rounds whose car is already over
    mine_by_round = {}
    if done:
        q.execute("SELECT round_no,COALESCE(SUM(stake),0),COALESCE(SUM(payout),0),COUNT(*) FROM live_hazard_bets WHERE user_id=? AND round_no BETWEEN ? AND ? AND status!='PENDING' GROUP BY round_no",
                  (uid, done[-1]['round_no'], done[0]['round_no']))
        for r in q.fetchall(): mine_by_round[int(r[0])] = (float(r[1]), float(r[2]), int(r[3]))
    c.close()
    history = []
    for r in done:
        s = mine_by_round.get(r['round_no'])
        history.append({'round_no': r['round_no'] - HZ_NO_BASE, 'multiplier': (HZ_MAX if r['crash'] >= HZ_MAX else r['crash']),
                        'finished': r['crash'] >= HZ_MAX, 'you': (None if not s or not s[2] else ('win' if s[1] > s[0] + 1e-9 else 'lose'))})
    seed = _live_seed(HZ_KEY, rno)
    return jsonify({'ok': True, 'game': HZ_KEY, 'round_no': rno - HZ_NO_BASE, 'phase': ph, 'server_time': now, 'start': rd['start'],
                    'bet_sec': HZ_BET_SEC, 'ready_sec': HZ_READY_SEC, 'run_sec': HZ_RUN_SEC, 'max_mult': HZ_MAX, 'min_cash': HZ_MIN_CASH,
                    'multiplier': (_hz_mult_at(_hz_run_el(rd, now)) if ph == 'RUN' else None), 'result': result,
                    'commit': hashlib.sha256(seed.encode()).hexdigest(), 'last_seed': _live_seed(HZ_KEY, rno - 1),
                    'players': pc[0], 'total_staked': round(float(pc[1]), 2), 'balance': round(balance, 2), 'total_bets': round(total, 2),
                    'my': [_hz_pubbet(r) for r in mine], 'recent': [_hz_pubbet(r) for r in recent], 'history': history,
                    'min_stake': mn, 'max_stake': mx, 'enabled': enabled})


@app.route('/api/live/hazard/bet', methods=['POST'])
@require_telegram_auth
@require_fresh_auth
@rate_limit(max_calls=20, window_seconds=10)
def live_hazard_bet():
    b = request.get_json(silent=True) or {}
    side = b.get('side')
    if side not in HZ_SIDES: return jsonify({'error': 'bad side'}), 400
    if isinstance(b.get('stake'), bool): return jsonify({'error': 'bad stake'}), 400
    try: stake = round(float(b.get('stake')), 2)
    except Exception: return jsonify({'error': 'bad stake'}), 400
    if not math.isfinite(stake) or stake <= 0: return jsonify({'error': 'bad stake'}), 400
    auto = b.get('auto')
    if auto is not None:
        if isinstance(auto, bool): return jsonify({'error': 'bad auto cash-out'}), 400
        try: auto = round(float(auto), 2)
        except Exception: return jsonify({'error': 'bad auto cash-out'}), 400
        if not math.isfinite(auto) or not (HZ_MIN_CASH <= auto <= HZ_MAX): return jsonify({'error': f'auto cash-out must be between {HZ_MIN_CASH:.2f} and {HZ_MAX:.2f}'}), 400
    enabled, mn, mx, edge = _hz_limits()
    if not enabled: return jsonify({'error': 'Hazard Arena is currently disabled'}), 403
    if not (mn <= stake <= mx): return jsonify({'error': f'stake must be between {mn:.2f} and {mx:.2f}'}), 400
    rd = _hz_current(); uid = g.tg_user['id']; now = _now(); c = db(); q = c.cursor()
    try:
        q.execute('BEGIN IMMEDIATE')
        el = time.time() - rd['start']                           # measured AFTER the lock: a slow lock can never let a late bet in
        if el >= HZ_BET_SEC - HZ_CLOSE_MARGIN:
            c.rollback(); c.close(); return jsonify({'error': 'betting is closed for this round - bet on the next one', 'code': 'CLOSED'}), 409
        q.execute('SELECT 1 FROM live_hazard_bets WHERE round_no=? AND user_id=? AND side=?', (rd['round_no'], uid, side))
        if q.fetchone(): c.rollback(); c.close(); return jsonify({'error': f'you already have a {side} bet on this round', 'code': 'DUPLICATE'}), 409
        if PLATFORM_BANKROLL_ETB > 0:
            q.execute("SELECT COALESCE(SUM(stake),0) FROM live_hazard_bets WHERE status='PENDING'"); open_stake = float(q.fetchone()[0] or 0)
            if min(MAX_ROUND_PAYOUT_ETB, (open_stake + stake) * HZ_MAX) > PLATFORM_BANKROLL_ETB * BANKROLL_EXPOSURE_PCT:
                c.rollback(); c.close(); return jsonify({'error': 'table limit reached, please try again shortly'}), 503
        q.execute('UPDATE users SET balance=balance-? WHERE user_id=? AND balance>=?', (stake, uid, stake))
        if q.rowcount != 1: c.rollback(); c.close(); return jsonify({'error': 'insufficient balance'}), 400
        q.execute('INSERT INTO transactions(user_id,amount,transaction_type,created_at) VALUES(?,?,?,?)', (uid, -stake, f'game_{HZ_KEY}_live_stake', now))
        q.execute('INSERT INTO live_hazard_bets(round_no,user_id,side,stake,auto,created_at) VALUES(?,?,?,?,?,?)', (rd['round_no'], uid, side, stake, auto, now))
        bet_id = q.lastrowid
        q.execute('SELECT balance FROM users WHERE user_id=?', (uid,)); balance = float(q.fetchone()[0] or 0)
        c.commit(); c.close()
    except Exception:
        try: c.rollback(); c.close()
        except Exception: pass
        raise
    return jsonify({'ok': True, 'id': bet_id, 'round_no': rd['round_no'] - HZ_NO_BASE, 'side': side, 'stake': stake, 'auto': auto, 'balance': round(balance, 2)})


@app.route('/api/live/hazard/cashout', methods=['POST'])
@require_telegram_auth
@rate_limit(max_calls=30, window_seconds=10)
def live_hazard_cashout():
    side = (request.get_json(silent=True) or {}).get('side')
    if side not in HZ_SIDES: return jsonify({'error': 'bad side'}), 400
    rd = _hz_current(); uid = g.tg_user['id']; c = db(); q = c.cursor()
    try:
        q.execute('BEGIN IMMEDIATE')
        run_el = _hz_run_el(rd, time.time())                     # the SERVER clock, measured after the lock
        if run_el < 0:
            c.rollback(); c.close(); return jsonify({'error': 'the run has not started yet', 'code': 'EARLY'}), 409
        if run_el >= rd['run_len']:
            c.rollback(); c.close(); return jsonify({'error': 'too late - the run is over', 'code': 'LATE'}), 409
        mult = _hz_mult_at(run_el)
        if mult < HZ_MIN_CASH - 1e-9:
            c.rollback(); c.close(); return jsonify({'error': f'cash out opens at {HZ_MIN_CASH:.2f}x', 'code': 'EARLY'}), 409
        q.execute("SELECT * FROM live_hazard_bets WHERE round_no=? AND user_id=? AND side=? AND status='PENDING'", (rd['round_no'], uid, side)); r = q.fetchone()
        if not r:
            c.rollback(); c.close(); return jsonify({'error': 'no running bet on this colour', 'code': 'NO_BET'}), 404
        if r['auto'] is not None and float(r['auto']) <= mult + 1e-9: mult = float(r['auto'])      # the auto target was already reached
        payout = _hz_money(r['stake'], mult); now = _now()
        q.execute("UPDATE live_hazard_bets SET status='WON',mult=?,payout=?,settled_at=? WHERE id=? AND status='PENDING'", (mult, payout, now, r['id']))
        if q.rowcount != 1: c.rollback(); c.close(); return jsonify({'error': 'already settled', 'code': 'DONE'}), 409
        _hz_credit(q, r['id'], uid, side, r['stake'], mult, payout, now, rd)
        q.execute('SELECT balance FROM users WHERE user_id=?', (uid,)); balance = float(q.fetchone()[0] or 0)
        c.commit(); c.close()
    except Exception:
        try: c.rollback(); c.close()
        except Exception: pass
        raise
    return jsonify({'ok': True, 'id': int(r['id']), 'side': side, 'multiplier': mult, 'payout': payout, 'balance': round(balance, 2)})
