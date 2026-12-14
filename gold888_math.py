"""Gold 888: a classic 3-reel, ONE-payline slot (the single visible row).

Every reel is stopped by a uniform random position on the same 32-symbol strip (independent reels). The line pays:
  1. three of a kind (any symbol)            -> PAY3[symbol]
  2. otherwise, Golden 8 on reels 1 and 2     -> PAY_TWO_EIGHTS   (two Golden 8s from the left)
  3. otherwise, exactly two Gold Coins        -> PAY_TWO_COINS    (anywhere on the line)
Rules 2 and 3 can never apply to the same line.

The NOMINAL pay table below has an exact base RTP of 1.0 (checked by `base_rtp()` over all 32^3 stops). The server applies
the disclosed house edge by scaling every payout with (1 - edge) / BASE_RTP (the same scale every cabinet game uses),
so the player is shown and paid `effective_table(edge)`.
"""
from itertools import product
from fractions import Fraction

# strip symbols: E Golden 8, S Blue 7, T Trophy, K Crown, R Ruby, D Diamond, B Champion Ball, C Gold Coin
COUNTS = {"E": 2, "S": 2, "T": 2, "K": 3, "R": 3, "D": 3, "B": 4, "C": 13}


def _build_strip():
    """Deterministic strip: every symbol is spread evenly around the reel (rarest first as tie-break), so equal symbols are rarely adjacent."""
    items = []
    for rank, s in enumerate(sorted(COUNTS, key=lambda k: (COUNTS[k], k))):
        c = COUNTS[s]
        for j in range(c):
            items.append(((j + 0.5) / c, rank, s))
    return [s for _, _, s in sorted(items)]


STRIP = _build_strip()
N = len(STRIP)
NAMES = {"E": "eight", "S": "seven", "T": "trophy", "K": "crown", "R": "gemR", "D": "gemB", "B": "ball", "C": "coin"}
LABELS = {"E": "Golden 8", "S": "Blue 7", "T": "Trophy", "K": "Crown", "R": "Ruby", "D": "Diamond", "B": "Champion Ball", "C": "Gold Coin"}
# nominal multipliers (stake x m)
PAY3 = {"E": 200.0, "S": 100.0, "T": 50.0, "K": 25.0, "R": 15.0, "D": 10.0, "B": 6.0, "C": 4.0}
PAY_TWO_EIGHTS = 1.5
PAY_TWO_COINS = 2.0
BASE_RTP = 1.0


def line(pos):
    """The three symbol letters on the payline for stop positions pos=(p0,p1,p2)."""
    return [STRIP[p % N] for p in pos]


def line_kind(ln):
    if ln[0] == ln[1] == ln[2]: return "three"
    if ln[0] == "E" and ln[1] == "E": return "two_eights"
    if ln.count("C") == 2: return "two_coins"
    return None


def line_multiplier(ln):
    k = line_kind(ln)
    if k == "three": return PAY3[ln[0]]
    if k == "two_eights": return PAY_TWO_EIGHTS
    if k == "two_coins": return PAY_TWO_COINS
    return 0.0


def multiplier(pos):
    return line_multiplier(line(pos))


def base_rtp():
    return sum(multiplier(p) for p in product(range(N), repeat=3)) / N ** 3


def exact_rtp():
    """Same number as base_rtp() but in exact rational arithmetic (no float rounding)."""
    return sum(Fraction(str(multiplier(p))) for p in product(range(N), repeat=3)) / N ** 3


def hit_frequency():
    return sum(1 for p in product(range(N), repeat=3) if multiplier(p) > 0) / N ** 3


def effective_table(edge):
    """What the player is really paid (disclosed house edge already applied)."""
    s = max(0.0, min(1.0, 1.0 - float(edge))) / BASE_RTP
    rows = [{"symbol": NAMES[k], "label": LABELS[k], "kind": "three", "multiplier": round(v * s, 2)}
            for k, v in sorted(PAY3.items(), key=lambda kv: -kv[1])]
    rows.append({"symbol": "eight", "label": LABELS["E"], "kind": "two_eights", "multiplier": round(PAY_TWO_EIGHTS * s, 2)})
    rows.append({"symbol": "coin", "label": LABELS["C"], "kind": "two_coins", "multiplier": round(PAY_TWO_COINS * s, 2)})
    return rows


assert N == 32 and sorted(STRIP) == sorted(sum(([s] * c for s, c in COUNTS.items()), [])), "strip counts"
assert exact_rtp() == 1 and abs(base_rtp() - BASE_RTP) < 1e-12, base_rtp()
