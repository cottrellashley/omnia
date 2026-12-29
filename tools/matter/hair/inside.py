"""The inside of a hair: thick threads packed side by side, and the fine ones that each of them is made of."""
import math
import numpy as np
from scipy.spatial import Voronoi
from shapely.geometry import Polygon
from sample import Look, Piece, NM

THICK = [Look(wash, rough=0.55, look="stranded", wide=9.0e-9) for wash in ("#a8764c", "#b58359", "#9a6a43", "#c08f64")]


def shrunk(corners, gap):
    """A polygon with a little less on every side, and with no more than ten corners."""
    small = Polygon(corners).buffer(-gap)
    small = small.simplify(gap * 0.9)
    if small.is_empty or small.geom_type != "Polygon":
        return None
    ring = np.array(small.exterior.coords)[:-1]
    # Rounded a little: each corner becomes two.
    out = []
    for nth, at in enumerate(ring):
        before, after = ring[nth - 1] - at, ring[(nth + 1) % len(ring)] - at
        out += [at + 0.13 * before, at + 0.13 * after]
    return np.array(out) if len(out) <= 28 else ring


def thick_threads():
    """The pieces, and a cut end where the way goes on."""
    rng = np.random.default_rng(17)
    wide, high = 830.0, 330.0
    seeds = []
    while len(seeds) < 60:
        at = np.array([rng.uniform(-wide, wide), rng.uniform(-high, high)])
        if all(np.hypot(*(at - other)) > 128 for other in seeds):
            seeds.append(at)
        elif rng.uniform() < 0.0004:
            break
    seeds = np.array(seeds)
    mirrored = np.vstack([seeds, seeds * [-1, 1] + [2 * wide, 0], seeds * [-1, 1] - [2 * wide, 0], seeds * [1, -1] + [0, 2 * high], seeds * [1, -1] - [0, 2 * high]])
    cells = Voronoi(mirrored)
    pieces = [Piece(f"thick threads {nth + 1}", NM) for nth in range(4)]
    chosen, least = None, 1e9
    fronts = []
    for nth, seed in enumerate(seeds):
        corners = cells.vertices[cells.regions[cells.point_region[nth]]]
        order = np.argsort(np.arctan2(*(corners - corners.mean(axis=0)).T[::-1]))
        ring = shrunk(corners[order], 7.0)
        if ring is None:
            continue
        # Those below reach further to the front.
        front = -620 + 1.05 * (seed[1] + high) + rng.uniform(-70, 70)
        pieces[int(rng.integers(4))].solid([(*(at[:1]), y, at[1]) for y in (front, 860.0) for at in ring], THICK[int(rng.integers(4))])
        fronts.append((seed, front))
        far = np.hypot(seed[0] + 60, (seed[1] - 60) * 1.4)
        if far < least:
            least, chosen = far, np.array([ring[:, 0].mean(), front, ring[:, 1].mean()])
    return pieces, chosen


HALF = 3.75  # Half as thick as a fine thread is.
APART = 9.0
FINE = [Look(wash, rough=0.5, look="wound", wide=1.4e-8) for wash in ("#c08c62", "#b27d55", "#cf9d74", "#a5714b")]
STRANDS = Look("#ecc79c", rough=0.45, look="soft", wide=2.0e-9)
CORE = Look("#7c4c30", rough=0.5, look="soft", wide=2.0e-9)
GLUE = Look("#e0c65a", rough=0.6, look="soft", wide=3.0e-9)


def fine_threads():
    """The pieces, and the end of one of them."""
    rng = np.random.default_rng(29)
    pieces = [Piece(f"fine threads {nth + 1}", NM) for nth in range(6)]
    steps = np.linspace(0, 104, 6)
    for nth, piece in enumerate(pieces):
        phase = rng.uniform(0, 6.28)
        path = [np.array([0.5 * math.sin(s / 17 + phase), s, 0.4 * math.sin(s / 13 + 2 * phase)]) for s in steps]
        piece.thread([at - path[0] for at in path], HALF, FINE[nth % 4])
    frayed = Piece("the finer threads in each", NM)
    for nth in range(8):
        turn = 2 * math.pi * nth / 8
        frayed.rod((2.55 * math.cos(turn), -3.4, 2.55 * math.sin(turn)), (2.55 * math.cos(turn), 2, 2.55 * math.sin(turn)), 0.95, STRANDS)
    core = Piece("the core of each", NM).rod((0, -1.6, 0), (0, 2, 0), 1.7, CORE)
    glue = Piece("what holds them together", NM).ball((0, 0, 0), 1.05, GLUE)
    chosen, least = None, 1e9
    row_high = APART * math.sqrt(3) / 2
    for row in range(7):
        z = (row - 3) * row_high
        for column in range(-6, 7):
            x = (column + 0.5 * (row % 2)) * APART
            if abs(x) > 53:
                continue
            front = -46 + 9.5 * row + rng.uniform(-4, 4)
            at = np.array([x + rng.uniform(-0.3, 0.3), front, z + rng.uniform(-0.3, 0.3)])
            pieces[int(rng.integers(6))].place(at)
            frayed.place(at, about=(0, 1, 0), by=float(rng.uniform(-90, 90)))
            core.place(at)
            far = np.hypot(x + 4, 12 * (row - 4))
            if far < least:
                least, chosen = far, at
            # The furrow between two of them, on top of this row.
            for _ in range(5):
                y = rng.uniform(front + 2, front + 14 if row < 6 else 50)
                glue.place((x + 0.5 * APART + rng.uniform(-0.5, 0.5), y, z + 3.2 + rng.uniform(-0.4, 0.4)), size=float(rng.uniform(0.7, 1.2)))
    return [*pieces, frayed, core, glue], chosen
