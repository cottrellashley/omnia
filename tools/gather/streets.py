"""The streets of a town as lines from end to end, for all that goes along them: how wide they are, what they cross."""

from collections import defaultdict
from dataclasses import dataclass
from itertools import combinations

import numpy as np
import shapely
from shapely.ops import substring

from ground import PATHS, STREETS, Room, stretches
from raw import Square

# The sort of each class of street that cars drive through. A line goes on only into a street of its own sort.
SORTS = {
    "motorway": "fast",
    "trunk": "fast",
    "primary": "main",
    "secondary": "main",
    "tertiary": "main",
    "residential": "side",
    "unclassified": "side",
    "living_street": "side",
}
WALKS = ("footway", "path", "pedestrian")
# How far a line turns at most where it goes on into the next street, in degrees.
TURN = 35
# How much wider one street of a line is at most than another, in metres.
WIDER = 6
SHUT = {"is_tunnel", "is_under_construction", "is_abandoned", "is_indoor"}


@dataclass
class Street:
    """A piece of a street, as the map has it. Where cars go one way only, its corners come in that order."""

    xy: np.ndarray
    kind: str
    sort: str
    is_one_way: bool
    width: float
    # The width of the pavement on each side of it, and from house to house.
    walk: float
    gap: float
    # How far it reaches to the left and to the right of its line. Two streets side by side share the way between them.
    left: float = 0
    right: float = 0

    @property
    def length(self):
        return shapely.LineString(self.xy).length


def streets_of(raw, years):
    """The streets that cars drive through, without their tunnels, and the other ways that open into them."""
    # What drives beside a line has to stay on the ground as well.
    rim = shapely.Point(0, 0).buffer(raw.reach - 12, quad_segs=180)
    shapes, held = raw.table(
        "segment", "subtype", "class", "subclass", "road_flags", "level_rules", "width_rules", "access_restrictions"
    )
    found = []
    rows = np.flatnonzero(np.isin(held["class"], [*STREETS]) & (held["subtype"] == "road"))
    # By squares, so that the houses round no more than one of them are held at a time.
    home, room = None, None
    for at in rows[np.argsort(held["home"][rows], kind="stable")]:
        if held["home"][at] != home:
            home = held["home"][at]
            room = Room(Square(raw, home), years)
        kind, part = held["class"][at], held["subclass"][at] or ""
        if part in ("driveway", "parking_aisle"):
            continue
        way = way_of(held["access_restrictions"][at])
        given = next((rule["value"] for rule in held["width_rules"][at] or [] if rule.get("value")), None)
        for run in open_runs(shapes[at], held["road_flags"][at], held["level_rules"][at]):
            sizes = min(room.for_street(piece, kind, part, "is_link" in flags, given) for piece, flags in run)
            is_link = any("is_link" in flags for _, flags in run)
            sort = SORTS.get(kind, "other") + (" link" if is_link else "")
            whole = shapely.LineString(np.concatenate([shapely.get_coordinates(piece) for piece, _ in run]))
            for piece in shapely.get_parts(shapely.intersection(whole, rim)):
                if piece.geom_type != "LineString" or piece.length < 0.5:
                    continue
                xy = shapely.get_coordinates(piece)
                xy = xy[np.r_[True, np.any(np.diff(xy, axis=0) != 0, axis=1)]]
                street = Street(xy[::-1] if way == -1 else xy, kind, sort, bool(way), *sizes)
                found.append((at, kind in SORTS and way is not None, street))
    # In the order of the map, so that nothing hangs on how the ground was cut into squares.
    found.sort(key=lambda one: one[0])
    streets, others = ([street for _, drives, street in found if drives == these] for these in (True, False))
    share_the_way(streets, others)
    return streets, others


def walks_of(raw, houses):
    """The ways on which only people go, under the open sky. The pavements beside streets are not among them."""
    tree = shapely.STRtree(houses)
    rim = shapely.Point(0, 0).buffer(raw.reach - 3, quad_segs=180)
    shapes, held = raw.table("segment", "subtype", "class", "subclass", "road_flags", "level_rules")
    walks = []
    for at in np.flatnonzero(np.isin(held["class"], WALKS) & (held["subtype"] == "road")):
        if held["subclass"][at] in ("sidewalk", "crosswalk", "cycle_crossing"):
            continue
        kind = held["class"][at]
        for run in open_runs(shapes[at], held["road_flags"][at], held["level_rules"][at]):
            whole = shapely.LineString(np.concatenate([shapely.get_coordinates(piece) for piece, _ in run]))
            through = houses[tree.query(whole, predicate="intersects")]
            walks += [
                Street(shapely.get_coordinates(piece), kind, kind, False, PATHS[kind], 0, 0)
                for piece in shapely.get_parts(
                    shapely.difference(shapely.intersection(whole, rim), shapely.union_all(through))
                )
                if piece.geom_type == "LineString" and piece.length > 0.5
            ]
    return walks


def way_of(rules):
    """1 where cars go only along a line, -1 where they go only against it, 0 for both ways, and None for no cars."""
    way = 0
    for rule in rules or []:
        when = rule.get("when") or {}
        if rule.get("access_type") != "denied" or when.get("vehicle") or when.get("during"):
            continue
        is_for_cars = not when.get("mode") or {"car", "motor_vehicle"} & set(when["mode"])
        if is_for_cars and not when.get("heading"):
            return None
        if is_for_cars:
            way = {"backward": 1, "forward": -1}[when["heading"]]
    return way


def open_runs(line, flags, levels):
    """The runs of a line that lie under the open sky and are open, each as its stretches and what is said of them."""
    runs = [[]]
    for piece, said, level in stretches(line, flags, levels):
        if said & SHUT or level < 0:
            runs.append([])
        else:
            runs[-1].append((piece, said))
    return [run for run in runs if run]


def share_the_way(streets, others, step=12):
    """
    Finds how far each street reaches to both sides of its line. The two sides of a broad street are often two lines on
    the map, with one way each, and closer together than either is wide.
    """
    every = [*streets, *others]
    if not every:
        return
    lines = np.array([shapely.LineString(street.xy) for street in every])
    long, wide = shapely.length(lines), np.array([street.width for street in every])
    counts = np.maximum((long / step).astype(int), 1)
    whose = np.repeat(np.arange(len(lines)), counts)
    share = np.concatenate([(np.arange(count) + 0.5) / count for count in counts])
    places, ahead = along(lines[whose], share * long[whose])
    points = shapely.points(places)
    one, two = shapely.STRtree(lines).query(points, predicate="dwithin", distance=wide.max())
    one, two = one[whose[one] != two], two[whose[one] != two]
    there, its_way = along(lines[two], shapely.line_locate_point(lines[two], points[one]))
    over = there - places[one]
    far = np.hypot(*over.T)
    to_right = over[:, 0] * ahead[one][:, 1] - over[:, 1] * ahead[one][:, 0]
    is_beside = (np.abs((ahead[one] * its_way).sum(1)) > 0.9) & (np.abs(to_right) > 0.9 * far) & (far > 2)
    for name, is_here in (("left", to_right < 0), ("right", to_right > 0)):
        half = wide[whose] / 2
        np.minimum.at(half, one[is_beside & is_here], far[is_beside & is_here] / 2)
        for street, its in zip(every, np.split(half, np.cumsum(counts)[:-1])):
            setattr(street, name, float(np.percentile(its, 25)))


def along(lines, far):
    """The places so far along some lines, and the way that each line runs there."""
    before, after = (
        shapely.get_coordinates(shapely.line_interpolate_point(lines, at)) for at in (np.maximum(far - 1, 0), far + 1)
    )
    way = after - before
    return shapely.get_coordinates(shapely.line_interpolate_point(lines, far)), way / np.maximum(
        np.hypot(*way.T), 1e-9
    )[:, None]


def lines_of(streets):
    """
    The streets put together into long lines: each goes on into the street into which it turns the least. A line is a
    list of streets, each with whether its corners come in the order of the line.
    """
    meetings = defaultdict(list)
    for at, street in enumerate(streets):
        for end in (0, 1):
            meetings[mark(street.xy[-end])].append((at, end))
    pairs = []
    for meeting in meetings.values():
        for (one, end), (two, start) in combinations(meeting, 2):
            a, b = streets[one], streets[two]
            if one == two or a.sort != b.sort or a.is_one_way != b.is_one_way or (a.is_one_way and end == start):
                continue
            turn = np.degrees(np.arccos(np.clip(-outward(a.xy, end) @ outward(b.xy, start), -1, 1)))
            if turn < TURN and abs(a.width - b.width) <= WIDER:
                pairs.append((turn, (one, end), (two, start)))
    follows = {}
    for _, one, two in sorted(pairs):
        if one not in follows and two not in follows:
            follows[one], follows[two] = two, one
    lines, taken = [], set()
    for at in range(len(streets)):
        if at in taken:
            continue
        # Back to where the line begins, and from there to its end.
        here = (at, 0)
        while here in follows and follows[here][0] != at:
            here = other_end(follows[here])
        line, widths = [], []
        while here and here[0] not in taken:
            taken.add(here[0])
            widths.append(streets[here[0]].width)
            if max(widths) - min(widths) > WIDER:
                lines.append(line)
                line, widths = [], widths[-1:]
            line.append((here[0], here[1] == 0))
            here = follows.get(other_end(here))
        lines.append(line)
    return lines


def other_end(end):
    return end[0], 1 - end[1]


def mark(place):
    return round(place[0] * 10), round(place[1] * 10)


def outward(xy, end, reach=8):
    """The way in which a line leaves one of its ends, as it runs over its last few metres."""
    line = xy if end else xy[::-1]
    far = np.hypot(*(line - line[-1]).T)
    way = line[-1] - line[np.flatnonzero(far >= min(reach, far.max()))[-1]]
    return way / max(np.hypot(*way), 1e-9)


def blocks_of(streets, others, lines, back):
    """
    The pieces of each street between two crossings. Each ends some way before the kerb of the widest street that it
    meets there.
    """
    line_of = {at: number for number, line in enumerate(lines) for at, _ in line}
    meetings = defaultdict(list)
    for at, street in enumerate([*streets, *others]):
        last = len(street.xy) - 1
        for corner, place in enumerate(street.xy):
            meetings[mark(place)].append((line_of.get(at, -at - 1), street.width, 1 if corner in (0, last) else 2))
    blocks = []
    for at, street in enumerate(streets):
        whole = shapely.LineString(street.xy)
        far = np.r_[0, np.cumsum(np.hypot(*np.diff(street.xy, axis=0).T))]
        stops = [(0.0, 0.0)]
        for place, here in zip(street.xy, far):
            meeting = meetings[mark(place)]
            if sum(arms for _, _, arms in meeting) > 2:
                widths = [width for number, width, _ in meeting if number != line_of[at]]
                stops.append((float(here), max(widths, default=street.width) / 2 + back))
        stops.append((whole.length, 0.0))
        for (start, after), (end, before) in zip(stops[:-1], stops[1:]):
            if end - before - start - after > 0:
                blocks.append((at, substring(whole, start + after, end - before)))
    return blocks
