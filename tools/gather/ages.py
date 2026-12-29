"""
The crowds of a town at every date: who went along its streets and over its waters, in what, and how many of them.

    python tools/gather/ages.py <recipe of the town> <its crowds of today> <facts> <ways> <areas> <folder to write>

The recipe tells in which years each street and each house stood, and the crowds of today tell along which lines people and
cars go. From both, and from the dated facts of the town, comes who went there before: on foot in the clothes of their time,
on horses, in carts and coaches, in cars on rails, and in the first cars. How many follows from how many people lived round
a street at that date, so the crowds follow the town by themselves.

The answer is one file for each square of the town, with what is there now as well, from its own time on.
"""

import argparse
import json
import multiprocessing
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pyarrow.parquet as parquet
import shapely
from shapely.ops import substring

from afloat import afloat, of_today
from by_date import DATES, FIRST, LAST, TownByDate, lasting, year_of
from crowds import marks, rounded
from plane import Plane, chance

SQUARE = 2000
# A line is looked at every so many metres.
STEP = 50
# A stretch of a line has the same people on it only where its streets are of one age, within so many years, and where not
# more than so many times as many people live at its one end as at its other.
SAME_AGE, SAME_BUSY = 12, 2.5
# But no piece of a line is shorter than this, in metres, and none is so long that both its ends can't be alike.
SHORT, LONG = 250, 1600
# Whoever was there for fewer years than this is left out.
BRIEF = 4

# What people wore, and between which years a street went over from one to the next. Each street has its own year.
CLOTHES = (
    ("people in breeches or gowns", None, (1798, 1818)),
    ("people in tall hats or bonnets", (1798, 1818), (1902, 1912)),
    ("people in soft hats", (1902, 1912), (1956, 1968)),
    ("people", (1956, 1968), None),
)
# How many more people are out in a street where twice as many live round it: 2 to the power of this.
OUT = 0.8
# How far one is from the next in a file of people, in metres, at least and at most.
CLOSEST, FURTHEST = 5, 400
# Where they are further apart than this, one file on each pavement does, and all of them go one way.
FEW = 60

# What drives and rides: how far one is from the next, in metres, in both directions together, where 300 people live on a
# hectare. By how fast the cars of today go there.
DRIVES = {10: 16, 9: 18, 8: 34, 6.5: 85}
CROWDED, DRIVEN = 300, 0.6
# Which share of all that drives and rides each of them had. Between two dates it goes over evenly.
SHARES = {
    "riders": ((1624, 0.55), (1700, 0.4), (1800, 0.2), (1850, 0.07), (1900, 0.03), (1912, 0)),
    "carts": ((1624, 0.45), (1700, 0.55), (1800, 0.6), (1850, 0.68), (1900, 0.75), (1910, 0.62), (1920, 0.3), (1932, 0)),
    "coaches": ((1690, 0), (1750, 0.1), (1800, 0.2), (1850, 0.25), (1900, 0.22), (1912, 0.06), (1918, 0)),
    "first cars": ((1900, 0), (1910, 0.3), (1920, 0.75), (1928, 1), (1950, 1)),
}
# Only so many of a hundred side streets have any of these, and there they are as many as on all.
SOME = {"riders": 30, "coaches": 40}
PACE = {"riders": 2.4, "carts": 1.7, "coaches": 2.6, "first cars": 6}
# How far from its middle the cars on rails go, and whatever else has to keep clear of them on a broad street, in metres.
RAILS, BESIDE_RAILS, BROAD = 1.6, 4.6, 14
# In which years a street went over to the cars of today, in which people began to leave their cars in it, and in which it
# had electric light. Broad streets had it first.
CARS, LEFT, BRIGHT, BRIGHT_LATER = (1936, 1950), (1916, 1926), (1888, 1902), (1898, 1915)
# Lamps came where so many people live on a hectare, but none before this year.
LIT, FIRST_LAMPS = 60, 1762


@dataclass
class Piece:
    """A piece of a line on which all is alike: its corners, the year it is there from, and its people at each date."""

    xy: np.ndarray
    start: int
    heads: np.ndarray
    wide: float
    names: tuple
    seed: int

    @property
    def length(self):
        return float(np.hypot(*np.diff(self.xy, axis=0).T).sum())

    def year(self, years, sort):
        """A year between two others, by chance, but the same for all that goes along this piece."""
        return int(years[0] + (years[1] - years[0]) * float(chance(self.seed, sort)))


class Streets:
    """The lines of today, cut into pieces that are alike, with what the recipe says of the years before today."""

    def __init__(self, town, named=None):
        self.town, self.named = town, named

    def pieces(self, lines, names=False):
        """The pieces of each of some lines."""
        shapes = np.array([shapely.LineString(line) for line in lines])
        long = shapely.length(shapes)
        counts = np.maximum(np.round(long / STEP).astype(int), 1)
        whose = np.repeat(np.arange(len(lines)), counts)
        share = np.concatenate([(np.arange(count) + 0.5) / count for count in counts])
        places = shapely.get_coordinates(shapely.line_interpolate_point(shapes[whose], share * long[whose]))
        way = self.town.ways_at(places)
        start = np.where(way >= 0, self.town.start[way], -1)
        wide = np.where(way >= 0, self.town.wide[way], 0)
        heads = self.town.heads(places)
        called = self.named(places) if names else np.full(len(places), "", object)
        ends = np.cumsum(counts)
        found = []
        for number, (shape, end, count) in enumerate(zip(shapes, ends, counts)):
            here = slice(end - count, end)
            its_start = start[here]
            if (its_start < 0).all():
                found.append([])
                continue
            # Where no way is told, it is as old as the next one that is.
            its_start = np.where(its_start < 0, int(np.median(its_start[its_start >= 0])), its_start)
            found.append(self._cut(shape, its_start, wide[here], heads[here], called[here]))
        return found

    def _cut(self, shape, start, wide, heads, called):
        count, long = len(start), shape.length
        step = long / count
        busy = heads.max(1) + 5
        cuts, first = [0], 0
        for at in range(1, count):
            so_far = (at - first) * step
            ages, crowds = start[first : at + 1], busy[first : at + 1]
            is_other = np.ptp(ages) > SAME_AGE or crowds.max() > SAME_BUSY * crowds.min() or called[at] != called[first]
            if (is_other and so_far >= SHORT and (count - at) * step >= SHORT) or so_far >= LONG:
                cuts.append(at)
                first = at
        pieces = []
        for first, last in zip(cuts, [*cuts[1:], count]):
            line = shape if len(cuts) == 1 else substring(shape, first * step, last * step)
            xy = np.round(shapely.get_coordinates(line), 1)
            both = np.sort(marks(xy[[0, -1]]))
            seed = int(both[0] * 31 + both[1])
            pieces.append(
                Piece(
                    xy,
                    # Nearly all of it is there by then.
                    int(np.percentile(start[first:last], 85)),
                    heads[first:last].mean(0),
                    float(np.median(wide[first:last])),
                    (called[first],),
                    seed,
                )
            )
        return pieces


def over_time(piece, years, dense):
    """
    How far one is from the next in a file at its fullest, and which share of that is there at each date, or nothing where
    that hardly changes. `dense` gives how many are on a metre at each of some years.
    """
    first, last = years
    at = np.unique([first, *(date for date in DATES if first < date < last), min(last, DATES[-1])])
    many = dense(at)
    most = many.max()
    if most <= 0:
        return None, None
    share = many / most
    if share.min() > 0.6:
        return 1 / many.mean(), None
    # Only the dates between which it does not go over evenly are told.
    kept = simplified(at, share, 0.08)
    return 1 / most, told_shares(at, share, kept)


def told_shares(at, share, kept):
    """
    Those shares as a recipe tells them. Before the first date and after the last one they stay as they are, so one that
    changes nothing is left out.
    """
    told = [(int(at[k]), round(float(share[k]), 2)) for k in kept]
    most = len(told) - 1
    return [
        {"date": str(year), "share": much}
        for number, (year, much) in enumerate(told)
        if told[max(number - 1, 0)][1] != much or told[min(number + 1, most)][1] != much
    ]


def simplified(at, share, off):
    """The places of a bent line that are needed so that no other lies further off than so much."""
    kept = [0, len(at) - 1]
    while True:
        straight = np.interp(at, at[kept], share[kept])
        far = np.abs(straight - share)
        worst = int(far.argmax())
        if far[worst] <= off:
            return kept
        kept = sorted([*kept, worst])


def group(xy, aside, apart, speed=None, years=(FIRST, LAST), there=None):
    """A group that goes along a line, or stands there, in some years."""
    told = {"along": rounded(xy), "aside": rounded(aside), "apart": round(float(apart), 1)}
    if speed is not None:
        told["speed"] = speed
    return {**told, **lasting(*years), **({"there": there} if there else {})}


def at_dates(heads, years):
    return np.interp(years, DATES, heads)


def people(streets, lines):
    """The people of today on their lines, from their own time on, and those of earlier dates before them."""
    crowds = defaultdict(list)
    there_and_back = pairs(lines)
    cut = streets.pieces([line["along"] for line in lines])
    for number, (line, pieces) in enumerate(zip(lines, cut)):
        now = year_of(line.get("life", {}).get("start"), FIRST)
        for piece in pieces or [whole(line, now)]:
            dense_now = 1 / line["apart"]
            living = np.maximum(piece.heads, 0)
            before, after = None, None
            for sort, (name, begins, ends) in enumerate(CLOTHES):
                first = max(piece.start, FIRST if begins is None else piece.year(begins, 40 + sort))
                last = LAST if ends is None else piece.year(ends, 41 + sort)
                if last - first < BRIEF:
                    continue
                if name == "people":
                    crowds[name].append(group(piece.xy, line["aside"], line["apart"], line["speed"], (first, last)))
                    continue
                apart, there = over_time(
                    piece, (first, last), lambda at: dense_now * (at_dates(living, at) / max(living[-1], 4)) ** OUT
                )
                if apart is None or apart > 4 * FURTHEST:
                    continue
                aside = line["aside"]
                if apart > FEW:
                    # So few that all can go one way, one file on each side.
                    if there_and_back.get(number, number) < number:
                        continue
                    if len(aside) > 2:
                        sides = [[a for a in aside if a < 0], [a for a in aside if a > 0]]
                        aside = [side[len(side) // 2] for side in sides if side]
                    apart *= len(aside) / (len(line["aside"]) * (2 if number in there_and_back else 1))
                apart = min(max(apart, CLOSEST), FURTHEST)
                crowds[name].append(group(piece.xy, aside, apart, line["speed"], (first, last), there))
    return crowds


def whole(line, start):
    """A line of which the recipe says nothing, as one piece."""
    xy = np.array(line["along"])
    return Piece(xy, start, np.zeros(len(DATES)), 0, ("",), int(marks(xy[:1])[0]))


def pairs(lines):
    """For each of two lines that are the same there and back, the number of the other one."""
    ends, found = {}, {}
    for number, line in enumerate(lines):
        way = (tuple(line["along"][0]), tuple(line["along"][-1]), len(line["along"]))
        other = ends.get((way[1], way[0], way[2]))
        if other is not None:
            found[number], found[other] = other, number
        ends[way] = number
    return found


def vehicles(streets, lines, facts):
    """All that drives and rides, from the first horse to the cars of today."""
    crowds = defaultdict(list)
    there_and_back = pairs(lines)
    cut = streets.pieces([line["along"] for line in lines], names=True)
    for number, (line, pieces) in enumerate(zip(lines, cut)):
        now = year_of(line.get("life", {}).get("start"), FIRST)
        for piece in pieces or [whole(line, now)]:
            change = piece.year(CARS, 50)
            crowds["cars"].append(
                group(piece.xy, line["aside"], line["apart"], line["speed"], (max(change, piece.start), LAST))
            )
            # No horse goes on a motorway. And of the two ways of a street, one tells of both.
            if line["speed"] not in DRIVES or there_and_back.get(number, number) < number:
                continue
            on_rails(crowds, streets, piece, facts, line["speed"])
            is_broad = piece.wide >= BROAD
            aside = BESIDE_RAILS if is_broad else max(piece.wide / 4, 1.3)
            for name, shares in SHARES.items():
                dates, share = zip(*shares)
                first, last = max(piece.start, dates[0]), change if name == "first cars" else dates[-1]
                some = SOME.get(name, 100) / 100
                if last - first < BRIEF or (not is_broad and chance(piece.seed, 60 + len(name)) > some):
                    continue
                more = 1 if is_broad else 1 / some

                def dense(at):
                    lived = (at_dates(piece.heads, at) / CROWDED) ** DRIVEN
                    return more * lived * np.interp(at, dates, share) / DRIVES[line["speed"]] / 2

                apart, there = by_share(piece, (first, last), dates, dense)
                if apart is None:
                    continue
                goes_both_ways = apart < FURTHEST / 2 or name != "riders"
                if apart > FURTHEST:
                    # So few that all can go one way.
                    goes_both_ways, apart = False, apart / 2
                if apart > 3 * FURTHEST:
                    continue
                ways = (piece.xy, piece.xy[::-1]) if goes_both_ways else (piece.xy,)
                for xy in ways:
                    crowds[name].append(group(xy, [aside], max(apart, 9), PACE[name], (first, last), there))
    return crowds


def by_share(piece, years, dates, dense):
    """As `over_time`, but with the dates at which the share of something bends as well."""
    first, last = years
    at = np.unique([first, *(date for date in (*DATES, *dates) if first < date < last), min(last, DATES[-1])])
    many = dense(at)
    most = many.max()
    if most <= 0:
        return None, None
    share = many / most
    if share.min() > 0.6:
        return 1 / many.mean(), None
    kept = simplified(at, share, 0.08)
    return 1 / most, told_shares(at, share, kept)


def on_rails(crowds, streets, piece, facts, speed):
    """The horse cars, the cars on rails and the omnibuses of a piece of a street."""
    land = streets.town.land_of(piece.xy[len(piece.xy) // 2][None])[0]
    street = piece.names[0]
    told = facts["cars on rails"].get(land)
    if told:
        years = next((line["years"] for line in told if street in line["on"]), None)
    else:
        elsewhere = facts["cars on rails elsewhere"]
        # All of a street has a line or none has.
        luck = int(marks(np.array([[len(street), sum(map(ord, street)) % 9973]]))[0])
        has_one = street and speed in (9, 10) and piece.wide >= BROAD and chance(luck, 70) < elsewhere["share"]
        years = has_one and [
            int(a + (b - a) * chance(luck, 71 + at)) for at, (a, b) in enumerate((elsewhere[k] for k in ("first", "electric", "last")))
        ]
    if years:
        opened, wires, closed = max(years[0], piece.start), years[1], years[2]
        both = (piece.xy, piece.xy[::-1])
        if wires - opened >= BRIEF:
            crowds["horse cars"] += [group(xy, [RAILS], 210, 2.7, (opened, wires)) for xy in both]
        if closed - max(opened, wires) >= BRIEF:
            crowds["streetcars"] += [group(xy, [RAILS], 240, 4.5, (max(opened, wires), closed)) for xy in both]
    for line in facts["omnibuses"].get(land, []):
        if street in line["on"]:
            first, last = max(line["years"][0], piece.start), line["years"][1]
            if last - first >= BRIEF:
                aside = BESIDE_RAILS if piece.wide >= BROAD else max(piece.wide / 4, 1.3)
                crowds["omnibuses"] += [group(xy, [aside], line["apart"], 2.4, (first, last)) for xy in (piece.xy, piece.xy[::-1])]


def left_cars(streets, lines):
    """The cars that people leave in the streets: the first ones, and then those of today."""
    crowds = defaultdict(list)
    for line, pieces in zip(lines, streets.pieces([line["along"] for line in lines])):
        now = year_of(line.get("life", {}).get("start"), FIRST)
        for piece in pieces or [whole(line, now)]:
            begins, change = max(piece.start, piece.year(LEFT, 80)), piece.year(CARS, 50)
            crowds["parked cars"].append(group(piece.xy, line["aside"], line["apart"], None, (max(change, begins), LAST)))
            if change - begins >= BRIEF:
                crowds["first cars parked"].append(group(piece.xy, line["aside"], 2.2 * line["apart"], None, (begins, change)))
    return crowds


def lamps(streets, lines):
    """The lamps of the streets: a flame at first, and later electric light."""
    crowds = defaultdict(list)
    for line, pieces in zip(lines, streets.pieces([line["along"] for line in lines])):
        now = year_of(line.get("life", {}).get("start"), FIRST)
        for piece in pieces or [whole(line, now)]:
            wires = max(piece.start, piece.year(BRIGHT if line["apart"] < 40 else BRIGHT_LATER, 90))
            crowds["lamps"].append(group(piece.xy, line["aside"], line["apart"], None, (wires, LAST)))
            years = np.arange(FIRST_LAMPS, wires)
            lit = years[(at_dates(piece.heads, years) >= LIT) & (years >= piece.start)] if len(years) else years
            if len(lit) and wires - lit[0] >= BRIEF:
                crowds["gas lamps"].append(group(piece.xy, line["aside"], line["apart"], None, (int(lit[0]), wires)))
    return crowds


def names_of(ways, plane):
    """A function that gives the name of the street that each of some places lies in."""
    table = parquet.read_table(ways, columns=["names", "subtype", "class", "geometry"])
    held = [(names or {}).get("primary") or "" for names in table["names"].to_pylist()]
    is_street = np.array([a == "road" and b not in ("footway", "path", "steps", "cycleway", "service") for a, b in zip(table["subtype"].to_pylist(), table["class"].to_pylist())])
    names = np.array(held, object)[is_street]
    tree = shapely.STRtree(plane.flatten(shapely.from_wkb(table["geometry"].to_numpy(zero_copy_only=False)[is_street])))

    def named(places):
        found = np.full(len(places), "", object)
        at, way = tree.query_nearest(shapely.points(places), max_distance=3, all_matches=False)
        found[at] = names[way]
        return found

    return named


def crowds_in(folder):
    """The groups of each crowd of today, out of all files of a folder."""
    crowds = defaultdict(list)
    for path in sorted(folder.glob("*.json")):
        told = json.loads(path.read_text())
        for crowd in (told[0] if isinstance(told, list) else told).get("crowds", []):
            crowds[crowd["name"]] += crowd["groups"]
    return crowds


def by_squares(crowds):
    """The groups of all crowds, by the square of the town in which the middle of each lies."""
    squares = defaultdict(lambda: defaultdict(list))
    for name, groups in crowds.items():
        for told in groups:
            xy = np.array(told.get("along") or told.get("within") or [one[:2] for one in told["stand"]])
            x, y = xy[len(xy) // 2]
            squares[f"{int((y + 32000) // SQUARE):03d}-{int((x + 32000) // SQUARE):03d}"][name].append(told)
    return squares


# In which years the boats of today came in.
BOATS_OF_TODAY = {
    "ferries": (1986, 2017),
    "great ferries": (1905, 1905),
    "tugs": (1950, 1950),
    "barges": (1950, 1950),
    "yachts": (1948, 1965),
    "sails": (1900, 1930),
}
# What each crowd looks like, and what it is made of. The recipe of the ground names them.
LOOKS = {
    "people in breeches or gowns": ("person in breeches or gown", None),
    "people in tall hats or bonnets": ("person in tall hat or bonnet", None),
    "people in soft hats": ("person in soft hat", None),
    "riders": ("rider", None),
    "carts": ("cart", "wood"),
    "coaches": ("coach", "wood"),
    "omnibuses": ("omnibus", "wood"),
    "horse cars": ("horse car", "wood"),
    "streetcars": ("streetcar", "wood"),
    "first cars": ("early car", "steel"),
    "first cars parked": ("early car", "steel"),
    "gas lamps": ("gas lamp", "steel"),
    "canoes": ("canoe", "wood"),
    "sloops": ("sloop", "wood"),
    "sloops at rest": ("sloop", "wood"),
    "sailing ships": ("sailing ship", "wood"),
    "ships at rest": ("ship at rest", "wood"),
    "steamboats": ("steamboat", "wood"),
    "steam ferries": ("steam ferry", "wood"),
    "liners at rest": ("liner", "steel"),
    "old trees": ("broadleaf", "wood"),
    "old firs": ("conifer", "wood"),
}
# The trees of the woods that stood there before the town: how high they are and how wide, and how much further apart than the
# others those stand that keep their needles.
OAKS = {"high": [8, 30], "wide": [6, 14]}
FIRS = {"high": [12, 36], "wide": [6, 9]}
FEWER = 3
# Everybody who works on a part of the lines has these.
SHARED = {}


def _work(task):
    name, first, last = task
    streets, facts, today = SHARED["streets"], SHARED["facts"], SHARED["today"]
    if name == "afloat":
        crowds = afloat(streets.town, facts, SHARED["plane"])
        for boat, told in of_today(today, BOATS_OF_TODAY):
            crowds[boat].append(told)
        return dict(crowds)
    lines = today[name][first:last]
    if name == "cars":
        return dict(vehicles(streets, lines, facts))
    return dict({"people": people, "parked cars": left_cars, "lamps": lamps}[name](streets, lines))


def old_woods(town, lands, told):
    """
    The trees of the woods that were there before the town, each wood for as long as it stood. `told` says how far apart they
    stand in each land and so far round it. The first that fits a wood holds.
    """
    crowds = defaultdict(list)
    patches = town.patches["old woods"]
    shapes = np.array([shape for shape, *_ in patches])
    left = np.ones(len(patches), bool)
    for wood in told:
        land = shapely.buffer(lands[wood["land"]], wood["round it"])
        shapely.prepare(land)
        for at in np.flatnonzero(left & shapely.intersects(land, shapes)):
            shape, first, last = patches[at]
            line = {"within": rounded(shapely.get_coordinates(shape)[:-1])}
            for name, apart, size in (("old trees", wood["apart"], OAKS), ("old firs", FEWER * wood["apart"], FIRS)):
                if shape.area > apart * apart:
                    crowds[name].append({**line, "apart": apart, **size, **lasting(first, last)})
            left[at] = False
    return crowds


def tasks_of(today, some=12000):
    """The work in parts that can be done side by side. A line and the same line back stay together."""
    yield "afloat", 0, 0
    for name in ("cars", "people", "parked cars", "lamps"):
        first, count = 0, len(today[name])
        while first < count:
            last = min(first + some, count)
            while last < count and today[name][last]["along"][0] == today[name][last - 1]["along"][-1]:
                last += 1
            yield name, first, last
            first = last


def main():
    asked = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    for name in ("recipe", "today", "facts", "ways", "areas", "out"):
        asked.add_argument(name, type=Path)
    asked = asked.parse_args()
    began = time.time()
    facts = json.loads(asked.facts.read_text())
    plane = Plane(*facts["middle"])
    lands = lands_of(asked.areas, plane, facts["people"])
    town = TownByDate(asked.recipe, lands, facts["people"])
    SHARED.update(streets=Streets(town, names_of(asked.ways, plane)), facts=facts, today=crowds_in(asked.today), plane=plane)
    print(f"{len(town.lines):,} ways and {len(town.houses):,} houses read in {time.time() - began:.0f} s")
    crowds = defaultdict(list)
    with ProcessPoolExecutor(mp_context=multiprocessing.get_context("fork")) as pool:
        for part in pool.map(_work, tasks_of(SHARED["today"])):
            for name, groups in part.items():
                crowds[name] += groups
    for name, groups in old_woods(town, lands, facts["woods"]).items():
        crowds[name] += groups
    for name, groups in crowds.items():
        print(f"{len(groups):8,} groups of {name}")
    asked.out.mkdir(parents=True, exist_ok=True)
    source = [{"source": facts["source"], "sure": "example", "facts": ["crowds"]}]
    for name, held in by_squares(crowds).items():
        told = [{"name": crowd, "groups": groups} for crowd, groups in held.items()]
        square = {"more ground": facts["town"], "crowds": told, "evidence": source}
        (asked.out / f"{name}.json").write_text(json.dumps([square], separators=(",", ":")))
    looks = [{"name": name, "look": look, **({"material": of} if of else {})} for name, (look, of) in LOOKS.items() if name in crowds]
    (asked.out / "looks.json").write_text(json.dumps(looks, indent=1))
    print(f"Done in {time.time() - began:.0f} s")


def lands_of(areas, plane, people):
    """The parts of a town whose people were counted, by the names that the facts give them."""
    table = parquet.read_table(areas, columns=["names", "subtype", "class", "geometry"])
    lands = {}
    for names, kind, sort, shape in zip(*(table[name].to_pylist() for name in ("names", "subtype", "class", "geometry"))):
        name = names["primary"].removesuffix(" County")
        if kind == "county" and sort == "land" and name in people:
            land = shapely.simplify(plane.flatten(shapely.from_wkb(shape)), 5)
            lands[name] = shapely.union(lands[name], land) if name in lands else land
    return lands


if __name__ == "__main__":
    main()
