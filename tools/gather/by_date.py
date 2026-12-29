"""What a town was like at each date, as its recipe tells it: where its ways and houses stood, and how many lived there."""

import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from scipy import ndimage

from plane import Grid

# The dates at which the people of a town are counted. Between two of them all goes over evenly.
DATES = np.array([1624, 1650, 1675, 1700, 1725, 1750, 1775, 1800, 1825, 1850, 1875, 1900, 1925, 1950, 1975, 2000, 2026])
# What stands for a date that is not given: from the start of the town, and for good.
FIRST, LAST = int(DATES[0]), 9999
# The day on which the town began.
BEGAN = "1624-07-02"
# The layers that somebody can walk or drive along.
WAYS = ("streets of earth", "streets of stone", "carriageways", "pavements", "bridges")
DRIVEN = WAYS[:3]
# So wide are the cells in which people are counted, in metres. One of them is a hectare.
SIDE = 100
# How much is built for each head where nobody has counted the people, in cubic metres.
A_HEAD = 200


class TownByDate:
    """The recipe of a town with the years of all that is in it. `lands` are the parts whose people were counted."""

    def __init__(self, folder, lands, people):
        files = sorted((folder / "ground").iterdir())
        ways, self.patches, houses = {}, {}, []
        with ProcessPoolExecutor() as pool:
            for its_ways, its_patches, its_houses in pool.map(_read, files, chunksize=8):
                for line, told in its_ways.items():
                    ways.setdefault(line, []).extend(told)
                for name, some in its_patches.items():
                    self.patches.setdefault(name, []).extend(some)
                houses.append(its_houses)
        self.houses = np.concatenate(houses)
        self.lines = np.array([shapely.LineString(line) for line in ways])
        self.tree = shapely.STRtree(self.lines)
        told = list(ways.values())
        self.start = np.array([min(start for _, _, start, _ in one) for one in told])
        self.end = np.array([max(end for *_, end in one) for one in told])
        self.wide = np.array([max((w for name, w, *_ in one if name in DRIVEN), default=0) for one in told])
        self.lands = lands
        self.living = self._living(people)

    def _living(self, people):
        """How many people live on each hectare at each of the dates."""
        x, y, area, high, start, end = self.houses.T
        reach = float(np.ceil(np.abs(self.houses[:, :2]).max() / SIDE) + 1) * SIDE
        count = int(2 * reach / SIDE)
        row, column = ((at / SIDE).astype(int) for at in (reach - y, x + reach))
        middles = (np.arange(count) + 0.5) * SIDE - reach
        east, north = np.meshgrid(middles, -middles)
        of = np.full((count, count), -1)
        for number, land in enumerate(self.lands.values()):
            shapely.prepare(land)
            of[shapely.contains_xy(land, east, north)] = number
        grids = []
        for date in DATES:
            built = np.zeros((count, count))
            stands = (start <= date) & (end > date)
            np.add.at(built, (row[stands], column[stands]), (area * high)[stands])
            heads = built / A_HEAD
            for number, name in enumerate(self.lands):
                if name in people:
                    years, counts = zip(*people[name])
                    here = of == number
                    heads[here] = built[here] * np.interp(date, years, counts) / max(built[here].sum(), 1)
            grids.append(Grid(ndimage.gaussian_filter(heads, 1), SIDE, -reach, reach))
        return grids

    def heads(self, places):
        """How many people live on the hectare round each of some places, at each of the dates."""
        return np.stack([grid.at(*np.asarray(places).T) for grid in self.living], 1)

    def ways_at(self, places, within=3):
        """The number of the way that each of some places lies on, or -1."""
        found = np.full(len(places), -1)
        at, way = self.tree.query_nearest(shapely.points(places), max_distance=within, all_matches=False)
        found[at] = way
        return found

    def land_of(self, places):
        """The name of the land that each of some places lies in, or nothing."""
        names = np.full(len(places), "", object)
        for name, land in self.lands.items():
            names[shapely.contains_xy(shapely.buffer(land, 200), *np.asarray(places).T)] = name
        for name, land in self.lands.items():
            names[shapely.contains_xy(land, *np.asarray(places).T)] = name
        return names

    def standing(self, name, date):
        """What there is of a layer at a date, as polygons."""
        return [shape for shape, start, end in self.patches.get(name, []) if start <= date < end]


def year_of(told, otherwise):
    """The year of a date as a recipe gives it."""
    if told is None:
        return otherwise
    if isinstance(told, dict):
        told = told.get("best", told.get("year", told.get("from")))
    return int(str(told)[:4])


def life_of(told):
    life = told.get("life", {})
    return year_of(life.get("start"), FIRST), year_of(life.get("end"), LAST)


def lasting(first, last):
    """The years of a group. Nothing is said where it is there for as long as the town."""
    if first <= FIRST and last >= LAST:
        return {}
    life = {"start": str(int(first)) if first > FIRST else BEGAN}
    if last < LAST:
        life["end"] = str(int(last))
    return {"life": life}


def _read(path):
    """The ways, the patches and the houses of one square. A house is its middle, its area, its height and its years."""
    ground = json.loads(path.read_text())
    ground = ground[0] if isinstance(ground, list) else ground
    ways, patches, houses = {}, {}, []
    for layer in ground.get("layers", []):
        name = layer["name"]
        for shape in layer["shapes"]:
            if "along" in shape:
                if name in WAYS:
                    line = tuple(map(tuple, shape["along"]))
                    ways.setdefault(line, []).append((name, shape["width"], *life_of(shape)))
                elif name == "piers":
                    way = shapely.LineString(shape["along"]).buffer(shape["width"] / 2, cap_style="flat")
                    patches.setdefault(name, []).append((way, *life_of(shape)))
            elif name in ("water", "piers", "old woods"):
                patches.setdefault(name, []).append((shapely.Polygon(shape["outline"]), *life_of(shape)))
    for house in ground.get("buildings", []):
        outline = shapely.Polygon(house["outline"])
        middle = outline.centroid
        high = house["height"] - house.get("from", 0)
        houses.append((middle.x, middle.y, outline.area, high, *life_of(house)))
    return ways, patches, np.array(houses, float).reshape(-1, 6)
