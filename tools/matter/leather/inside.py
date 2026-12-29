"""The inside of leather: bundles woven through each other, and the banded threads that they are made of."""
import math
import numpy as np
from sample import Look, Piece, NM, UM, turn_between

BUNDLES = [Look(wash, rough=0.6, look="stranded", wide=2.2e-7) for wash in ("#8d6344", "#996f50", "#80583b", "#a47b5a")]
THREADS = [Look(wash, rough=0.5, look="banded", wide=6.4e-8) for wash in ("#c39f7c", "#d0ae8c", "#b48f6b")]


def bundle(piece, radius, wave, high, phase, rng, start=-46.0, end=46.0):
    """A flat bundle of fine fibres along y, which wind round each other a little."""
    steps = np.linspace(start, end, 5)
    count = round(2.1 * radius)
    for nth in range(count):
        # They fill an oval, twice as wide as it is high.
        turn, far = 2.4 * nth, math.sqrt((nth + 0.5) / count)
        own, pace = rng.uniform(0, 6.28), rng.uniform(0.035, 0.065)
        path = []
        for y in steps:
            angle = turn + 0.011 * y
            x = 1.25 * radius * far * math.cos(angle) + 0.7 * math.sin(pace * y + own) + wave * math.sin(0.074 * y + phase)
            z = 0.62 * radius * far * math.sin(angle) + 0.5 * math.sin(1.3 * pace * y + 2 * own) + high * math.sin(0.093 * y + 2 * phase)
            path.append((x, y + (rng.uniform(-3, 3) if y in (steps[0], steps[-1]) else 0), z))
        piece.thread(path, float(rng.uniform(1.3, 1.95)), BUNDLES[int(rng.integers(4))])


def bundles():
    """The pieces, and a cut end of a bundle where the way goes on."""
    rng = np.random.default_rng(44)
    pieces = []
    for nth in range(8):
        radius = float(rng.uniform(3.8, 6.6))
        piece = Piece(f"bundles {nth + 1}", UM)
        bundle(piece, radius, rng.uniform(2.5, 5.5), rng.uniform(2.0, 4.5), rng.uniform(0, 6.28), rng)
        for one in range(7):
            # Three ways that cross, and all of them lean.
            way = math.radians((8, 68, -58)[(nth + one) % 3] + rng.uniform(-14, 14))
            lean = math.radians(rng.uniform(-22, 22))
            along = np.array([math.sin(way) * math.cos(lean), math.cos(way) * math.cos(lean), math.sin(lean)])
            about, by = turn_between((0, 1, 0), along)
            piece.place((rng.uniform(-28, 28), rng.uniform(-14, 22), -28 + 46 * (one + rng.uniform(0.1, 0.9)) / 7), about=about, by=by)
        pieces.append(piece)
    # One of them was cut across in front.
    front = Piece("a bundle that was cut", UM)
    bundle(front, 6.4, 0.6, 0.5, 0.4, rng, 0.0, 44.0)
    at = np.array([1.5, -23.0, 19.0])
    front.place(at, about=(0, 0, 1), by=-7)
    pieces.append(front)
    return pieces, at + np.array([0.3, 0.2, 0.4])


def threads():
    """The pieces, and the cut end of a thread."""
    rng = np.random.default_rng(9)
    half = 28.4
    # The way goes on inside of one of them. A knife opens it as the eye comes near, or it would vanish in one picture.
    pieces = [Piece(f"threads {nth + 1}", NM, way="is cut") for nth in range(9)]
    steps = np.linspace(0, 1, 8)
    long = 900.0
    for nth, piece in enumerate(pieces):
        phase = rng.uniform(0, 6.28)
        path = [np.array([rng.uniform(8, 13) * math.sin(4.6 * s + phase), long * s, 7 * math.sin(5.7 * s + 2 * phase)]) for s in steps]
        piece.thread([at - path[0] for at in path], half * float(rng.uniform(0.93, 1.07)), THREADS[nth % 3])
    layers = [(-330, 9), (-255, -14), (-160, 5), (-40, -22)]
    chosen = None
    for nth, (front, slant) in enumerate(layers):
        a = math.radians(slant)
        ahead, aside = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0])
        for column in range(-9, 10):
            foot = aside * (column * 61.5 + rng.uniform(-3, 3))
            start = foot + ahead * ((front - foot[1]) / ahead[1] + rng.uniform(-34, 34))
            start[2] = (nth - 3) * 53.0 + rng.uniform(-4, 4)
            if abs(start[0]) > 350:
                continue
            pieces[int(rng.integers(9))].place(start, about=(0, 0, 1), by=-slant)
            if nth == 2 and (chosen is None or abs(start[0] + 20) < abs(chosen[0] + 20)):
                chosen = start
    return pieces, chosen
