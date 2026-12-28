"""
Lays a survey of the bare ground onto the box of a place, as the grid of heights that gather.py takes.

    python tools/gather/bare.py <folder with the raw files> <survey.npz>

Heights that a satellite measured are those of the roofs and the crowns of trees. A town that stands on them has hills
where its towers are. So take a survey that looked down to the ground itself. Its file holds `height_dm`, in tenths of a
metre, in rows from north to south, with `west` and `north` for the outer corner of its first cell and `step_lon` and
`step_lat` for the size of a cell, all in degrees.

It writes ground.npz into the folder. The sea is laid level at 0, because each flight of a survey met it at another tide.
A hollow under houses of today is filled: it was a building site when the survey was flown. All other hollows stay.
"""

import argparse
import heapq
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
import shapely
from pyarrow import parquet
from scipy import ndimage

from plane import Plane

# So far apart are the heights of the grid, in metres, and so many places of the survey are taken for each, both ways.
STEP, PLACES = 15, 3

# Water that lies lower than this has the tide of the sea in it.
TIDE = 1.5

# A hollow is a building site if it is deeper than the first, no wider than the second, and built over by the third today.
DEEP, CELLS, BUILT = 1.5, 110, 0.2

# Between houses a survey is rough by a metre or so, and a street is not. Land is smoothed over so many cells.
SMOOTH = 0.8


def main():
    ask = argparse.ArgumentParser(description="Lays a survey of the bare ground onto the box of a place.")
    ask.add_argument("raw", type=Path, help="the folder with place.json, building.parquet and water.parquet")
    ask.add_argument("survey", type=Path, help="the survey")
    given = ask.parse_args()
    place = json.loads((given.raw / "place.json").read_text())
    around = Plane(place["lon"], place["lat"])

    def shapes(name):
        column = parquet.read_table(given.raw / f"{name}.parquet", columns=["geometry"]).column("geometry")
        return around.flatten(shapely.from_wkb(column.to_numpy(zero_copy_only=False)))

    heights, sites = bare_ground(np.load(given.survey), place, around, shapes("water"), shapes("building"))
    np.savez_compressed(given.raw / "ground.npz", a=heights.astype(np.float32))
    print(f"{heights.shape} heights from {heights.min():.1f} to {heights.max():.1f} m, {sites} building sites filled")


def bare_ground(survey, place, around, water, buildings):
    """The heights of the ground at even steps over the box of a place, and how many building sites were filled."""
    west, east, south, north = (place[side] for side in "wesn")
    size = (int((north - south) // STEP), int((east - west) // STEP))
    rows, columns = (np.arange(count * PLACES) + 0.5 for count in size)
    places = np.meshgrid(west + columns * STEP / PLACES, north - rows * STEP / PLACES)
    ground = middles(surveyed(survey, *back(around, *places)), size)

    cells = [middles(at, size) for at in places]
    sea = inside(water, *cells) & (ground < TIDE)
    ground = np.where(sea, 0, np.maximum(ground, 0))
    full = without_hollows(ground, sea)
    hollows, count = ndimage.label(full - ground > 1)
    every = range(1, count + 1)
    wide = ndimage.sum_labels(np.ones(size), hollows, every)
    deep = ndimage.maximum(full - ground, hollows, every)
    built = ndimage.mean(inside(buildings, *cells).astype(float), hollows, every)
    sites = [at for at in every if deep[at - 1] > DEEP and wide[at - 1] <= CELLS and built[at - 1] > BUILT]
    ground = np.where(ndimage.binary_dilation(np.isin(hollows, sites), iterations=2), full, ground)

    land = (~sea).astype(float)
    share = ndimage.gaussian_filter(land, SMOOTH)
    return np.where(sea, 0, ndimage.gaussian_filter(ground * land, SMOOTH) / np.maximum(share, 1e-6)), len(sites)


def middles(values, size):
    """The mean of the places that belong to each cell."""
    return values.reshape(size[0], PLACES, size[1], PLACES).mean((1, 3))


def inside(shapes, east, north):
    """Which places lie in the area of any of some shapes."""
    areas = shapes[np.isin(shapely.get_type_id(shapes), [3, 6])]
    places = shapely.points(east.ravel(), north.ravel())
    found = np.zeros(east.size, bool)
    found[shapely.STRtree(areas).query(places, predicate="intersects")[0]] = True
    return found.reshape(east.shape)


def back(around, east, north):
    """The longitudes and latitudes of many places on a plane."""
    a_degree = np.radians(1) * around.round
    at = np.tile([float(around.lon), float(around.lat)], (east.size, 1))
    for _ in range(3):
        off = np.stack([east.ravel(), north.ravel()], 1) - around.of(at)
        at += off / a_degree / np.stack([np.cos(np.radians(at[:, 1])), np.ones(len(at))], 1)
    return at[:, 0].reshape(east.shape), at[:, 1].reshape(east.shape)


def surveyed(survey, lon, lat):
    """What the survey says at some places, in metres."""
    row = (float(survey["north"]) - lat) / float(survey["step_lat"]) - 0.5
    column = (lon - float(survey["west"])) / float(survey["step_lon"]) - 0.5
    return ndimage.map_coordinates(survey["height_dm"].astype(np.float32) / 10, [row, column], order=1, mode="nearest")


def without_hollows(ground, sea):
    """
    The same ground, with every hollow filled until its water runs off to the sea or out of the box. It goes inward from
    there, always on from the lowest place that it has come to.
    """
    full = np.full(ground.shape, np.inf)
    ends = sea.copy()
    ends[[0, -1], :] = ends[:, [0, -1]] = True
    full[ends] = ground[ends]
    coming = [(ground[at], *at) for at in zip(*np.nonzero(ends))]
    heapq.heapify(coming)
    while coming:
        height, row, column = heapq.heappop(coming)
        for r in range(max(row - 1, 0), min(row + 2, ground.shape[0])):
            for c in range(max(column - 1, 0), min(column + 2, ground.shape[1])):
                if full[r, c] == np.inf:
                    full[r, c] = max(height, ground[r, c])
                    heapq.heappush(coming, (full[r, c], r, c))
    return full


if __name__ == "__main__":
    main()
