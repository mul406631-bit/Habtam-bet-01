"""Plinko with Risk (low/med/high) and Rows (8/12/16).

Fair binomial ball: every peg is an independent 50/50, so bucket k of `rows` has probability C(rows,k)/2^rows.
`nominal_table` returns multipliers whose probability-weighted mean is EXACTLY 1.0 (a fair game); the server
then applies the disclosed house edge through the same `_apply_cabinet_house_edge` scale every cabinet game
uses (base RTP 1.0 -> scale = 1 - edge). `effective_table(edge)` is what the player is shown and paid.
The legacy 8-row / 9-bucket Plinko is untouched and is still used when no risk/rows are sent.
"""
from math import comb

RISKS = ("low", "med", "high")
ROWS = (8, 12, 16)

# "Pinko" (Tolo Birr's animated 10-row board with 11 multiplier slots). It is the same fair binomial ball (10 independent 50/50 pegs,
# slot k has probability C(10,k)/1024); it is NOT part of RISKS/ROWS (the Risk/Rows selector does not offer it) and is only accepted
# as the pair risk="pinko", rows=10. Raw shape (symmetric, centre .. edge) is normalised so the probability-weighted mean is EXACTLY 1.0;
# the server then scales every payout by (1 - house edge) like every other cabinet game.
PINKO_RISK = "pinko"
PINKO_ROWS = 10
_PINKO_HALF = (0.55, 0.8, 1.3, 3.0, 9.0, 70.0)        # slot 5 (centre) .. slot 10 (edge); slot k mirrors slot 10-k


def is_pinko(risk, rows):
    return risk == PINKO_RISK and rows == PINKO_ROWS

# raw shape = floor + span * x**power, x = distance from the centre bucket (0 centre .. 1 edge).
# A larger power / span concentrates the payout in rare edge buckets (higher variance).
_SHAPE = {"low": (0.55, 6.0, 3.0), "med": (0.25, 24.0, 4.0), "high": (0.10, 160.0, 6.0)}


def probs(rows):
    n = 2 ** rows
    return [comb(rows, k) / n for k in range(rows + 1)]


def _pinko_nominal():
    raw = [_PINKO_HALF[abs(k - PINKO_ROWS // 2)] for k in range(PINKO_ROWS + 1)]
    mean = sum(pi * ri for pi, ri in zip(probs(PINKO_ROWS), raw))
    return [ri / mean for ri in raw]


def nominal_table(risk, rows):
    if is_pinko(risk, rows):
        return _pinko_nominal()
    if risk not in _SHAPE or rows not in ROWS:
        raise ValueError("bad plinko risk/rows")
    floor, span, power = _SHAPE[risk]
    p = probs(rows)
    raw = []
    for k in range(rows + 1):
        x = abs(k - rows / 2) / (rows / 2)
        raw.append(floor + span * x ** power)
    mean = sum(pi * ri for pi, ri in zip(p, raw))
    return [ri / mean for ri in raw]          # sum(p*m) == 1.0


def effective_table(risk, rows, edge):
    s = max(0.0, min(1.0, 1.0 - float(edge)))
    return [round(m * s, 4) for m in nominal_table(risk, rows)]


def expected_rtp(table, rows):
    return sum(pi * mi for pi, mi in zip(probs(rows), table))
