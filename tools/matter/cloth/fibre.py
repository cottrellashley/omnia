"""One fibre of cotton, cut open in steps: skin, first wall, and the layers of the second wall round a slit."""
import math
import numpy as np
from sample import Look, Piece, UM

# The two rolled edges lie so far beside the middle, and are so thick. Between them it is thinner.
ASIDE, EDGE, WAIST = 6.1, 5.0, 3.7
LIFT = 0.55  # The middles of the edges lie so much higher than that of what is between them.
# How deep each layer begins under the outside, where it is cut, how its threads slant, and how it looks.
LAYERS = [
    ("the skin and the first wall", 0.0, 4.0, 62, "#cdbb93", 0.34, 0.34e-6),
    ("the winding layer", 0.2, -4.5, -34, "#d9c9a4", 0.55, 0.26e-6),
    ("the outside of the second wall", 0.42, -11.5, 22, "#e2d5b6", 0.6, 0.24e-6),
    ("the middle of the second wall", 1.45, -18.5, -21, "#d6c7a5", 0.6, 0.24e-6),
    ("the inside of the second wall", 2.45, -25.5, 22, "#e6dabf", 0.6, 0.24e-6),
]
SLIT = (5.9, 0.42)
BACK = 26.0
FURTHER = 0.36  # Each layer sticks out so much further behind than the one round it, so that no two of them end in one face.


def turned(points, degrees):
    a = math.radians(degrees)
    m = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    return np.array(points, float) @ m.T


def high_at(x, deep):
    """How high the upper side of a layer lies."""
    out = [WAIST - deep] if abs(x) < ASIDE else []
    for side in (-1, 1):
        off = x - side * ASIDE
        if abs(off) < EDGE - deep:
            out.append(LIFT + math.sqrt((EDGE - deep) ** 2 - off * off))
    return max(out)


def frayed(rng):
    """Threads that stand out where a layer has been peeled off, three to choose from."""
    out = []
    for nth in range(3):
        long = (1.5, 2.6, 4.0)[nth]
        piece = Piece(f"loose threads {nth + 1}", UM)
        for strand in range(4):
            aside = (strand - 1.5) * 0.21 + rng.normal() * 0.05
            far = long * rng.uniform(0.6, 1.1)
            bend = rng.normal() * 0.35
            high = rng.uniform(-0.12, 0.35)
            piece.thread([(aside, 0.5, -0.05), (aside + 0.1 * bend, -0.2 * far, 0.03), (aside + 0.5 * bend, -0.6 * far, 0.6 * high), (aside + 1.1 * bend, -far, high)], rng.uniform(0.07, 0.12), Look(rng.choice(["#e4d9bd", "#d3c4a0", "#eee5cd"]), rough=0.6), last=0.05)
        out.append(piece)
    return out


def fibre(slant):
    """`slant` is how far the fibre is turned from y toward x, in degrees. Tells the pieces, and a place on the second wall."""
    pieces = []
    rng = np.random.default_rng(5)
    crest = LIFT + EDGE
    for nth, (name, deep, front, lies, wash, rough, wide) in enumerate(LAYERS):
        back = BACK + nth * FURTHER
        look = Look(wash, rough=rough, look="stranded", wide=wide)
        piece = Piece(name, UM)
        ring = [(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * math.pi, 26, endpoint=False)]
        # Its threads run along the y of the piece, so the piece is laid out turned back, and then turned. Its crest lies at 0.
        for side in (-1, 1):
            corners = [(side * ASIDE + (EDGE - deep) * a, y, (EDGE - deep) * b + LIFT - crest) for y in (front, back) for a, b in ring]
            piece.solid(turned(corners, -lies), look)
        waist = WAIST - deep
        corners = [(x, y, z - crest) for y in (front, back) for x in (-ASIDE, ASIDE) for z in (-waist, waist)]
        piece.solid(turned(corners, -lies), look)
        piece.place((0, 0, crest), about=(0, 0, 1), by=lies - slant)
        pieces.append(piece)
    slit = Piece("the slit where it was hollow", UM)
    front = LAYERS[-1][2]
    dark = Look("#2a2013", rough=0.9)
    slit.solid([(x, y, z) for y in (front - 0.05, front + 1) for x, z in ((-SLIT[0], 0.0), (-SLIT[0] + 1.2, SLIT[1]), (-SLIT[0] + 1.2, -SLIT[1]), (SLIT[0], 0.0), (SLIT[0] - 1.2, SLIT[1]), (SLIT[0] - 1.2, -SLIT[1]))], dark)
    slit.place((0, 0, 0), about=(0, 0, 1), by=-slant)
    pieces.append(slit)
    loose = frayed(rng)
    for (_, deep, front, lies, *_), after in zip(LAYERS[:-1], LAYERS[1:]):
        for x in np.arange(-ASIDE - EDGE + 1.6, ASIDE + EDGE - 1.6, 1.15):
            if rng.random() < 0.3:
                continue
            x = x + rng.uniform(-0.3, 0.3)
            if abs(x) > ASIDE + EDGE - deep - 0.4:
                continue
            at = turned([(x, front, high_at(x, deep) - 0.10)], -slant)[0]
            way = lies if abs(lies) < 60 else 38
            rng.choice(loose).place(at, about=(0, 0, 1), by=way * rng.uniform(0.7, 1.1) - slant, size=rng.uniform(0.7, 1.15))
    name, deep, front, lies, *_ = LAYERS[2]
    at = turned([(1.2, front + 3.0, WAIST - deep)], -slant)[0]
    return pieces + loose, at, lies - slant
