"""The threads in the wall of a cotton fibre: three layers of ribbons, each made of many fine crystals of cellulose."""
import math
import numpy as np
from scipy.interpolate import CubicSpline
from sample import Look, Piece, NM

THREAD = 2.1  # Half as thick as one of them is.
STEP = 4.3
WASHES = ("#d9c9a2", "#cbb98e", "#e6dab9", "#bfad84")


def ribbon(name, rng, wide, long):
    """A ribbon of threads, two layers of them. They run along y and sway a little together. Tells where its middle one lies."""
    piece = Piece(name, NM)
    middle = None
    phase, sway = rng.uniform(0, 6.28), rng.uniform(2.0, 4.5)
    for row in range(2):
        for nth in range(wide - row):
            x = (nth - (wide - 1 - row) / 2) * STEP
            z = -row * STEP * 0.866
            own = rng.uniform(0, 6.28)
            start, end = -long / 2 + rng.uniform(-14, 10), long / 2
            places = []
            for y in np.linspace(start, end, 6):
                places.append((x + sway * math.sin(y / 88 + phase) + 0.7 * math.sin(y / 40 + own), y, z + 1.6 * math.sin(y / 71 + 1.3 * phase) + 0.5 * math.cos(y / 37 + own)))
            piece.thread(places, THREAD, Look(WASHES[(nth + row) % 4], rough=0.55))
            if row == 0 and nth == wide // 2:
                middle = CubicSpline([at[1] for at in places], places)
    return piece, middle


def fibrils(slant):
    """Tells the pieces, and where the crystal lies that the way goes on into. All threads slant by so many degrees."""
    rng = np.random.default_rng(31)
    made = [ribbon(f"a ribbon of {word}", rng, count, 560) for word, count in (("nine", 9), ("six", 6), ("eleven", 11))]
    ribbons, middles = zip(*made)
    wide = [9, 6, 11]
    under = Piece("the layers below", NM)
    under.solid([(x, y, z) for x in (-215, 215) for y in (-150, 270) for z in (-34, -14)], Look("#a8966e", rough=0.8, look="stranded", wide=4.3e-9))
    under.place((0, 0, 0), about=(0, 0, 1), by=slant)
    pieces = [under]
    turn = math.radians(slant)
    chosen, least = None, 1e9
    for layer, (z, back, by) in enumerate(((0.0, 150, 0.0), (-10.5, 70, 2.5), (-21.0, 0, -2.0))):
        x = -205 + rng.uniform(0, 10)
        while x < 205:
            nth = int(rng.integers(3))
            half = wide[nth] * STEP / 2
            x += half
            # The upper layers have been taken off in front.
            y = back + rng.uniform(-22, 22)
            at = np.array([x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z + rng.uniform(-1.2, 1.2)])
            whole = slant + by + rng.uniform(-1.2, 1.2)
            ribbons[nth].place(at, about=(0, 0, 1), by=whole)
            if layer == 1 and abs(x) < least:
                a, on = math.radians(whole), middles[nth](-120.0)
                least = abs(x)
                chosen = at + np.array([on[0] * math.cos(a) - on[1] * math.sin(a), on[0] * math.sin(a) + on[1] * math.cos(a), on[2]])
            x += half + rng.uniform(1.0, 7.0)
    # Some have come loose where the layers end.
    loose = Piece("loose threads", NM)
    for nth in range(16):
        layer = nth % 2
        x, front = rng.uniform(-190, 190), (150, 70)[layer] - 280
        z = (0.0, -10.5)[layer]
        far, high, aside = rng.uniform(40, 120), rng.uniform(4, 26), rng.uniform(-30, 30)
        way = [(x, front + 30, z), (x + 0.1 * aside, front - 0.2 * far, z + 0.35 * high), (x + 0.5 * aside, front - 0.65 * far, z + high), (x + aside, front - far, z + 0.8 * high)]
        way = [(a * math.cos(turn) - b * math.sin(turn), a * math.sin(turn) + b * math.cos(turn), c) for a, b, c in way]
        loose.thread(way, THREAD, Look(WASHES[nth % 4], rough=0.55))
    return pieces + list(ribbons) + [loose], chosen
