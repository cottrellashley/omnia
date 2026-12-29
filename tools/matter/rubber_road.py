"""The outside of a tyre: a worn piece of its tread, and a crumb that the road is rubbing off it."""
import math
import numpy as np
from sample import MM, UM, Look, Piece, about_from
from scipy.spatial import ConvexHull
from scipy.spatial.transform import Rotation

WASH = "#1d1e20"  # The tyres of the cars in the streets have the same colour.
TREAD = Look(WASH, rough=0.62, look="wrinkled", wide=3.4e-4)
CLOSE = Look(WASH, rough=0.62, look="wrinkled", wide=1.1e-5)
CRUMB = [Look(wash, rough=0.66, look="wrinkled", wide=6.0e-6) for wash in ("#232427", "#292a2d", "#1f2023")]
FAR_CRUMB = [Look(wash, rough=0.7, look="wrinkled", wide=4.0e-5) for wash in ("#26272a", "#2c2d30")]
QUARTZ = Look("#cfc8ba", rough=0.2, clear=0.35, look="glassy")
HEAVY = {"quartz": ("#c9c3b6", 0.24, "glassy"), "feldspar": ("#cbb9a4", 0.4, "milky"), "rock": ("#8b8680", 0.6, "stony"), "brown rock": ("#8f7458", 0.62, "stony")}


def stone(rng, long, wide, high, count=13):
    """The corners of a broken grain."""
    ways = rng.normal(size=(count, 3))
    ways /= np.linalg.norm(ways, axis=1)[:, None]
    corners = ways * np.array([long, wide, high]) * rng.uniform(0.82, 1.1, (count, 1))
    return corners[ConvexHull(corners).vertices]


def grains(rng, scale, wide, digits=None):
    """One piece for each sort of grain, each about 1 across from its middle."""
    out = []
    for name, (wash, rough, look) in HEAVY.items():
        for nth in range(2):
            piece = Piece(f"grains of {name} {nth + 1}", scale)
            piece.solid(stone(rng, *(np.array([1.0, 0.8, 0.62]) * wide)), Look(wash, rough=rough, look=look, wide=wide * scale * 0.9))
            out.append(piece)
    return out


def any_turn(rng):
    return about_from(Rotation.random(random_state=int(rng.integers(2**31))).as_matrix())


def tread():
    """A worn piece of the tread, 5 mm wide, with a slit in it. The pin lies on a crumb on top of it."""
    rng = np.random.default_rng(17)
    high = 0.8
    slit = (-0.95, -0.70)
    left = 0.5 * (slit[0] + 2.45)
    right = 0.5 * (2.45 - slit[1])
    pieces = [
        Piece("the tread", MM).block((right, 1.75, high), 0.05, TREAD, seed=3).place((slit[1] + right, 0, 0)),
        Piece("the tread beyond a slit", MM).block((left, 1.75, high), 0.05, TREAD, seed=8).place((slit[0] - left, 0, 0)),
    ]
    stones = grains(rng, MM, 0.05)
    for _ in range(70):
        x, y = rng.uniform(-2.3, 2.3), rng.uniform(-1.65, 1.65)
        if slit[0] - 0.06 < x < slit[1] + 0.06 or math.hypot(x - 0.35, y + 0.5) < 0.22:
            continue
        size = float(np.clip(rng.lognormal(-0.35, 0.55), 0.25, 2.3))
        about, by = any_turn(rng)
        stones[int(rng.integers(len(stones)))].place((x, y, high - 0.012 * size), about=about, by=by, size=size)
    rolls = []
    for nth in range(4):
        piece = Piece(f"crumbs {nth + 1}", MM)
        roll(piece, rng, 0.055, 0.0135, FAR_CRUMB[nth % 2])
        rolls.append(piece)
    for nth in range(120):
        x, y = rng.uniform(-2.35, 2.35), rng.uniform(-1.68, 1.68)
        if slit[0] - 0.03 < x < slit[1] + 0.03 or math.hypot(x - 0.35, y + 0.5) < 0.16:
            continue
        # They lie across the way in which the tyre rolls.
        rolls[nth % 4].place((x, y, high + 0.006), about=(0, 0, 1), by=float(rng.normal(0, 24)), size=float(np.clip(rng.lognormal(0, 0.45), 0.5, 2.6)))
    return pieces + stones + rolls, np.array([0.35, -0.5, high]), high


def roll(piece, rng, half, radius, look):
    """A crumb: a small roll, thicker here than there."""
    steps = np.linspace(-1, 1, 6)
    phase = rng.uniform(0, 6.28)
    path = [(half * s, 0.28 * half * math.sin(1.9 * s + phase), 0.10 * half * math.cos(2.3 * s + phase)) for s in steps]
    for one, other in zip(path[:-1], path[1:]):
        # Its parts lie over each other, so that it is no chain of beads.
        one, other = np.array(one), np.array(other)
        far = 0.55 * (other - one)
        thick = radius * float(rng.uniform(0.72, 1.12))
        way = (other - one) / np.linalg.norm(other - one)
        piece.egg(one - far - way * thick, other + far + way * thick, thick, look)
    for _ in range(3):
        s = rng.uniform(-0.8, 0.8)
        at = np.array([half * s, 0.28 * half * math.sin(1.9 * s + phase), 0.10 * half * math.cos(2.3 * s + phase)])
        way = rng.normal(size=3) * [1.6, 1, 1]
        way /= np.linalg.norm(way)
        piece.egg(at - way * radius * rng.uniform(0.9, 1.7), at + way * radius * rng.uniform(0.9, 1.7), radius * rng.uniform(0.62, 0.95), look)


def height_of(egg, x, y):
    """How high an egg reaches at a place, from straight above. Below its rim it is nowhere."""
    start, end, radius = egg
    middle, half = 0.5 * (start + end), 0.5 * np.linalg.norm(end - start)
    axis = (end - start) / (2 * half)
    # |along|² / half² + |aside|² / radius² = 1, for a point that is so far up.
    dx, dy = x - middle[0], y - middle[1]
    flat = dx * axis[0] + dy * axis[1]
    stretch = 1 / half**2 - 1 / radius**2
    a = 1 / radius**2 + stretch * axis[2] ** 2
    b = 2 * stretch * flat * axis[2]
    c = (dx * dx + dy * dy) / radius**2 + stretch * flat * flat - 1
    root = b * b - 4 * a * c
    return -np.inf if root < 0 else middle[2] + (-b + math.sqrt(root)) / (2 * a)


def smooth_place(eggs):
    """A place on top of the crumb that lies far from every seam between two of its lumps: (x, y, how high)."""
    best = None
    for x in np.arange(-9, 9.1, 0.5):
        for y in np.arange(-4, 2.1, 0.5):
            owners = set()
            for far in (0.0, 1.2, 2.4):
                for turn in np.linspace(0, 2 * math.pi, 9)[:-1]:
                    owners.add(int(np.argmax([height_of(egg, x + far * math.cos(turn), y + far * math.sin(turn)) for egg in eggs])))
            score = 6 * len(owners) + 0.25 * abs(x) + 0.5 * abs(y + 1)
            if best is None or score < best[0]:
                best = (score, x, y, max(height_of(egg, x, y) for egg in eggs))
    print("the smooth place of the crumb:", best)
    return np.array(best[1:])


def crumb():
    """One crumb, which still hangs on by a few torn shreds, with grains of the road in it."""
    rng = np.random.default_rng(29)
    ground = -12.0
    under = Piece("the tread below it", UM).block((37, 27, 7), 1.0, CLOSE, seed=5).place((0, 0, ground - 7))
    body = Piece("the crumb", UM)
    steps = np.linspace(-1, 1, 9)
    path = [np.array([27 * s, 5.5 * math.sin(1.7 * s + 0.4), 1.6 * math.sin(2.6 * s)]) for s in steps]
    lumps = []
    for nth, (one, other) in enumerate(zip(path[:-1], path[1:])):
        way = (other - one) / np.linalg.norm(other - one)
        thick = 8.2 - 0.42 * nth + float(rng.uniform(-0.4, 0.4))
        lumps.append((one - way * (4.5 + thick), other + way * (4.5 + thick), thick))
        body.egg(*lumps[-1], CRUMB[nth % 3])
    for nth in range(24):
        s = rng.uniform(-0.98, 0.9)
        at = np.array([27 * s, 5.5 * math.sin(1.7 * s + 0.4), 1.6 * math.sin(2.6 * s)])
        way = rng.normal(size=3) * [1.5, 1, 1]
        way /= np.linalg.norm(way)
        side = rng.normal(size=3) * [0.3, 1, 1]
        side /= np.linalg.norm(side)
        thick = 8.0 - 1.8 * (s + 1)
        middle = at + side * thick * rng.uniform(0.25, 0.6)
        lumps.append((middle - way * rng.uniform(3, 7), middle + way * rng.uniform(3, 7), float(rng.uniform(2.4, 5.0))))
        body.egg(*lumps[-1], CRUMB[nth % 3])
    pin = smooth_place(lumps)
    shreds = Piece("shreds that still hold it", UM)
    for nth in range(11):
        s = rng.uniform(-0.85, 0.75)
        at = np.array([27 * s, 5.5 * math.sin(1.7 * s + 0.4), -2.5])
        foot = np.array([at[0] + rng.normal(0, 5), at[1] + rng.choice([-1, 1]) * rng.uniform(5, 13), ground - 0.6])
        half = 0.5 * (at + foot) + np.array([0, 0, -2.0])
        shreds.thread([foot, 0.6 * half + 0.4 * foot, 0.6 * half + 0.4 * at, at], float(rng.uniform(1.1, 2.4)), CRUMB[nth % 3], last=float(rng.uniform(0.7, 1.5)))
    small = Piece("smaller crumbs", UM)
    small.egg((-1.4, 0, 0), (1.4, 0.3, 0.2), 0.8, CRUMB[1])
    small.egg((0.6, -0.4, 0.2), (2.0, 0.7, 0.3), 0.6, CRUMB[2])
    for _ in range(42):
        x, y = rng.uniform(-35, 35), rng.uniform(-25.5, 25.5)
        small.place((x, y, ground + 0.3), about=(0, 0, 1), by=float(rng.uniform(0, 360)), size=float(np.clip(rng.lognormal(0, 0.45), 0.5, 2.4)))
    stones = grains(rng, UM, 2.0)
    held = 0
    for _ in range(46):
        # Most of them were pressed into the roll while it turned.
        s = rng.uniform(-0.95, 0.9)
        around = rng.uniform(-0.6, 2.9)
        thick = 8.2 - 1.8 * (s + 1)
        at = np.array([27 * s, 5.5 * math.sin(1.7 * s + 0.4), 1.6 * math.sin(2.6 * s)]) + (thick + 0.4) * np.array([0, -math.cos(around), math.sin(around)])
        size = float(np.clip(rng.lognormal(-0.25, 0.6), 0.25, 2.6))
        if np.linalg.norm(at - pin) < 4.2 + 2 * size:
            continue
        about, by = any_turn(rng)
        stones[int(rng.integers(len(stones)))].place(at, about=about, by=by, size=size)
        held += 1
    for _ in range(26):
        x, y = rng.uniform(-35, 35), rng.uniform(-25, 25)
        size = float(np.clip(rng.lognormal(-0.3, 0.6), 0.25, 2.2))
        about, by = any_turn(rng)
        stones[int(rng.integers(len(stones)))].place((x, y, ground - 0.2 * size), about=about, by=by, size=size)
    return [under, body, shreds, small] + stones, pin
