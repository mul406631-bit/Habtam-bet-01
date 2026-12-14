"""Lucky Clover: a classic 3-reel, ONE-payline slot (the single visible row) - the layout of the Lucky Clover design.

Every reel is stopped by a uniform random position on the same 36-symbol strip (independent reels). The line pays:
  1. three of a kind (any symbol)            -> PAY3[symbol]
  2. otherwise, exactly two Clovers (anywhere on the line) -> PAY_TWO_CLOVERS
Rules 1 and 2 can never apply to the same line (three Clovers is rule 1; rule 2 needs exactly two).

The NOMINAL pay table below has an exact base RTP of 1.0 (checked by `exact_rtp()` over all 36^3 stops). The server applies
the disclosed house edge by scaling every payout with (1 - edge) / BASE_RTP (the same scale every cabinet game uses),
so the player is shown and paid `effective_table(edge)`.
"""
from itertools import product
from fractions import Fraction

# strip symbols: C Clover, H Horseshoe, O Gold Coin, G Gift, T Trophy
COUNTS = {"C": 14, "H": 9, "O": 6, "G": 4, "T": 3}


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
NAMES = {"C": "clover", "H": "horseshoe", "O": "coin", "G": "gift", "T": "trophy"}
LABELS = {"C": "Clover", "H": "Horseshoe", "O": "Gold Coin", "G": "Gift", "T": "Trophy"}
# nominal multipliers (stake x m)
PAY3 = {"T": 250.0, "G": 40.0, "O": 12.0, "H": 6.0, "C": 4.0}
PAY_TWO_CLOVERS = 1.5
BASE_RTP = 1.0


def line(pos):
    """The three symbol letters on the payline for stop positions pos=(p0,p1,p2)."""
    return [STRIP[p % N] for p in pos]


def line_kind(ln):
    if ln[0] == ln[1] == ln[2]: return "three"
    if ln.count("C") == 2: return "two_clovers"
    return None


def line_multiplier(ln):
    k = line_kind(ln)
    if k == "three": return PAY3[ln[0]]
    if k == "two_clovers": return PAY_TWO_CLOVERS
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
    rows.append({"symbol": "clover", "label": LABELS["C"], "kind": "two_clovers", "multiplier": round(PAY_TWO_CLOVERS * s, 2)})
    return rows


assert N == 36 and sorted(STRIP) == sorted(sum(([s] * c for s, c in COUNTS.items()), [])), "strip counts"
assert exact_rtp() == 1 and abs(base_rtp() - BASE_RTP) < 1e-12, base_rtp()
