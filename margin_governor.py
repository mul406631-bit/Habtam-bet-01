"""Central margin governor: keeps the HOUSE'S net margin at (at least) 40% across ALL games.

How it works (honest odds, not rigged rounds)
---------------------------------------------
Every game already derives its pay-table / multipliers from ONE house-edge number that is read through
``platform_controls`` (``global_house_edge``).  The governor sits on that single number:

  * start/floor: games start at ``governor_base_edge`` (default 0.40 -> RTP 60%) and relax back to it.
  * correction : it measures the REAL cumulative result of every game from the ``transactions`` ledger
                 (stakes - refunds = inflow, payouts = outflow).  When the real margin is below target the edge is
                 raised for the next bets (more house edge in the pay-tables) until the margin recovers, then it
                 relaxes back to the floor.  Capped by ``governor_max_edge``.
  * transparent: every change is shown to players (RTP badge + toast, GET /api/house/rtp); the edge the governor chooses is the same one the games publish as RTP (1 - edge), so what the
                 player sees is what is played.  Individual rounds are never overridden after the fact.

Because rounds are random, no system can GUARANTEE 40% in a short window - this converges over volume.  Until
``governor_min_volume`` ETB of inflow exists the floor edge is used.

Settings live in ``platform_settings`` (admin-editable, take effect on the very next bet; read cache <= 15 s).
"""
import time

from platform_controls import _f, _STAKE_SQL, _RETURN_SQL   # noqa: F401  (shared ledger transaction-type filters)

import os as _os
GOV_DEFAULTS = {
    "governor_enabled": _os.getenv("MARGIN_GOVERNOR_DEFAULT", "1"),   # tests of older fixed-edge behaviour set this to 0
    "governor_base_edge": _os.getenv("DEFAULT_HOUSE_EDGE", "0.40"),      # edge games START with (and relax back to); players see RTP = 1 - edge
    "target_margin": "0.40",          # house net margin target (0.40 = house keeps 40%, players get back 60%)
    "governor_min_volume": "500",     # ETB of inflow needed before the live correction starts
    "governor_window_days": "30",     # measure the last N days (0 = all time)
    "governor_gain": "1.5",           # extra edge = shortfall * gain
    "governor_max_edge": "0.60",      # absolute ceiling for the effective edge
}

_REFUND_SQL = ("(transaction_type LIKE 'game\\_%\\_refund' ESCAPE '\\' "
               "OR transaction_type IN ('group_mines_timeout_refund','sports_refund'))")

_CACHE = {"t": 0.0, "key": None, "val": None}
CACHE_SECONDS = 15.0


def ensure_defaults(cur):
    now = time.strftime("%Y-%m-%d %H:%M:%S")
    for k, v in GOV_DEFAULTS.items():
        cur.execute("INSERT OR IGNORE INTO platform_settings(key,value,updated_at) VALUES(?,?,?)", (k, v, now))


def read_settings(cur):
    raw = dict(GOV_DEFAULTS)
    try:
        for r in cur.execute("SELECT key,value FROM platform_settings WHERE key IN (%s)" % ",".join("?" * len(GOV_DEFAULTS)),
                             tuple(GOV_DEFAULTS)).fetchall():
            raw[r[0]] = r[1]
    except Exception:
        pass
    t = min(0.95, max(0.0, _f(raw["target_margin"], 0.40)))
    base = min(0.95, max(0.0, _f(raw["governor_base_edge"], 0.40)))
    return {
        "base_edge": base,
        "enabled": raw["governor_enabled"] == "1",
        "target_margin": t,
        "min_volume": max(0.0, _f(raw["governor_min_volume"], 500.0)),
        "window_days": max(0.0, _f(raw["governor_window_days"], 30.0)),
        "gain": max(0.0, _f(raw["governor_gain"], 1.5)),
        "max_edge": min(0.95, max(t, base, _f(raw["governor_max_edge"], 0.60))),
    }


def ledger_totals(cur, window_days=0.0):
    """-> (inflow, payouts). inflow = stakes net of refunds; payouts = prize money paid out. All games."""
    since = "0000-00-00 00:00:00"
    if window_days:
        since = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(time.time() - window_days * 86400))
    row = cur.execute(
        f"""SELECT
              COALESCE(SUM(CASE WHEN {_STAKE_SQL} THEN -amount ELSE 0 END),0)                       AS staked,
              COALESCE(SUM(CASE WHEN {_REFUND_SQL} THEN amount ELSE 0 END),0)                        AS refunded,
              COALESCE(SUM(CASE WHEN {_RETURN_SQL} AND NOT {_REFUND_SQL} THEN amount ELSE 0 END),0)  AS paid
            FROM transactions WHERE created_at>=?""", (since,)).fetchone()
    staked, refunded, paid = float(row[0]), float(row[1]), float(row[2])
    return max(0.0, staked - refunded), max(0.0, paid)


def status(cur, force=False):
    """Live governor state. Cached ~15 s per process (the ledger SUM is the only expensive part)."""
    s = read_settings(cur)
    key = tuple(sorted(s.items()))
    now = time.time()
    if not force and _CACHE["val"] is not None and _CACHE["key"] == key and now - _CACHE["t"] < CACHE_SECONDS:
        return _CACHE["val"]
    inflow, paid = ledger_totals(cur, s["window_days"])
    margin = (1.0 - paid / inflow) if inflow > 0 else None
    boost = 0.0
    active = False
    if s["enabled"] and margin is not None and inflow >= s["min_volume"] and margin < s["target_margin"]:
        shortfall = s["target_margin"] - margin
        boost = min(s["max_edge"] - s["base_edge"], shortfall * s["gain"])
        active = boost > 0
    floor = s["base_edge"] if s["enabled"] else None
    effective = (min(s["max_edge"], s["base_edge"] + boost)) if s["enabled"] else None
    val = {
        "enabled": s["enabled"], "target_margin": s["target_margin"], "target_rtp": round(1 - s["target_margin"], 6),
        "inflow": round(inflow, 2), "payouts": round(paid, 2), "house_profit": round(inflow - paid, 2),
        "actual_margin": None if margin is None else round(margin, 6),
        "actual_rtp": None if margin is None else round(1 - margin, 6),
        "boost": round(boost, 6), "base_edge": s["base_edge"], "current_rtp": None if effective is None else round(1 - effective, 6), "correcting": active, "floor_edge": floor, "effective_edge": effective,
        "window_days": s["window_days"], "min_volume": s["min_volume"], "max_edge": s["max_edge"],
        "on_target": (margin is not None and margin >= s["target_margin"] - 1e-9),
    }
    _CACHE.update(t=now, key=key, val=val)
    return val


def apply_to_controls(cur, c):
    """Expose the governor state on the typed controls dict. The edge itself is governed PER GAME (see game_edge); the global
    number stays at its configured value (15% start) so a quiet game is never raised because another game is losing."""
    c["governor"] = status(cur)
    return c


# ---------------------------------------------------------------------------------------------------------------------
# PER-GAME governor: every game watches its OWN ledger. If the house margin of that game (over the window) is below the
# target (40%) its edge for the next bets is raised (RTP shown to players drops with it) and relaxes back to the base when the
# game is on target. A game with too little volume stays at the base edge.
# ---------------------------------------------------------------------------------------------------------------------
import re as _re
_GAME_TX = _re.compile(r"^game_(.+?)(?:_rt)?_(stake|payout|refund)$")
_TX_MAP = {"number_guess_bet": ("number", "stake"), "number_guess_win": ("number", "payout"),
           "group_mines_bet": ("bomb", "stake"), "group_mines_win": ("bomb", "payout"),
           "group_mines_timeout_refund": ("bomb", "refund"),
           "sports_bet": ("sports", "stake"), "sports_win": ("sports", "payout"), "sports_refund": ("sports", "refund")}
# sports stays at the platform rake; it is not a casino "game" and is not raised automatically
GOVERNED_EXCLUDE = {"sports"}
_GCACHE = {"t": 0.0, "key": None, "val": None}


def classify(tt):
    """transaction_type -> (game_key, kind) or None. kind: stake | payout | refund."""
    if tt in _TX_MAP:
        return _TX_MAP[tt]
    m = _GAME_TX.match(tt or "")
    return (m.group(1), m.group(2)) if m else None


def _since(days):
    return "0000-00-00 00:00:00" if not days else time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(time.time() - days * 86400))


def per_game_totals(cur, window_days):
    """-> {game_key: {"inflow","paid"}} from the ledger (stakes net of refunds, prizes paid)."""
    out = {}
    for tt, amt in cur.execute("SELECT transaction_type, COALESCE(SUM(amount),0) FROM transactions WHERE created_at>=? GROUP BY transaction_type",
                               (_since(window_days),)).fetchall():
        k = classify(tt)
        if not k:
            continue
        d = out.setdefault(k[0], {"staked": 0.0, "refunded": 0.0, "paid": 0.0})
        if k[1] == "stake":
            d["staked"] += -float(amt)
        elif k[1] == "refund":
            d["refunded"] += float(amt)
        else:
            d["paid"] += float(amt)
    for d in out.values():
        d["inflow"] = max(0.0, d["staked"] - d["refunded"])
    return out


def _game_state(s, d):
    inflow, paid = (d["inflow"], d["paid"]) if d else (0.0, 0.0)
    margin = (1.0 - paid / inflow) if inflow > 0 else None
    boost = 0.0
    if s["enabled"] and margin is not None and inflow >= s["min_volume"] and margin < s["target_margin"]:
        boost = min(s["max_edge"] - s["base_edge"], (s["target_margin"] - margin) * s["gain"])
    return inflow, paid, margin, max(0.0, boost)


def all_games(cur, force=False):
    """{game_key: {inflow, paid, margin, boost, edge}} (cached ~15 s per process)."""
    s = read_settings(cur)
    key = tuple(sorted(s.items()))
    now = time.time()
    if not force and _GCACHE["val"] is not None and _GCACHE["key"] == key and now - _GCACHE["t"] < CACHE_SECONDS:
        return _GCACHE["val"]
    tot = per_game_totals(cur, s["window_days"])
    val = {}
    for k, d in tot.items():
        inflow, paid, margin, boost = _game_state(s, d)
        val[k] = {"inflow": inflow, "paid": paid, "margin": margin, "boost": boost,
                  "edge": min(s["max_edge"], s["base_edge"] + boost)}
    _GCACHE.update(t=now, key=key, val=val)
    return val


def game_edge(cur, key):
    """Governed edge of one game, or None when the governor is off / the game is not governed (use the configured edge)."""
    s = read_settings(cur)
    if not s["enabled"] or key in GOVERNED_EXCLUDE:
        return None
    g = all_games(cur).get(key)
    return g["edge"] if g else s["base_edge"]


def reset_cache():
    _CACHE.update(t=0.0, key=None, val=None)
    _GCACHE.update(t=0.0, key=None, val=None)
