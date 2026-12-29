"""Writes `content/cosmos/climate.json`: how warm and how wet the lands of the Earth were, from the first of them to today.

These go into it.

* Today: the means of ERA5 from 1990 to 2019, as WeatherBench 2 holds them, on a grid of 1.5 degrees.
* The last 540 million years: the climates of the land that Pohl and others worked out with a model (2022), every 20
  million years, and the plates on which that land lies, PALEOMAP by Scotese.
* The plates of the block, from `content/cosmos/drift.json`.
* What people have found near the poles (`FINDS`).

The model is far too cold away from the equator, today as well: it gives New York a warmest month of 13 degrees, and that
month has 23. So its maps are mended, in this order.

1. By latitude. Each map takes what the model gets wrong today at the same latitude, the same on both halves of the globe.
   For the warmth that is a difference, and for the rain a share.
2. For the plates. Some lands lie at another latitude in the block than on the plates of the model. They take what the land
   of the model has on average at the latitude where the block shows them.
3. By today. Land that lay near its place of today takes the climate of today, and only the change from the model.
4. By the finds. The model has snow near the poles in ages in which forests grew there. So no land of those ages is colder or
   drier than what was found.

After that each climate is carried to where its land lies today. So a climate stays with its land, whichever way that has
come, and a cell is told as every place on a plate is told in Omnia: by the ground of today.

No model tells of the lands before 540 million years ago. They have the usual climate of land at the same latitude, as far from
the sea and with the sea on the same side, in the ages of the model without ice near the poles. So the west of a land is dry
where trade winds blow, and the east of it wet. Some lands are drier than is usual and others wetter, by a pattern of chance
that stays with the land. That is an example, and nobody has found it.

The model tells nothing of the sea. A cell where no land was takes the climate of the land that lies nearest today.

    python climate.py FOLDER_OF_THE_MODEL FOLDER_OF_ERA5 FOLDER_OF_THE_PLATES content/cosmos/drift.json content/cosmos/climate.json

`README.md` beside this says where the files come from.
"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import NamedTuple

import blosc2
import netCDF4
import numpy as np
import pygplates
from scipy.interpolate import RegularGridInterpolator
from scipy.spatial import cKDTree

ROWS, COLUMNS = 36, 72
FIELDS = ("coldest", "warmest", "rain")
# The ages of the model that are told, in millions of years.
AGES = range(540, 0, -20)
# Ages between those that get a map of their own: the warmest one of the last 60, and the last before the ice of the north.
BETWEEN = (52, 4)
# From here on the climate of today holds.
TODAY = 2.6
# The ages before the model.
BEFORE = (2500, 1800, 1600, 1400, 1150, 900, 720, 590)
# The ages of the model in which no ice lay near the poles.
WITHOUT_ICE = (540, 520, 500, 480, 420, 400, 380, *range(240, 20, -20))
# The usual climate of land is told at these latitudes, so many km from the sea, and for sea to the west, to neither and to the
# east of it.
LATITUDES, INLAND, SIDES = np.arange(0, 91, 3), np.array([0, 150, 300, 500, 800, 1200, 1800, 2600]), np.array([-1, 0, 1])
# And for how large a share of all such land is drier, or colder.
SHARES = np.array([0.1, 0.3, 0.5, 0.7, 0.9])
DAYS = 365.25
EARTH_KM = 6371
# The mends by latitude are smoothed over so many degrees.
SMOOTH = 10
# The land of today is asked for its past at spots so many degrees apart.
APART = 1
# Land that has gone so many degrees since is told by today, and from there on less and less.
NEAR, FAR = 5, 25
# No mend makes the rain less or more than so many times what it was.
LEAST_RAIN, MOST_RAIN = 0.3, 3
# What people have found, on the northern half and on the southern one: millions of years ago, and at least how warm the warmest
# and the coldest month were, 80 degrees from the equator, and how much rain fell. `README.md` names the finds. Between two of
# these it goes evenly, and beyond them no find tells anything.
FINDS = {
    1: (
        (270, 5, -40, 0), (255, 12, -25, 500), (110, 12, -10, 500), (92, 19, 4, 1000), (80, 19, 4, 1000), (68, 14, -4, 700),
        (56, 19, 2, 1200), (48, 19, 2, 1200), (40, 15, -4, 900), (34, 12, -15, 500), (4, 14, -22, 400), (2.6, 5, -40, 0),
    ),
    -1: (
        (262, 5, -40, 0), (255, 12, -25, 500), (110, 12, -10, 500), (92, 19, 5, 1000), (80, 19, 5, 1000), (68, 14, -4, 700),
        (56, 19, 7, 1000), (48, 19, 7, 1000), (40, 14, -4, 700), (34, 5, -40, 0),
    ),
}
# For each degree toward the equator these get warmer by so much.
WARMEST_BY_DEGREE, COLDEST_BY_DEGREE = 0.2, 0.3
# The rain of the finds is that of the poles. It comes in between these latitudes.
RAIN_FROM = (50, 65)


def middles(rows=ROWS, columns=COLUMNS):
    """The latitudes from the north to the south, and the longitudes from 180 degrees west to the east."""
    return 90 - (np.arange(rows) + 0.5) * 180 / rows, -180 + (np.arange(columns) + 0.5) * 360 / columns


def on_ball(longitude, latitude):
    a, b = np.radians(longitude), np.radians(latitude)
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], axis=-1)


def off_ball(places):
    """The longitudes and the latitudes of places on a ball."""
    return np.degrees(np.arctan2(places[:, 1], places[:, 0])), np.degrees(np.arcsin(np.clip(places[:, 2], -1, 1)))


def on_cells(values, lon, lat):
    """The mean of the known values in each cell, and of the nearest known one where a cell has none."""
    known = np.isfinite(values)
    row = np.clip(((90 - lat) / 180 * ROWS).astype(int), 0, ROWS - 1)
    column = ((lon + 180) % 360 / 360 * COLUMNS).astype(int) % COLUMNS
    sums, counts = np.zeros((ROWS, COLUMNS)), np.zeros((ROWS, COLUMNS))
    np.add.at(sums, (row[known], column[known]), values[known])
    np.add.at(counts, (row[known], column[known]), 1)
    cell_lat, cell_lon = np.meshgrid(*middles(), indexing="ij")
    nearest = cKDTree(on_ball(lon[known], lat[known])).query(on_ball(cell_lon, cell_lat))[1]
    return np.where(counts > 0, sums / np.maximum(counts, 1), values[known][nearest]), counts > 0


def over_latitudes(at, from_latitudes, values):
    """The mean of some values round each latitude, the same on both halves of the globe. What is not known does not count."""
    known = np.isfinite(values)
    from_latitudes, values = np.abs(from_latitudes[known]), values[known]
    weight = lambda one: np.exp(-(((np.abs(at)[:, None] - one[None]) / SMOOTH) ** 2))
    # Near the equator the other half counts too.
    both = weight(from_latitudes) + weight(-from_latitudes)
    return (both @ values) / both.sum(axis=1)


# The model, and today


def of_months(warmth, rain_a_day):
    """The three numbers, from the means of the twelve months."""
    return {
        "coldest": warmth.min(axis=-1),
        "warmest": warmth.max(axis=-1),
        "rain": rain_a_day.mean(axis=-1) * DAYS,
    }


class Grid(NamedTuple):
    """The climate of the land on a grid, longitude first. The latitudes go up."""

    fields: dict
    longitudes: np.ndarray
    latitudes: np.ndarray

    def read(self, name, lon, lat):
        """What it says at some places: evenly between those of the four cells round a place that are land."""
        values, longitudes, latitudes = self.fields[name], self.longitudes, self.latitudes
        across, up = (longitudes[1] - longitudes[0]), (latitudes[1] - latitudes[0])
        x, y = (lon - longitudes[0]) % 360 / across, np.clip((lat - latitudes[0]) / up, 0, len(latitudes) - 1.001)
        known = np.isfinite(x)
        x, y = np.where(known, x, 0), np.where(known, y, 0)
        left, low = np.floor(x).astype(int), np.floor(y).astype(int)
        total, weights = np.zeros(len(lon)), np.zeros(len(lon))
        for right in (0, 1):
            for high in (0, 1):
                here = values[(left + right) % len(longitudes), low + high]
                weight = np.abs(1 - right - (x - left)) * np.abs(1 - high - (y - low)) * np.isfinite(here)
                total += weight * np.nan_to_num(here)
                weights += weight
        return np.where(known & (weights >= 0.5), total / np.maximum(weights, 1e-9), np.nan)

    def places(self):
        lon, lat = np.meshgrid(self.longitudes, self.latitudes, indexing="ij")
        return lon.ravel(), lat.ravel()


def of_model(folder, age):
    with netCDF4.Dataset(folder / f"{age}Ma_Pohletal2022_DIB_PhaneroContinentalClimate.nc") as held:
        warmth, rain = (np.ma.filled(held[name][:].astype(float), np.nan) for name in ("tssub1", "precip"))
        return Grid(of_months(warmth, rain), np.asarray(held["lon"][:]), np.asarray(held["lat"][:]))


def of_today(folder):
    def read(name, shape, sort="<f4"):
        return np.frombuffer(blosc2.decompress((folder / name).read_bytes()), sort).reshape(shape)

    # A piece holds 30 days, at four hours of the day. The last days of December are left out.
    def months(name):
        return np.stack([read(f"{name}.{at}", (4, 30, 240, 121)).mean(axis=(0, 1)) for at in range(12)], axis=-1)

    land = read("land", (240, 121)) > 0.5
    fields = of_months(months("2m_temperature") - 273.15, months("total_precipitation_6hr") * 4 * 1000)
    return Grid({name: np.where(land, is_, np.nan) for name, is_ in fields.items()}, np.arange(240) * 1.5, read("lat", 121, "<f8"))


def mended_by_latitude(model, today, old):
    """A climate of the model without what the model gets wrong today at the same latitude."""
    # An ice sheet of today is high and cold. Its latitude had none in most ages, so it says nothing of the others.
    bare = today["warmest"] > 0
    lon, lat = old.places()
    fields = {}
    for name in FIELDS:
        both = np.isfinite(today[name]) & np.isfinite(model[name]) & bare
        real, made = (over_latitudes(old.latitudes, SPOTS.lat, np.where(both, held[name], np.nan)) for held in (today, model))
        fields[name] = old.fields[name] * (real / made) if name == "rain" else old.fields[name] + (real - made)
    return old._replace(fields=fields)


# The plates


class Spots(NamedTuple):
    """The land and the shelves of today as spots, one for each degree."""

    lon: np.ndarray
    lat: np.ndarray


SPOTS = Spots(*(each.ravel() for each in np.meshgrid(*middles(round(180 / APART), round(360 / APART))[::-1])))


def spots_in(outlines):
    """For each spot, which of some outlines it lies in, or -1. Where two lie over each other, the first one is meant."""
    features = []
    for at, shapes in enumerate(outlines):
        feature = pygplates.Feature()
        feature.set_geometry(shapes)
        feature.set_reconstruction_plate_id(at + 1)
        features.append(feature)
    inside = pygplates.PlatePartitioner(features, pygplates.RotationModel([]), sort_partitioning_plates=None)
    found = (inside.partition_point(pygplates.PointOnSphere(lat, lon)) for lon, lat in zip(*SPOTS))
    return np.array([spot.get_feature().get_reconstruction_plate_id() - 1 if spot else -1 for spot in found])


class PlatesOfModel:
    def __init__(self, folder):
        self.turns = pygplates.RotationModel(str(folder / "PALEOMAP_PlateModel.rot"))
        plates = []
        for plate in pygplates.FeatureCollection(str(folder / "PALEOMAP_PlatePolygons.gpml")):
            # Some of the outlines are told as lines that come back to where they began.
            shapes = [pygplates.PolygonOnSphere(shape) for shape in plate.get_all_geometries() if len(shape) > 2]
            if shapes:
                since = min(plate.get_valid_time()[0], 5000.0)
                plates.append((sum(shape.get_area() for shape in shapes), shapes, plate.get_reconstruction_plate_id(), since))
        # Where two of them lie over each other, the smaller one is meant.
        plates.sort(key=lambda plate: plate[0])
        which = spots_in([shapes for _, shapes, _, _ in plates])
        self.plate = np.where(which < 0, -1, np.array([plate for _, _, plate, _ in plates])[which])
        self.since = np.where(which < 0, -1, np.array([since for _, _, _, since in plates])[which])

    def at(self, age):
        """Where the spots lay so many million years ago. Those whose crust was not there yet lie nowhere."""
        old = np.full((len(SPOTS.lon), 3), np.nan)
        for which in np.unique(self.plate[self.plate >= 0]):
            mine = (self.plate == which) & (self.since >= age)
            # A finite turn as a matrix, from where three ways go to.
            turn = self.turns.get_rotation(float(age), int(which), 0.0)
            axes = [(turn * pygplates.PointOnSphere(*way)).to_xyz() for way in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
            old[mine] = on_ball(SPOTS.lon[mine], SPOTS.lat[mine]) @ np.array(axes)
        return old


class PlatesOfBlock:
    """The plates as the block turns them. `engine/brain/turns.ts` says how they go between two dates."""

    def __init__(self, recipes):
        drift = next(recipe for recipe in json.loads(Path(recipes).read_text(encoding="utf-8")) if recipe.get("plates"))
        self.names = [plate["name"] for plate in drift["plates"]]
        self.turns = [plate["turns"] for plate in drift["plates"]]
        self.keys = [(key.get("date", -4_000_000_000), key["shapes"]) for key in drift["layers"][0]["keys"]]
        self.last = self.crust(0)
        known = self.last >= 0
        # The shelves lie outside the outlines. They go with the plate that is nearest to them.
        nearest = cKDTree(on_ball(SPOTS.lon[known], SPOTS.lat[known])).query(on_ball(*SPOTS))[1]
        self.plate = np.where(known, self.last, self.last[known][nearest])

    def crust(self, age):
        """For each spot, the plate whose land it is part of so many million years ago, or -1."""
        shapes = [shapes for date, shapes in self.keys if date <= -age * 1_000_000][-1]
        of = [self.names.index(shape["plate"]) for shape in shapes]
        outlines = [[pygplates.PolygonOnSphere([(lat, lon) for lon, lat in shape["outline"]])] for shape in shapes]
        which = spots_in(outlines)
        return np.where(which < 0, -1, np.array(of)[which])

    def at(self, age, plate=None):
        """Where the spots lie in the block so many million years ago."""
        plate = self.plate if plate is None else plate
        old = np.full((len(SPOTS.lon), 3), np.nan)
        for which in np.unique(plate[plate >= 0]):
            mine = plate == which
            old[mine] = on_ball(SPOTS.lon[mine], SPOTS.lat[mine]) @ turned(self.turns[which], -age * 1_000_000).T
        return old


def turned(turns, date):
    """What a plate has done by a date, as a matrix. Between two dates it goes the shortest way."""
    dates = [turn["date"] for turn in turns]
    after = int(np.searchsorted(dates, date))
    if after == 0 or after == len(turns):
        return matrix_of(quaternion_of(turns[min(after, len(turns) - 1)]))
    before, after = turns[after - 1], turns[after]
    share = (date - before["date"]) / (after["date"] - before["date"])
    one, other = quaternion_of(before), quaternion_of(after)
    if one @ other < 0:
        other = -other
    angle = np.arccos(min(1.0, one @ other))
    if angle < 1e-9:
        return matrix_of(one)
    return matrix_of((np.sin((1 - share) * angle) * one + np.sin(share * angle) * other) / np.sin(angle))


def quaternion_of(turn):
    half = np.radians(turn["by"]) / 2
    return np.append(np.sin(half) * on_ball(*map(float, turn["pole"])), np.cos(half))


def matrix_of(quaternion):
    x, y, z, w = quaternion
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


# The climates of the past


class Past:
    def __init__(self, model_folder, today_folder, plates_folder, drift):
        self.folder, self.of_model, self.of_block = Path(model_folder), PlatesOfModel(Path(plates_folder)), PlatesOfBlock(drift)
        self.grid_of_today, now = of_today(Path(today_folder)), of_model(self.folder, 0)
        self.today = {name: self.grid_of_today.read(name, *SPOTS) for name in FIELDS}
        self.now = {name: now.read(name, *SPOTS) for name in FIELDS}

    def mended(self, age):
        return mended_by_latitude(self.now, self.today, of_model(self.folder, age))

    def at(self, age):
        """The climate at the spots so many million years ago, from the model."""
        raw, mended = of_model(self.folder, age), self.mended(age)
        there, shown = self.of_model.at(age), self.of_block.at(age)
        lon, lat = off_ball(there)
        latitude = off_ball(shown)[1]
        # How far the land lies from where it is today.
        gone = np.degrees(np.arccos(np.clip((there * on_ball(*SPOTS)).sum(axis=1), -1, 1)))
        # An ice sheet of today is no guide to the land under it.
        by_today = np.interp(gone, (NEAR, FAR), (1, 0)) * np.interp(np.nan_to_num(self.today["warmest"], nan=-1), (0, 8), (0, 1))
        rows = np.arange(-90, 91)
        spots = {}
        for name in FIELDS:
            mean = over_latitudes(rows, np.broadcast_to(mended.latitudes, mended.fields[name].shape).ravel(), mended.fields[name].ravel())
            here, meant = np.interp(lat, rows, mean), np.interp(latitude, rows, mean)
            values, change = mended.read(name, lon, lat), raw.read(name, lon, lat)
            if name == "rain":
                values = values * np.clip(meant / here, LEAST_RAIN, MOST_RAIN)
                near = self.today[name] * np.clip(change / self.now[name], LEAST_RAIN, MOST_RAIN)
            else:
                values = values + meant - here
                near = self.today[name] + change - self.now[name]
            weight = np.where(np.isfinite(near), by_today, 0)
            spots[name] = (1 - weight) * values + weight * np.nan_to_num(near)
        return spots

    def between(self, age):
        """The climate at the spots between two ages of the model, or between the last one and today."""
        older = next(other for other in sorted(AGES) if other >= age)
        if older == age:
            return self.at(age)
        later = older - 20 or TODAY
        share = (older - age) / (older - later)
        one, other = self.at(older), self.at(later) if later in AGES else self.today
        mixed = {name: (1 - share) * one[name] + share * other[name] for name in FIELDS}
        return {name: np.where(np.isfinite(mixed[name]), mixed[name], np.where(np.isfinite(one[name]), one[name], other[name])) for name in FIELDS}

    def by_finds(self, spots, age):
        """The same climate, where no land is colder or drier than what was found."""
        latitude = off_ball(self.of_block.at(age))[1]
        toward_equator = 80 - np.abs(latitude)
        found = dict(spots)
        for half, finds in FINDS.items():
            ages, warmest, coldest, rain = (np.array(column, float) for column in zip(*finds[::-1]))
            if not ages[0] <= age <= ages[-1]:
                continue
            least = {
                "warmest": np.interp(age, ages, warmest) + WARMEST_BY_DEGREE * toward_equator,
                "coldest": np.interp(age, ages, coldest) + COLDEST_BY_DEGREE * toward_equator,
                "rain": np.interp(age, ages, rain) * np.interp(np.abs(latitude), RAIN_FROM, (0, 1)),
            }
            for name in FIELDS:
                found[name] = np.where(latitude * half > 0, np.maximum(found[name], least[name]), found[name])
        return found

    def usual(self):
        """The usual climate of land in the ages without ice near the poles, by latitude, by how far the sea is, and by its side."""
        lands = []
        for age in WITHOUT_ICE:
            grid = self.mended(age)
            lon, lat = grid.places()
            fields = np.stack([grid.fields[name].ravel() for name in FIELDS])
            land = np.isfinite(fields[0])
            places = on_ball(lon, lat)
            lands.append((np.abs(lat[land]), *to_the_sea(places[land], places[~land]), *fields[:, land]))
        latitude, inland, side, *fields = (np.concatenate(each) for each in zip(*lands))
        table = np.empty((len(LATITUDES), len(INLAND), len(SIDES), len(SHARES), len(FIELDS)))
        orders = [np.argsort(field) for field in fields]
        for at in np.ndindex(table.shape[:3]):
            up, way, to = LATITUDES[at[0]], INLAND[at[1]], SIDES[at[2]]
            weight = np.exp(-(((latitude - up) / 6) ** 2) - ((inland - way) / (200 + way / 3)) ** 2 - ((side - to) / 0.5) ** 2)
            for which, (field, order) in enumerate(zip(fields, orders)):
                sums = np.cumsum(weight[order])
                table[at][:, which] = field[order][np.searchsorted(sums, SHARES * sums[-1])]
        return table

    def by_rule(self, age, usual):
        """The climate at the spots in an age that no model tells of."""
        there = self.of_block.at(age, self.of_block.crust(age))
        land = np.isfinite(there[:, 0])
        # The globe of that age as cells of 2 degrees. It is sea where no land lies near the middle of a cell.
        lat, lon = np.meshgrid(*middles(90, 180), indexing="ij")
        cells = on_ball(lon.ravel(), lat.ravel())
        sea = cKDTree(there[land]).query(cells)[0] > np.radians(1.5)
        inland, side = to_the_sea(there[land], cells[sea])
        read = RegularGridInterpolator((LATITUDES, INLAND, SIDES, SHARES), usual)
        here = [np.abs(off_ball(there[land])[1]), np.minimum(inland, INLAND[-1]), side]
        fields = {}
        for which, name in enumerate(FIELDS):
            share = by_chance()[land] if name == "rain" else np.full(len(side), 0.5)
            fields[name] = np.full(len(land), np.nan)
            fields[name][land] = read(np.stack([*here, share], axis=1))[:, which]
        return fields


def by_chance():
    """A share for each spot, from the least to the most of `SHARES`. It goes softly over the land, by some 2,000 km."""
    dice = np.random.default_rng(1)
    places = dice.normal(size=(400, 3))
    places /= np.linalg.norm(places, axis=1, keepdims=True)
    weight = np.exp((on_ball(*SPOTS) @ places.T - 1) / 0.02)
    told = (weight @ dice.normal(size=400)) / weight.sum(axis=1)
    ranks = np.argsort(np.argsort(told)) / (len(told) - 1)
    return SHARES[0] + (SHARES[-1] - SHARES[0]) * ranks


def to_the_sea(places, sea):
    """How many km some places on the ball are from the nearest of the sea, and how far it lies to the east: from -1 to 1."""
    apart, which = cKDTree(sea).query(places)
    way = sea[which] - places
    east = np.stack([-places[:, 1], places[:, 0], np.zeros(len(places))], axis=1)
    lengths = np.linalg.norm(way, axis=1) * np.linalg.norm(east, axis=1)
    side = np.clip((way * east).sum(axis=1) / np.maximum(lengths, 1e-9), -1, 1)
    return 2 * np.arcsin(np.clip(apart / 2, 0, 1)) * EARTH_KM, side


def recipe_of(spots, age):
    cells = {name: on_cells(spots[name], *SPOTS)[0] for name in FIELDS}
    cells["coldest"] = np.minimum(cells["coldest"], cells["warmest"])
    return {"date": -age * 1_000_000, **{name: rounded(cells[name], name) for name in FIELDS}}


def rounded(values, name):
    """Whole degrees, and rain to two digits."""
    digits = lambda value: 1 - max(1, len(str(round(value))) - 1)
    return [[int(round(value, digits(value) if name == "rain" else 0)) for value in row] for row in values.tolist()]


PAST = None


def begin(*folders):
    global PAST
    PAST = Past(*folders)


def map_at(job):
    age, usual = job
    if usual is not None:
        return recipe_of(PAST.by_rule(age, usual), age)
    return recipe_of(PAST.by_finds(PAST.between(age), age), age)


def main(model_folder, today_folder, plates_folder, drift, out):
    folders = (model_folder, today_folder, plates_folder, drift)
    begin(*folders)
    usual = PAST.usual()
    jobs = [*((age, usual) for age in BEFORE), *((age, None) for age in sorted((*AGES, *BETWEEN), reverse=True))]
    with ProcessPoolExecutor(3, initializer=begin, initargs=folders) as many:
        maps = list(many.map(map_at, jobs))
    lon, lat = PAST.grid_of_today.places()
    now = {name: rounded(on_cells(PAST.grid_of_today.fields[name].ravel(), lon, lat)[0], name) for name in FIELDS}
    maps.append({"date": round(-TODAY * 1_000_000), **now})
    recipes = [
        *SOURCES,
        {
            "climate": "block:cosmos/earth",
            "maps": maps,
            "evidence": [{"source": "block:cosmos/pohl-2022", "sure": "worked out"},
                         {"source": "block:cosmos/kocsis-scotese-2023", "sure": "worked out", "facts": ["maps"]},
                         {"source": "block:cosmos/era5-means", "sure": "worked out", "facts": ["maps"]},
                         {"source": "block:cosmos/usual-climate", "sure": "example", "facts": ["maps"]}],
        },
    ]
    text = ",\n".join(json.dumps(recipe, separators=(",", ":"), ensure_ascii=False) for recipe in recipes)
    Path(out).write_text(f"[\n{text}\n]\n", encoding="utf-8")


SOURCES = [
    {
        "source": "block:cosmos/pohl-2022",
        "title": "Phanerozoic continental climate and Köppen–Geiger climate classes",
        "by": "A. Pohl, T. Wong Hearing, A. Franc, P. Sepulchre and C. R. Scotese",
        "link": "https://zenodo.org/records/6620748",
        "licence": "CC BY 4.0",
        "credit": "Climates of the last 540 million years from the model of Pohl and others (2022), mended by today and by finds, carried to the land of today and made coarser. CC BY 4.0.",
    },
    {
        "source": "block:cosmos/era5-means",
        "title": "ERA5, the means from 1990 to 2019 as WeatherBench 2 holds them",
        "by": "Copernicus Climate Change Service, and S. Rasp and others for WeatherBench 2",
        "link": "https://weatherbench2.readthedocs.io",
        "licence": "Licence to Use Copernicus Products",
        "credit": "Climate of today: contains modified Copernicus Climate Change Service information (ERA5, 1990 to 2019).",
    },
    {
        "source": "block:cosmos/usual-climate",
        "title": "The climate of lands before 540 million years ago, by latitude and by how far and on which side the sea is",
        "by": "Omnia",
        "rules": {"name": "the usual climate of land", "version": 1, "from": ["block:cosmos/pohl-2022", "block:cosmos/cao-2024"]},
        "licence": "Part of Omnia",
        "credit": "Omnia",
    },
]

if __name__ == "__main__":
    main(*sys.argv[1:])
