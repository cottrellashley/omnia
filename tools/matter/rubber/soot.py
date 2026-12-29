"""The soot in rubber: grains that are fused into branched heaps."""
import math
import numpy as np
from sample import NM, Look, Piece, about_from
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

GRAIN = 14.5  # Half as thick as a grain is.
BOX = np.array([325.0, 225.0, 150.0])  # How far the piece reaches from its middle.
SHARE = 0.22
WASHES = ("#3a3d43", "#44474e", "#31343a", "#4c4f56")
SOOT = [Look(wash, rough=0.45, look="wrinkled", wide=1.4e-8) for wash in WASHES]


def heap(rng, count):
    """Grains that were melted together: (place, radius) of each."""
    grains = [(np.zeros(3), GRAIN * rng.uniform(0.9, 1.1))]
    while len(grains) < count:
        # The heap grows mostly at its ends, so it gets branches.
        nth = len(grains) - 1 - int(min(len(grains) - 1, rng.geometric(0.42) - 1))
        at, radius = grains[nth]
        own = GRAIN * float(np.clip(rng.normal(1, 0.13), 0.7, 1.3))
        way = rng.normal(size=3)
        place = at + way / np.linalg.norm(way) * 0.84 * (radius + own)
        if all(np.linalg.norm(place - other) > 0.98 * (its + own) for n, (other, its) in enumerate(grains) if n != nth):
            grains.append((place, own))
    middle = np.mean([at for at, _ in grains], axis=0)
    return [(at - middle, radius) for at, radius in grains]


def soot():
    """The pieces, and the top of a grain where the way goes on."""
    rng = np.random.default_rng(21)
    kinds = [heap(rng, count) for count in (6, 8, 9, 11, 12, 14, 16, 19)]
    pieces = [Piece(f"heaps of soot {nth + 1}", NM) for nth in range(len(kinds))]
    for nth, (piece, kind) in enumerate(zip(pieces, kinds)):
        for one, (at, radius) in enumerate(kind):
            piece.ball(at, radius, SOOT[(nth + one // 3) % 4])
    places, sizes, laid = np.zeros((0, 3)), np.zeros(0), 0.0
    room = 8 * np.prod(BOX)
    tries = 0
    while laid < SHARE * room and tries < 60000:
        tries += 1
        nth = int(rng.integers(len(kinds))) if tries < 20000 else int(rng.integers(3))
        turn = Rotation.random(random_state=int(rng.integers(2**31))).as_matrix()
        middle = rng.uniform(-1, 1, 3) * BOX
        own = np.array([middle + turn @ at for at, _ in kinds[nth]])
        radii = np.array([radius for _, radius in kinds[nth]])
        if np.any(np.abs(own) > BOX + 0.3 * GRAIN):
            continue
        if len(places):
            near = cKDTree(places)
            if any(np.any(np.linalg.norm(places[near.query_ball_point(at, radius + 1.4 * GRAIN)] - at, axis=1) < sizes[near.query_ball_point(at, radius + 1.4 * GRAIN)] + radius + 1.0) for at, radius in zip(own, radii)):
                continue
        places, sizes = np.vstack([places, own]), np.concatenate([sizes, radii])
        laid += float(np.sum(4 / 3 * math.pi * radii**3))
        about, by = about_from(turn)
        pieces[nth].place(middle, about=about, by=by)
    # The way goes on at the top of a grain that nothing hides.
    eye = np.array([0, -math.sqrt(0.5), math.sqrt(0.5)])
    best = None
    for at, radius in zip(places, sizes):
        top = at + np.array([0, 0, radius])
        away = places - top
        toward = away @ eye
        aside = np.linalg.norm(away - np.outer(toward, eye), axis=1)
        if np.any((toward > 1) & (aside < sizes + 6)):
            continue
        # Close to the middle of the front edge.
        score = np.linalg.norm((top - np.array([0, -BOX[1] * 0.75, BOX[2] * 0.7])) / [1.0, 1.0, 1.0])
        if best is None or score < best[0]:
            best = (score, top)
    print("soot:", len(places), "grains in", sum(len(piece.copies) for piece in pieces), "heaps,", round(laid / room, 3), "of the room, tries", tries, "pin", best)
    return pieces, best[1]


if __name__ == "__main__":
    soot()
