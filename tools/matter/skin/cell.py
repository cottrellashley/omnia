"""One dead cell of the horny layer among others, with part of its lid taken off."""
import math
import numpy as np
from sample import Look, Piece, UM

LID = [Look(one, rough=0.44, glow=0.02, look="wrinkled", wide=5.5e-6) for one in ("#dcab8c", "#d29f80", "#e2b698")]
INSIDE = Look("#cf9a76", rough=0.62, glow=0.02, look="stranded", wide=1.1e-7)
RIVET = Look("#a9694f", rough=0.5, look="soft", wide=0.5e-6)


def outline(seed, wide, corners=12):
    """The outline of a flat cell: a rounded shape with few corners."""
    rng = np.random.default_rng(seed)
    turns = np.linspace(0, 2 * math.pi, corners, endpoint=False) + rng.uniform(-0.09, 0.09, corners)
    # Nearly a hexagon with worn corners.
    far = 0.5 * wide * (1 + 0.055 * np.cos(6 * turns + rng.uniform(0, 1.2))) * rng.uniform(0.97, 1.03, corners)
    return np.stack([far * np.cos(turns), far * np.sin(turns)], axis=1)


def plate(ring, low, high, slope):
    """A flat body whose rim slopes toward its edge."""
    middle = ring.mean(axis=0)
    inner = middle + (ring - middle) * slope
    half = 0.5 * (low + high)
    return [(*one, low) for one in inner] + [(*one, half) for one in ring] + [(*one, high) for one in inner]


def clipped(ring, normal, limit):
    """The part of an outline that lies on one side of a line."""
    out = []
    for nth, one in enumerate(ring):
        after = ring[(nth + 1) % len(ring)]
        a, b = one @ normal - limit, after @ normal - limit
        if a <= 0:
            out.append(one)
        if a * b < 0:
            out.append(one + (after - one) * (a / (a - b)))
    return np.array(out)


def ahead(way, a, b):
    """How far one goes along `way` from the middle, up to the line through two corners."""
    side = b - a
    over = way[0] * side[1] - way[1] * side[0]
    return (a[0] * side[1] - a[1] * side[0]) / over if abs(over) > 1e-9 else -1.0


def cell():
    """The pieces, and the place on the open part where the way goes on."""
    pieces = []
    ring = outline(3, 30.0)
    inside = Piece("threads in the cell", UM).solid(plate(ring, -0.27, 0.20, 0.985), INSIDE)
    inside.place((0, 0, 0), about=(0, 0, 1), by=38)
    pieces.append(inside)
    lid = Piece("its lid", UM)
    turned = np.array([[math.cos(math.radians(38)), -math.sin(math.radians(38))], [math.sin(math.radians(38)), math.cos(math.radians(38))]])
    whole = ring @ turned.T
    for normal, limit, high in ((np.array([0.10, -0.995]), -0.6, 0.31), (np.array([0.62, -0.785]), 6.6, 0.27)):
        cut = clipped(whole, normal, limit)
        lid.solid(plate(cut, 0.19, high, 0.992), LID[0])
        break
    pieces.append(lid)
    # Others lie beside it, over its rim and under it.
    rng = np.random.default_rng(8)
    # The first ring of them lies in the order of a roof: some reach over the rim of this one, and most lie under it.
    apart = 25.5
    others = []
    for nth in range(6):
        turn = math.radians(62 * nth + 14)
        others.append((apart * math.cos(turn), apart * math.sin(turn), (0.52, -0.50, 0.50, -0.56, -0.98, -0.46)[nth]))
    for nth in range(12):
        turn = math.radians(30 * nth + 5)
        others.append((1.86 * apart * math.cos(turn), 1.86 * apart * math.sin(turn), (-0.2, -0.95, 0.1, -1.0)[nth % 4]))
    for nth in range(7):
        turn = math.radians(60 * nth + 40)
        far = 0 if nth == 6 else 1.05 * apart
        others.append((far * math.cos(turn) + 4, far * math.sin(turn) - 6, -1.75 - 0.06 * nth))
    for nth, (x, y, z) in enumerate(others):
        tilt = rng.normal(size=2) * 0.7
        about = np.array([tilt[0], tilt[1], 0.0])
        ring = outline(20 + nth, rng.uniform(28, 33))
        piece = Piece(f"another cell {nth + 1}", UM).solid(plate(ring, -0.24, 0.24, 0.975), LID[int(rng.integers(3))])
        piece.place((x, y, z), about=about / np.linalg.norm(about), by=float(np.linalg.norm(tilt)))
        pieces.append(piece)
    # What rivets each to the next has let go here. The stubs of it are left along the rim.
    rivets = Piece("rivets that held the next cell", UM).egg((-0.10, 0, 0), (0.10, 0, 0), 0.115, RIVET)
    for nth in range(230):
        turn = rng.uniform(0, 2 * math.pi)
        far = rng.uniform(0.80, 0.965) if nth % 4 else rng.uniform(0.25, 0.8)
        way = np.array([math.cos(turn), math.sin(turn)])
        # As far as the rim goes that way.
        most = min(long for a, b in zip(whole, np.roll(whole, -1, axis=0)) if (long := ahead(way, a, b)) > 0)
        at = way * most * far
        if at @ np.array([0.10, -0.995]) > -1.4:
            continue
        rivets.place((*at, 0.27), about=(0, 0, 1), by=float(rng.uniform(-90, 90)))
    pieces.append(rivets)
    return pieces, np.array([1.0, -5.2, 0.20])
