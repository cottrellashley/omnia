"""Finds the piers among the ground of today. A straight strip that stands out into the water is a pier, also where a map calls it land."""
import numpy as np, shapely
from affine import Affine
from rasterio.features import rasterize, shapes
from scipy import ndimage

STEP = 8.0
# How wide a strip may be, how full of its box, how long, and how much of its rim must be water. Wider ones have to be surer.
PASSES = [(112, 0.66, 45, 0.5), (184, 0.74, 90, 0.55)]


def strips(land, west, south, wide, full, long, wet):
    """The strips no wider than `wide` that a raster of land holds, as boxes, with their cells."""
    reach = wide / 2 / STEP
    broad = ndimage.distance_transform_edt(land) > reach
    rest = land & (ndimage.distance_transform_edt(~broad) > reach + 1.2)
    marks, count = ndimage.label(rest)
    for number, (rows, columns) in enumerate(ndimage.find_objects(marks), 1):
        rows = slice(max(0, rows.start - 2), rows.stop + 2)
        columns = slice(max(0, columns.start - 2), columns.stop + 2)
        own = marks[rows, columns] == number
        if not 20 <= own.sum() <= 2600:
            continue
        y, x = np.nonzero(own)
        x, y = west + (x + columns.start + 0.5) * STEP, south + (y + rows.start + 0.5) * STEP
        box = shapely.buffer(shapely.MultiPoint(np.c_[x, y]).minimum_rotated_rectangle, STEP / 2, cap_style="square", join_style="mitre")
        if box.geom_type != "Polygon":
            continue
        a, b, c = shapely.get_coordinates(box)[:3]
        sides = sorted((np.hypot(*(b - a)), np.hypot(*(c - b))))
        rim = ndimage.binary_dilation(own) & ~own
        is_wet = (~land[rows, columns])[rim].mean() if rim.any() else 0
        if own.sum() * STEP**2 / box.area >= full and sides[1] >= long and sides[0] <= wide and is_wet >= wet:
            yield box, own, rows, columns


def piers(ground, water, bounds, made):
    """The piers, each with a year between two. It comes from the place alone, so it is the same every time."""
    west, south, east, north = bounds
    shape = int((north - south) / STEP), int((east - west) / STEP)
    place = Affine(STEP, 0, west, 0, STEP, south)
    draw = lambda what: rasterize([(what, 1)], out_shape=shape, transform=place, dtype=np.uint8) == 1
    land = draw(ground) & ~draw(water)
    found = []
    for rule in PASSES:
        for box, own, rows, columns in list(strips(land, west, south, *rule)):
            land[rows, columns] &= ~own
            x, y = box.centroid.coords[0]
            chance = (int(x // STEP) * 7919 + int(y // STEP) * 104729) % 1000 / 1000
            found.append((shapely.buffer(box, 3, join_style="mitre"), round(made[0] + (made[1] - made[0]) * chance, 1)))
    return found


def built_out(ground, water, bounds, area, reach, made):
    """The land in an area that stands out from a shore without corners. Harbours were built out into the water, so it was made between two years."""
    west, south, east, north = bounds
    shape = int((north - south) / STEP), int((east - west) / STEP)
    place = Affine(STEP, 0, west, 0, STEP, south)
    draw = lambda what: rasterize([(what, 1)], out_shape=shape, transform=place, dtype=np.uint8) == 1
    land = draw(ground) & ~draw(water)
    core = ndimage.distance_transform_edt(land) > reach / STEP
    out = land & (ndimage.distance_transform_edt(~core) > reach / STEP + 1) & draw(area)
    marks, count = ndimage.label(ndimage.binary_opening(out, iterations=1))
    found = []
    for outline, number in shapes(marks.astype(np.int32), mask=marks > 0, transform=place):
        ring = shapely.buffer(shapely.simplify(shapely.geometry.shape(outline), 9), 9, join_style="mitre")
        if ring.area < 1500 or ring.geom_type != "Polygon":
            continue
        x, y = ring.centroid.coords[0]
        chance = (int(x // STEP) * 7919 + int(y // STEP) * 104729) % 1000 / 1000
        found.append((ring, round(made[0] + (made[1] - made[0]) * chance, 1)))
    return found
