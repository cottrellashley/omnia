"""The way into the hull of a yacht, as far as its fibres of glass: python glass-fibre/make.py <out.yaml>."""
import math
import os
import sys
import numpy as np
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
from words import ABOUT, told
from stone import stone
from sample import MM, UM, Look, Piece, Sample, about_from, matrix_of, turn_between
from told import recipe

WHITE = Look("#dcdad2", rough=0.16, glow=0.07)
RESIN = Look("#b9b38c", rough=0.22, glow=0.12)
STRANDS = [Look(wash, rough=0.34, look="stranded", wide=1.9e-5) for wash in ("#d6e0cf", "#c7d4c1", "#e2e9da")]
HALF, DEEP = 2.5, 1.75
APART = 1.25  # How far two bundles of the weave lie apart.
SWAYS = 0.085
THIN = 0.052  # Half as thick as a strand of a bundle is.


def bundle(piece, rng, phase, upright, start, end):
    """A flat bundle of strands along y or along x, which goes over one other and under the next."""
    places = np.linspace(start, end, 9)
    for nth in range(16):
        aside = (nth % 8 - 3.5) * 0.128 + (0.064 if nth >= 8 else 0) + rng.uniform(-0.012, 0.012)
        up = 0.040 if nth >= 8 else -0.040
        # Toward its edges a bundle is thinner.
        up *= 1 - 0.5 * (aside / 0.55) ** 2
        path = []
        for one, along in enumerate(places):
            high = SWAYS * math.cos(math.pi * along / APART + phase) + up
            off = rng.uniform(-0.02, 0.02) if one in (0, 8) else 0
            path.append((aside + 0.012 * math.sin(2.1 * along + nth), along + off, high) if upright else (along + off, aside + 0.012 * math.sin(2.1 * along + nth), high))
        piece.thread(path, THIN * float(rng.uniform(0.92, 1.06)), STRANDS[(nth + (nth >= 8)) % 3])


def hull():
    """A cut piece of a hull: its white outside, and in front the woven glass that lies under it."""
    rng = np.random.default_rng(3)
    top, white, front = 1.20, 0.24, -0.15
    pieces = [
        Piece("the white outside", MM).block((HALF, 0.5 * (DEEP - front), white), 0.03, WHITE, seed=2, broken=0.05).place((0, 0.5 * (DEEP + front), top - white)),
        Piece("the resin", MM).block((HALF, DEEP, 0.93), 0.02, RESIN, seed=5).place((0, 0, top - 2 * white - 0.93 + 0.02)),
    ]
    layers = [top - 2 * white - 0.02 - 0.43 * nth for nth in range(5)]
    for way, upright in (("along the hull", True), ("across it", False)):
        for turn in range(2):
            piece = Piece(f"bundles {way} {turn + 1}", MM)
            # What runs along y goes up where what runs along x goes down.
            bundle(piece, rng, math.pi * turn + (0 if upright else math.pi), upright, -(DEEP if upright else HALF) - 0.03, (DEEP if upright else HALF) + 0.03)
            far = HALF if upright else DEEP
            for deep, high in enumerate(layers):
                shift = 0.31 * deep % 0.6
                for nth in range(-3, 4):
                    if nth % 2 != turn:
                        continue
                    at = nth * APART + shift
                    if abs(at) > far - 0.5:
                        continue
                    piece.place((at, 0, high) if upright else (0, at, high))
            pieces.append(piece)
    return pieces, top


FIBRE = 4.75  # Half as thick as a fibre is.
GLASS = [Look(wash, rough=0.05, look="glass", wide=wide) for wash, wide in (("#c3e4d8", 1.2e-6), ("#d3ebe1", 1.6e-6), ("#b9dccf", 1.4e-6))]
AMBER = Look("#b3a572", rough=0.2, glow=0.05)
SHREDS = [Look(wash, rough=0.18, glow=0.04) for wash in ("#c4b684", "#b5a671")]
HOLE = Look("#2a2012", rough=0.8)


def fibre(long, sides=24):
    """The corners of a round rod with flat ends, along y from its front end."""
    turns = np.linspace(0, 2 * math.pi, sides + 1)[:-1]
    return [(FIBRE * math.cos(t), y, FIBRE * math.sin(t)) for t in turns for y in (0.0, long)]


def fibres():
    """A corner of one bundle, where it was broken: its fibres stand out of the resin."""
    rng = np.random.default_rng(14)
    wide, deep, high = 41.0, 24.0, 9.5
    pieces = [Piece("the resin between", UM).block((wide, deep, high), 1.2, AMBER, seed=4).place((0, 6, 2.0 - high))]
    kinds = []
    for nth in range(3):
        kinds.append(Piece(f"fibres {nth + 1}", UM).solid(fibre(72.0), GLASS[nth]))
    short = [Piece(f"broken fibres {nth + 1}", UM).solid(fibre(30.0), GLASS[nth]) for nth in range(2)]
    holes = Piece("where a fibre was pulled out", UM)
    holes.solid([(0.98 * x, 0.02 * y, 0.98 * z) for x, y, z in fibre(8.0)], HOLE)
    ends, apart = [], 10.7
    for row in range(3):
        for column in range(-4, 5):
            x = apart * (column + (0.5 if row % 2 else 0)) + rng.uniform(-0.35, 0.35)
            z = 5.4 - 9.3 * row + rng.uniform(-0.35, 0.35)
            if abs(x) > wide - FIBRE:
                continue
            chance = rng.uniform()
            front = -18.0
            if row and chance < 0.14:
                holes.place((x, front - 0.02, z))
                continue
            out = rng.uniform(1.5, 7.5) if chance < 0.6 else rng.uniform(8, 19)
            tilt = rng.normal(0, 1.1)
            kinds[int(rng.integers(3))].place((x, front - out, z), about=(0, 0, 1), by=tilt)
            ends.append((np.array([x, front - out, z]), row))
    # Below them the next bundle runs across.
    for row in range(2):
        for nth in range(5):
            y = -16.0 + 10.4 * nth + (5.2 if row else 0) + rng.uniform(-0.3, 0.3)
            z = -23.6 - 9.2 * row + rng.uniform(-0.3, 0.3)
            x = -wide - rng.uniform(-3, 6)
            kinds[int(rng.integers(3))].place((x, y, z), about=(0, 0, 1), by=-90 + rng.normal(0, 0.7))
            short[int(rng.integers(2))].place((x + 72.6, y, z), about=(0, 0, 1), by=-90)
    pieces += kinds + short
    if holes.copies:
        pieces.append(holes)
    under = Piece("the resin of the next bundle", UM).block((wide - 1, deep, 9.0), 1.2, AMBER, seed=9).place((0, 6, -28.0))
    pieces.append(under)
    # Shreds of resin still stick to the fibres.
    kinds = [Piece(f"shreds of resin {nth + 1}", UM).solid(stone(rng, 1.9, 1.15, 0.42), SHREDS[nth % 2]) for nth in range(4)]
    for _ in range(64):
        at, row = ends[int(rng.integers(len(ends)))]
        turn = rng.uniform(0.15, math.pi - 0.15)
        along = rng.uniform(0.5, 34) if row == 0 else rng.uniform(0.5, 6)
        out = np.array([math.cos(turn), 0, math.sin(turn)])
        # They lie flat on the fibre, each turned its own way.
        about, by = about_from(matrix_of(*turn_between((0, 0, 1), out)) @ matrix_of((0, 0, 1), rng.uniform(0, 360)))
        kinds[int(rng.integers(4))].place(at + FIBRE * out + np.array([0, along, 0]), about=about, by=by, size=float(np.clip(rng.lognormal(-0.35, 0.55), 0.3, 1.8)))
    pieces += kinds
    # The way goes on at the cut end of a fibre in the middle, close to its upper rim.
    first = min((at for at, row in ends if row == 0), key=lambda at: abs(at[0]) + 0.2 * at[1])
    return pieces, first + np.array([0.6, 0.02, 0.62 * FIBRE])


def sample(step, *given, **more):
    return Sample(f"block:matter/glass-fibre/{step}", *given, **told.of(step), **more)


if __name__ == "__main__":
    shell, top = hull()
    broken, crack_at = fibres()
    print("the crack may begin at", np.round(crack_at, 2), "thousandths of a millimetre")
    samples = [
        sample("hull", "A piece of a hull", 3.15e-3, ("#0a0c0e", "#59656c", None), shell, top=top * MM, next=("block:matter/glass-fibre/fibres", np.array([0.02, -DEEP - 0.012, top - 0.5]) * MM)),
        sample("fibres", "The fibres in it", 4.6e-5, ("#0c0d0a", "#5b6058", None), broken),
    ]
    open(sys.argv[1], "w").write(recipe("glass-fibre", "Glass fibre", "hard", "glass-in-hulls", samples, told, ABOUT))
