"""Places that lie side by side without order and without gaps, and the cells round them."""
import numpy as np
from scipy.spatial import Voronoi


def relaxed(count, wide, deep, rng, rounds=60, fixed=()):
    """So many places in a box [-wide, wide] x [-deep, deep], pushed apart until they lie evenly. `fixed` ones stay."""
    fixed = np.array(fixed, float).reshape(-1, 2)
    free = rng.uniform([-wide, -deep], [wide, deep], (count - len(fixed), 2))
    places = np.vstack([fixed, free])
    for _ in range(rounds):
        cells = cells_of(places, wide, deep)
        for nth in range(len(fixed), count):
            corners = cells[nth]
            places[nth] = middle_of(corners)
    return places


def middle_of(corners):
    x, y = corners[:, 0], corners[:, 1]
    x1, y1 = np.roll(x, -1), np.roll(y, -1)
    cross = x * y1 - x1 * y
    area = cross.sum() / 2
    if abs(area) < 1e-12:
        return corners.mean(axis=0)
    return np.array([((x + x1) * cross).sum(), ((y + y1) * cross).sum()]) / (6 * area)


def cells_of(places, wide, deep):
    """The cell round each place, cut off at the sides of the box. Each is a ring of corners, leftward round."""
    mirrored = [places]
    for axis, far in ((0, wide), (1, deep)):
        for side in (-1, 1):
            other = places.copy()
            other[:, axis] = 2 * side * far - other[:, axis]
            mirrored.append(other)
    whole = Voronoi(np.vstack(mirrored))
    out = []
    for nth in range(len(places)):
        region = whole.regions[whole.point_region[nth]]
        corners = whole.vertices[region]
        turn = np.arctan2(corners[:, 1] - places[nth][1], corners[:, 0] - places[nth][0])
        out.append(corners[np.argsort(turn)])
    return out


def drawn_in(corners, by):
    """The same ring, smaller all round by about so much. Its sides stay side by side with those of the ring."""
    middle = middle_of(corners)
    far = np.sqrt(area_of(corners) / np.pi)
    return middle + (corners - middle) * max(1 - by / far, 0.2)


def area_of(corners):
    x, y = corners[:, 0], corners[:, 1]
    return abs((x * np.roll(y, -1) - np.roll(x, -1) * y).sum()) / 2


def without_short_sides(corners, least):
    """A ring of corners where no two lie closer than this."""
    kept = [corners[0]]
    for corner in corners[1:]:
        if np.linalg.norm(corner - kept[-1]) >= least:
            kept.append(corner)
    if len(kept) > 3 and np.linalg.norm(kept[0] - kept[-1]) < least:
        kept.pop()
    return np.array(kept)
