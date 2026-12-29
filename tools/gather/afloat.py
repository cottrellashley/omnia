"""
The boats of a town at every date: ferries on their lines, ships along the piers, and all others on rounds along the shores.

The recipe of a town says which water and which piers there were in each year. Land that was made later was water before, so
a boat keeps to what was water, and clear of piers, in all the years in which it goes there.
"""

from collections import defaultdict

import numpy as np
import shapely

from by_date import lasting
from crowds import SHORE, marks, rounded, there_and_back, tidy
from plane import chance

# Boats are laid out in this box round the middle of a town, in metres.
AROUND = (-14000, -16000, 16000, 23000)
# The ages of the boats: how many of a hundred rounds have any at all, and how many of a hundred of these each sort has, how
# fast it goes, and how far it is from one to the next.
AGES = (
    ((1624, 1700), 4, {"canoes": (45, 1.5, 1500), "sloops": (40, 2.4, 3200), "sailing ships": (15, 2.2, 7000)}),
    ((1700, 1810), 14, {"canoes": (8, 1.5, 3000), "sloops": (67, 2.4, 1500), "sailing ships": (25, 2.4, 3000)}),
    ((1810, 1860), 45, {"sloops": (55, 2.6, 800), "sailing ships": (25, 2.6, 1500), "steamboats": (20, 4.5, 2600)}),
    ((1860, 1912), 70, {"sloops": (45, 2.6, 700), "sailing ships": (15, 2.6, 1500), "tugs": (28, 3.5, 900), "steamboats": (12, 5, 2600)}),
    ((1912, 1950), 60, {"tugs": (50, 4, 900), "barges": (25, 2.5, 1300), "sloops": (10, 2.6, 1500), "steamboats": (15, 5, 3600)}),
)
# Up to this year each age ends with many more boats than it began with.
GROWS = 1800
# How far from land their rounds lie, in metres. Canoes keep to the first of them.
ROUNDS = (60, 120, 200, 300, 430, 600, 800, 1050)
# On the lines of ferries: how far to the right of its line each sort keeps, and how wide it turns, in metres, how fast it
# goes, and how far it is from one to the next.
BY_SAIL, BY_STEAM = ("sloops", 12, 24, 2, 1500), ("steam ferries", 24, 42, 3.6, 900)
# Which ships lie along a pier that is at least so long, in which years, how many of a hundred sides of piers have any, and
# how long and how wide a ship is with the room that it needs, in metres.
AT_PIERS = (
    ("sloops at rest", (1650, 1870), 40, 30, 30, 7),
    ("ships at rest", (1700, 1908), 40, 50, 48, 10),
    ("liners at rest", (1902, 1966), 200, 22, 226, 27),
)
FENDER = 1.5
# A young town has few piers, and those are short. A sloop lies along each, and reaches out past its end.
SHORT = {"until": 1760, "least": 9, "sloop": 24, "wide": 7}


def afloat(town, facts, plane):
    """The boats of all dates before today, as groups of crowds."""
    crowds = defaultdict(list)
    ferries(crowds, town, facts["ferries"], plane)
    rounds(crowds, town, facts["ferries"], plane)
    at_piers(crowds, town)
    return crowds


def near(shapes, box):
    shapes = np.array(shapes, object)
    return shapes[shapely.intersects(shapes, box)] if len(shapes) else shapes


def open_water(town, first, last, box=None):
    """Where a boat can go in all of some years: what is still water in the last of them, without any pier of those years."""
    box = box or shapely.box(*AROUND)
    wet = shapely.intersection(shapely.union_all(shapely.make_valid(near(town.standing("water", last - 1), box))), box)
    piers = [shape for shape, start, end in town.patches.get("piers", []) if start < last and end > first]
    decks = shapely.buffer(near(piers, box), 1)
    return shapely.simplify(shapely.difference(wet, shapely.union_all(decks)), 1)


def ferries(crowds, town, lines, plane):
    """Each line of ferries, first under sail and then under steam."""
    for _, here, there, start, steam, end in lines:
        way = shapely.LineString(np.round(plane.of(np.array([here, there], float)), 1))
        for (name, side, turn, speed, apart), first, last in ((BY_SAIL, start, steam), (BY_STEAM, steam, end)):
            if last - first < 3:
                continue
            around = shapely.box(*way.buffer(400).bounds)
            room = shapely.buffer(open_water(town, first, last, around), -(8 + turn))
            pieces = [piece for piece in shapely.get_parts(shapely.intersection(way, room)) if piece.length > 120]
            if not pieces:
                print(f"No room for a ferry from {here} to {there} in {first}.")
                continue
            line = shapely.LineString([pieces[0].coords[0], pieces[-1].coords[-1]])
            line = line if shapely.covers(room, line) else max(pieces, key=lambda piece: piece.length)
            crowds[name].append(round_of(there_and_back(line, side, turn), speed, apart, (first, last)))


def of_today(crowds, began):
    """The boats of today, each sort from the years on in which its own came in. `crowds` holds their groups."""
    for name, years in began.items():
        for told in crowds.get(name, []):
            who = marks(np.array(told["along"][:1]))[0]
            year = int(years[0] + (years[1] - years[0]) * float(chance(who, 9)))
            yield name, {**told, "life": {"start": str(year)}}


def round_of(ring, speed, apart, years):
    """A group that goes round and round, with as many of them as come nearest to the distance that they should have."""
    count = max(round(ring.length / apart), 1)
    told = {"along": rounded(tidy(shapely.get_coordinates(ring))), "bends": "smoothly", "apart": round(ring.length / count, 1)}
    return {**told, "speed": speed, **lasting(*years)}


def rounds(crowds, town, lines, plane):
    """All that sails or steams along the shores, age by age."""
    for number, ((first, last), used, sorts) in enumerate(AGES):
        water = shapely.buffer(open_water(town, first, last), -SHORE)
        ways = [np.array([here, there], float) for _, here, there, start, _, end in lines if start < last and end > first]
        # They stay out of the way of the ferries.
        lanes = shapely.union_all([shapely.LineString(plane.of(way)).buffer(75) for way in ways])
        calm = shapely.difference(water, lanes)
        names = list(sorts)
        shares = np.cumsum([share for share, *_ in sorts.values()]) / 100
        for far in ROUNDS:
            # Without the necks that are too narrow to turn in, and round at its corners.
            level = shapely.buffer(shapely.buffer(shapely.buffer(calm, SHORE - far - 40), 80), -40)
            for ring in shapely.get_parts(shapely.boundary(level)):
                if ring.length < 900 or not shapely.covers(water, ring):
                    continue
                who = marks(shapely.get_coordinates(shapely.centroid(ring)))[0] + number
                # Few boats went there at first. The long rounds, which lie on the open water, always have some.
                if chance(who, 5) * 100 > used * (4 if ring.length > 9000 else 1):
                    continue
                name = names[min(int(np.searchsorted(shares, chance(who, 6), side="right")), len(names) - 1)]
                if name == "canoes" and far > ROUNDS[1]:
                    name = "sloops"
                if name in ("steamboats", "sailing ships") and (far < ROUNDS[1] or ring.length < 3000):
                    name = "sloops" if "sloops" in sorts else "tugs"
                _, speed, apart = sorts[name]
                line = ring if chance(who, 7) < 0.5 else shapely.reverse(ring)
                told = round_of(line, speed, apart, (first, last))
                if first < GROWS:
                    # There were hardly any in the first years.
                    told["there"] = [{"date": str(max(first, 1625)), "share": 0.1 if number == 0 else 0.4}, {"date": str(last), "share": 1}]
                crowds[name].append(told)


def beside_a_short_one(pier, rim, lengths, wet):
    """The line that a sloop lies along beside a pier that is shorter than itself, or nothing where it has no water."""
    for at in np.flatnonzero(lengths > lengths.max() - 0.01):
        ends = rim[at], rim[(at + 1) % 4]
        for one, other in (ends, ends[::-1]):
            way = (other - one) / lengths[at]
            out = np.array([way[1], -way[0]])
            if out @ (rim.mean(0) - one) > 0:
                out = -out
            begins = other - way * min(lengths[at] - 1, 0.6 * SHORT["sloop"]) + out * (SHORT["wide"] / 2 + FENDER)
            line = np.array([begins, begins + way * SHORT["sloop"]])
            if shapely.covers(wet, shapely.LineString(line).buffer(SHORT["wide"] / 2, cap_style="flat").difference(pier)):
                return line
    return None


def at_piers(crowds, town):
    """The ships that lie along the sides of the piers, each as long as its pier and its own time last."""
    box = shapely.box(*AROUND)
    piers = [one for one in town.patches.get("piers", []) if one[0].intersects(box)]
    if not piers:
        return
    shapes, starts, ends = np.array([one[0] for one in piers], object), *np.array([one[1:] for one in piers]).T
    tree, water = shapely.STRtree(shapes), {}
    for shape, start, end in piers:
        rim = shapely.get_coordinates(shapely.minimum_rotated_rectangle(shape))[:4]
        sides = np.roll(rim, -1, 0) - rim
        lengths = np.hypot(*sides.T)
        long, broad = lengths.max(), lengths.min()
        # What fills less of its box is no pier with straight sides.
        if long > 420 or broad > 60 or shape.area < 0.8 * long * broad:
            continue
        if SHORT["least"] <= long < AT_PIERS[0][2] and start < SHORT["until"] - 5:
            until = min(end, SHORT["until"])
            wet = shapely.union_all(shapely.make_valid(near(town.standing("water", (start + until) // 2), shape.buffer(80))))
            line = beside_a_short_one(shape, rim, lengths, wet)
            if line is not None:
                told = {"along": rounded(line), "apart": round(SHORT["sloop"] - 0.05, 1)}
                crowds["sloops at rest"].append({**told, **lasting(start, until)})
        for name, (begins, stops), least, share, one, wide in AT_PIERS:
            first, last = max(start, begins), min(end, stops)
            if long < least or last - first < 5:
                continue
            middle = (first + last) // 2
            ten = middle // 10 * 10
            if ten not in water:
                water[ten] = shapely.union_all(shapely.make_valid(near(town.standing("water", ten + 5), box)))
                shapely.prepare(water[ten])
            beside = tree.query(shape, predicate="dwithin", distance=wide + 4)
            others = shapely.union_all(shapes[[at for at in beside if starts[at] <= middle < ends[at] and shapes[at] is not shape]])
            for at in np.flatnonzero(lengths > long - 0.01):
                way = sides[at] / long
                out = np.array([way[1], -way[0]])
                if out @ (rim.mean(0) - rim[at]) > 0:
                    out = -out
                who = marks((rim[at] + rim[(at + 1) % 4])[None] / 2)[0]
                # A young town has few piers, and all that come lie there.
                if chance(who, 20 + len(name)) * 100 > (share if middle >= GROWS - 100 else 100):
                    continue
                line = np.array([rim[at] + way * 1, rim[at] + way * (long - 1)]) + out * (wide / 2 + FENDER)
                berth = shapely.LineString(line).buffer(wide / 2, cap_style="flat")
                if not shapely.covers(water[ten], berth) or shapely.intersects(others, berth):
                    # At the shore there may be no room. Then the ships lie at the head of the pier.
                    halves = [np.array([line[0], line.mean(0)]), np.array([line.mean(0), line[1]])]
                    free = [
                        half
                        for half in halves
                        if long / 2 >= one * 0.9
                        and shapely.covers(water[ten], shapely.LineString(half).buffer(wide / 2, cap_style="flat"))
                        and not shapely.intersects(others, shapely.LineString(half).buffer(wide / 2, cap_style="flat"))
                    ]
                    if not free:
                        continue
                    line = free[0]
                line = line if chance(who, 31) < 0.5 else line[::-1]
                room = float(np.hypot(*(line[-1] - line[0])))
                many = max(int(room / one), 1)
                told = {"along": rounded(line), "apart": round(room / many - 0.05, 1)}
                crowds[name].append({**told, **lasting(first, last)})
