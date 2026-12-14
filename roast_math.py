"""Chicken Roast (spit design): the chicken turns on the spit and the flame runs along the grill; it stops on one of 5 multiplier
plates (1.5x, 2x, 3x, 5x, 10x of the stake) or the chicken BURNS (no win).

One uniform draw of TOTAL=2000 tickets decides the result (see WEIGHTS). The nominal pay table is multiples of the TOTAL stake and the
nominal RTP is EXACT: sum(weight * multiple) / TOTAL = 1900 / 2000 = 0.95 (see base_rtp()). The server scales every payout by
(1 - edge) / BASE_RTP, so with the default 5 % edge the plates pay exactly what is printed on the artwork; if the admin changes the
edge the paid amounts follow (effective_table(edge) is what the client is told).
"""
from fractions import Fraction

MULT = (1.5, 2.0, 3.0, 5.0, 10.0)                 # plates, left -> right on the grill
WEIGHTS = (352, 191, 110, 64, 34)                 # tickets for each plate (out of TOTAL)
TOTAL = 2000                                      # remaining tickets = burnt chicken
BURNT_TICKETS = TOTAL - sum(WEIGHTS)
# kept for older callers (settings payload / tests): the game has no paylines any more
LINES = []
LINE_COUNT = 0
NAMES = {i: "%gx" % m for i, m in enumerate(MULT)}


def pick(rng):
    """Uniform ticket -> plate index 0..4, or -1 for a burnt chicken. `rng` is a random.Random / SystemRandom."""
    t = rng.randrange(TOTAL)
    for i, w in enumerate(WEIGHTS):
        if t < w:
            return i
        t -= w
    return -1


def multiplier(slot):
    """Nominal payout as a multiple of the TOTAL stake."""
    return MULT[slot] if 0 <= slot < len(MULT) else 0.0


def base_rtp():
    return float(sum(Fraction(w) * Fraction(m).limit_denominator(10) for w, m in zip(WEIGHTS, MULT)) / TOTAL)


def hit_frequency():
    return sum(WEIGHTS) / TOTAL


BASE_RTP = base_rtp()


def effective_table(edge):
    s = max(0.0, min(1.0, 1.0 - float(edge))) / BASE_RTP
    return [{"slot": i, "multiplier": round(m * s, 2), "chance": round(w / TOTAL, 4)} for i, (m, w) in enumerate(zip(MULT, WEIGHTS))]


assert len(MULT) == len(WEIGHTS) == 5 and BURNT_TICKETS > 0
assert abs(BASE_RTP - 0.95) < 1e-12, BASE_RTP
