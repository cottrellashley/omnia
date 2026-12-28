"""What stands and moves in a town in great numbers: trees, each at its own place, and what a line lays out by rule."""

from dataclasses import replace

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
from shapely.ops import substring

from habits import MADE_OF, SINCE
from plane import Grid, chance
from raw import numbers, outlines, polygons, words
from streets import blocks_of, lines_of, streets_of, walks_of

# How high the crowns are from and up to, and how far from its top such a crown has no other. All in metres.
CROWNS = ((3, 6, 2), (6, 10, 3), (10, 16, 4), (16, 60, 5))
# A tree of the map that stands nearer than this to a crown of the grid is that crown.
SAME_TREE = 3.2
# A tree that seems to stand on a carriageway, but no further from its kerb than this, grows beside it.
BY_THE_KERB = 2.0

# The cars on a metre of one lane of a street of each class, and how fast they go, in metres a second.
TRAFFIC = {
    "motorway": (0.017, 22),
    "trunk": (0.017, 22),
    "primary": (0.017, 10),
    "secondary": (0.015, 9),
    "tertiary": (0.010, 8),
    "residential": (0.004, 6.5),
    "unclassified": (0.004, 6.5),
    "living_street": (0.0012, 6.5),
}
ON_A_RAMP = 11
LANE, KERB = 3, 0.3
# Cars are parked along streets of these classes that are wider than this and have houses on them. All in metres.
PARKING = ("residential", "tertiary", "secondary", "unclassified", "living_street")
PARKED, PARKED_APART, WIDE_ENOUGH, AMONG_HOUSES = 2.1, 7.1, 6.4, 45
# A street with two ways has cars on both sides only if it is wider than this.
WIDE_FOR_BOTH = 8.4
# A street has lamps on one side only up to this width, and more of them if it is of one of these classes.
ONE_SIDE = 9
BRIGHT = ("primary", "secondary", "trunk", "motorway")
# How far it is from one to the next in a file of people, in metres, where the houses are as high as BUILT. People keep
# closer together among higher houses, and further apart among lower ones, within these limits.
PEOPLE = {
    "primary": 16,
    "secondary": 20,
    "tertiary": 28,
    "residential": 45,
    "unclassified": 45,
    "living_street": 30,
    "pedestrian": 16,
    "footway": 60,
    "path": 80,
    "square": 24,
}
BUILT, CLOSEST, FURTHEST, PACE = 8, 6, 90, 1.35
# A pavement that is wider than this has two files of people each way.
WIDE_WALK = 4.5
# Paths that are shorter than this lie empty.
LONG_WALK = 60

# How near the course of a boat comes to land and to piers, in metres.
SHORE = 26
# How far to the right of its line a ferry keeps, and how wide the turn at its ends is: its radius. All in metres.
FERRIES = {"ferry": (17.5, 30), "great ferry": (25, 60)}
FERRY_SPEED, FERRIES_APART = 8, 2500
# A great ferry goes further than this over the ground, or leaves it, and lands at a hall of so many square metres.
FAR, GREAT_HALL = 5000, 3000
# How far from land the rounds of other boats lie, in metres.
ROUNDS = (70, 130, 210, 320, 480, 700, 1000)
# How many of a hundred rounds each sort of boat has, how fast it goes, and how far it is from one to the next.
BOATS = {"tug": (20, 4.5, 1600), "barge": (12, 3, 1900), "yacht": (36, 6, 1300), "sail": (32, 3.5, 1100)}


def crowds_of(raw, buildings, layers, years, since, habits):
    """
    The crowds of a town as records of a recipe. The buildings and the layers are those of its ground, it is shown from a
    year on, and it has the habits of its region.
    """
    town = Town(raw, buildings, layers)
    traffic = Traffic(town, years)
    along_streets = [cars(traffic, habits.cars), parked_cars(traffic), lamps(traffic), people(town, traffic)]
    crowds = [trees(town), *boats(town), *along_streets]
    return [
        {"name": name, "look": look, **made_of(name), **lasting(name, since), "groups": groups}
        for name, look, groups in crowds
        if groups
    ]


def made_of(name):
    return {"material": MADE_OF[name]} if name in MADE_OF else {}


def lasting(name, since):
    """From when on there are any of a crowd. Nothing is said where that is for as long as the town is shown."""
    year, doubt = SINCE.get(name, (since, 0))
    return {"life": {"start": {"year": year, "doubt": doubt}}} if year > since else {}


class Town:
    """What the crowds of a town have to find room between: its roofs, its open water and its carriageways."""

    def __init__(self, raw, buildings, layers):
        self.raw, self.buildings, self.houses = raw, buildings, outlines(buildings)
        self.roofs = self.houses.copy()
        for at, building in enumerate(buildings):
            if building.get("yards"):
                self.roofs[at] = shapely.Polygon(building["outline"], building["yards"])
        held = {layer["name"]: layer["shapes"] for layer in layers}
        piers = shapely.union_all(covered(held.get("piers", [])))
        self.wet = shapely.difference(shapely.union_all(covered(held.get("water", []) + held.get("pools", []))), piers)
        # The decks that are wide enough for cars. The others carry paths.
        decks = [shape for shape in held.get("bridges", []) if shape.get("width", 0) > 6]
        self.roads = shapely.union_all(covered(held.get("carriageways", []) + decks))
        shapely.prepare([self.wet, self.roads])
        ways = [held.get(name, []) for name in ("pavements", "carriageways", "bridges")]
        self.paved = shapely.STRtree(covered(sum(ways, [])))

    def open_water(self):
        """Where a boat can go: the water of the ground without what is built in it, and not too near to its shores."""
        wet = shapely.intersection(self.wet, self.raw.circle())
        built = self.houses[shapely.STRtree(self.houses).query(wet, predicate="intersects")]
        free = shapely.difference(wet, shapely.union_all(built))
        return shapely.buffer(shapely.simplify(free, 0.5), -SHORE)

    def shown(self, streets):
        """The streets that the ground shows, each as far as it shows it. A ground may hold only a part of a town."""
        if not streets:
            return streets
        lines = np.array([shapely.LineString(street.xy) for street in streets])
        long, seen = shapely.length(lines), np.zeros(len(lines), dtype=int)
        edge = np.minimum(3, long / 10)
        for place in (edge, long / 2, long - edge):
            places = shapely.line_interpolate_point(lines, place)
            seen[np.unique(self.paved.query(places, predicate="intersects")[0])] += 1
        kept = []
        for street, line, count in zip(streets, lines, seen):
            if count == 3:
                kept.append(street)
            elif count:
                near = self.paved.geometries[self.paved.query(line, predicate="intersects")]
                pieces = shapely.get_parts(shapely.line_merge(shapely.intersection(line, shapely.union_all(near))))
                sizes = shapely.length(pieces)
                # Where it shows less than half, that is another street which crosses this one.
                if sizes.max(initial=0) >= line.length / 2:
                    ends = shapely.points(shapely.get_coordinates(pieces[sizes.argmax()])[[0, -1]])
                    piece = substring(line, *np.sort(shapely.line_locate_point(line, ends)))
                    kept.append(replace(street, xy=shapely.get_coordinates(piece)))
        return kept


def covered(shapes):
    """What the shapes of a layer cover, as polygons."""
    patches = [shapely.Polygon(shape["outline"]) for shape in shapes if "outline" in shape]
    ways = [shape for shape in shapes if "along" in shape]
    lines = [shapely.LineString(shape["along"]) for shape in ways]
    ways = shapely.buffer(lines, [shape["width"] / 2 for shape in ways], cap_style="flat")
    return shapely.make_valid(np.array([*patches, *ways], dtype=object))


def under(grid, shapes):
    """The cells of a grid that lie under some shapes."""
    down, over = grid.values.shape
    image = Image.new("L", (over, down))
    draw = ImageDraw.Draw(image)
    pieces = polygons(shapes)[0]
    # A small one can lie in a hole of a large one, so it comes later.
    for piece in pieces[np.argsort(-shapely.area(pieces))]:
        for ring, fill in [(piece.exterior, 1), *((hole, 0) for hole in piece.interiors)]:
            xy = shapely.get_coordinates(ring)
            at = np.stack([xy[:, 0] - grid.west, grid.north - xy[:, 1]], 1) / grid.step - 0.5
            draw.polygon(at.ravel().tolist(), fill=fill)
    return np.asarray(image) > 0


def trees(town):
    """Every crown that the grid of crown heights shows, and the trees of the map that are not among them."""
    raw = town.raw
    shapes, held = raw.table("land", "class")
    known = shapely.get_coordinates(shapes[(words(held["class"]) == "tree") & (shapely.get_dimensions(shapes) == 0)])
    places, high = known, 5 + 4 * chance(marks(known), 1)
    if (raw.folder / "chm.npz").exists():
        grid = raw.grid("chm")
        shown, its_height = tops(grid, ndimage.binary_dilation(under(grid, town.roofs)) | under(grid, [town.wet]))
        # The tops of the grid lie at whole steps. Trees do not.
        who = marks(shown)
        shown = shown + 0.8 * grid.step * (np.stack([chance(who, 2), chance(who, 3)], 1) - 0.5)
        is_new = nearest(shown, known) > SAME_TREE
        places, high = np.concatenate([shown, known[is_new]]), np.concatenate([its_height, high[is_new]])
    places, stays = beside(town.roads, np.round(places, 1))
    stays &= (np.hypot(*places.T) < raw.reach) & ~shapely.contains_xy(town.wet, places)
    stays[shapely.STRtree(town.roofs).query(shapely.points(places), predicate="intersects")[0]] = False
    places, high = places[stays], high[stays]
    wide, high = widths(places, high)
    stand = rounded(np.column_stack([places, high, wide])[by_neighbourhood(places)])
    return "trees", "broadleaf", [{"stand": stand}] if stand else []


def tops(grid, bare):
    """The places of the tops of all crowns in a grid, and their heights. Nothing grows on its bare cells."""
    high = np.where(bare, 0, grid.values).astype(np.float32)
    even = ndimage.gaussian_filter(high, 0.8 / grid.step)
    # The top is higher than all that lies within a reach, and the reach grows with its height.
    row, column = np.nonzero((high >= CROWNS[0][0]) & (even == ndimage.maximum_filter(even, 3)))
    height = high[row, column]
    # On a level crown many cells are the highest. Chance picks one of them.
    even[row, column] += 0.001 * (1 + chance(row * high.shape[1] + column, 4)).astype(np.float32)
    own = even[row, column]
    is_top = np.zeros(len(row), bool)
    for least, most, reach in CROWNS:
        cells = int(reach / grid.step)
        among = np.flatnonzero((height >= least) & (height < most))
        for down, over in np.argwhere(np.hypot(*np.mgrid[-cells : cells + 1, -cells : cells + 1]) <= cells) - cells:
            r = np.clip(row[among] + down, 0, high.shape[0] - 1)
            c = np.clip(column[among] + over, 0, high.shape[1] - 1)
            among = among[even[r, c] <= own[among]]
        is_top[among] = True
    row, column = row[is_top] + 0.5, column[is_top] + 0.5
    places = np.stack([grid.west + column * grid.step, grid.north - row * grid.step], 1)
    return places, height[is_top].astype(float)


def widths(places, high):
    """How wide each crown is, and how high its tree. A crown grows no further than to the stem of its neighbour."""
    half = np.clip(0.3 * high + 0.75, 1.4, 7) * (0.85 + 0.3 * chance(marks(places), 5))
    if len(places) > 1:
        gap = cKDTree(places).query(places, k=2)[0][:, 1]
        half = np.minimum(half, np.maximum(0.92 * gap, 1.5))
    return 2 * half, np.maximum(high, 1.5 * half)


def beside(roads, places):
    """Moves what stands just inside a carriageway to its kerb. Answers with all places, and whether each is clear."""
    places = places.copy()
    inside = np.flatnonzero(shapely.contains_xy(roads, places))
    if not len(inside):
        return places, np.ones(len(places), bool)
    kerbs = pieces_of(shapely.boundary(roads))
    points = shapely.points(places[inside])
    near = kerbs[shapely.STRtree(kerbs).query_nearest(points, all_matches=False)[1]]
    kerb = shapely.get_coordinates(shapely.line_interpolate_point(near, shapely.line_locate_point(near, points)))
    away = kerb - places[inside]
    far = np.hypot(*away.T)
    places[inside] = np.round(kerb + 0.5 * away / np.maximum(far, 1e-6)[:, None], 1)
    clear = np.ones(len(places), bool)
    clear[inside] = (far < BY_THE_KERB) & ~shapely.contains_xy(roads, places[inside])
    return places, clear


def pieces_of(lines):
    """The straight pieces that some lines consist of."""
    xy, whose = shapely.get_coordinates(shapely.get_parts(lines), return_index=True)
    starts = np.flatnonzero(whose[:-1] == whose[1:])
    return shapely.linestrings(np.stack([xy[starts], xy[starts + 1]], 1))


def nearest(places, others):
    """How far it is from each of the others to the nearest of some places."""
    return cKDTree(places).query(others)[0] if len(places) and len(others) else np.full(len(others), np.inf)


def by_neighbourhood(places, side=250):
    """An order in which what stands close together comes close together: by squares of the ground, from its north."""
    east, north = places.T
    return np.lexsort((east, -north, east // side, -(north // side)))


def marks(places):
    """A whole number for each place, so that what chance gives it does not hang on what else there is."""
    steps = np.round(np.asarray(places, float).reshape(-1, 2) * 10).astype(np.int64) + 2**20
    return steps[:, 0] * 2**21 + steps[:, 1]


def boats(town):
    """Ferries on the lines of the map, there and back, and other boats on rounds along the shores."""
    water = town.open_water()
    courses = ferries(town, water)
    found = {look: [] for look in [*FERRIES, *BOATS]}
    for look, course in courses:
        found[look].append(round_of(course, FERRY_SPEED, FERRIES_APART))
    # The others stay out of the way of the ferries, so that no boat runs into another.
    calm = shapely.difference(water, shapely.buffer(shapely.union_all([course for _, course in courses]), SHORE + 20))
    shares = np.cumsum([share for share, _, _ in BOATS.values()]) / 100
    for far in ROUNDS:
        # Without the necks that are too narrow to turn in, and round at its corners.
        level = shapely.buffer(shapely.buffer(shapely.buffer(calm, SHORE - far - 40), 80), -40)
        for ring in shapely.get_parts(shapely.boundary(level)):
            if ring.length < 800 or not shapely.covers(water, ring):
                continue
            who = marks(shapely.get_coordinates(shapely.centroid(ring)))[0]
            look = list(BOATS)[np.searchsorted(shares, chance(who, 6), side="right")]
            _, speed, apart = BOATS[look]
            found[look].append(round_of(ring if chance(who, 7) < 0.5 else shapely.reverse(ring), speed, apart))
    names = {"ferry": "ferries", "great ferry": "great ferries"}
    return [(names.get(look, look + "s"), look, groups) for look, groups in found.items()]


def ferries(town, water):
    """The rounds of ferries, each with its sort. Of lines that keep to the same water, the longest has them all."""
    shapes, held = town.raw.table("segment", "subtype")
    halls, its = town.raw.table("infrastructure", "class")
    halls = halls[(words(its["class"]) == "ferry_terminal") & (shapely.area(halls) > GREAT_HALL)]
    found = []
    for line in shapes[words(held["subtype"]) == "water"]:
        within = shapely.intersection(line, town.raw.circle()).length
        lands = shapely.distance(shapely.points(line.coords[:: len(line.coords) - 1])[:, None], halls) < 25
        look = "great ferry" if lands.any() and (within > FAR or within < line.length - 1) else "ferry"
        room = shapely.buffer(water, -FERRIES[look][1])
        for piece in shapely.get_parts(shapely.line_merge(shapely.intersection(without_corners(line), room))):
            if piece.length > 300:
                found.append((look, piece))
    courses, taken = [], shapely.Polygon()
    for look, line in sorted(found, key=lambda one: (one[0] == "ferry", -one[1].length)):
        if shapely.difference(line, taken).length > line.length / 3:
            taken = shapely.union(taken, shapely.buffer(line, 70))
            courses.append((look, there_and_back(line, *FERRIES[look])))
    return courses


def there_and_back(line, side, turn):
    """A round that keeps to the right of a line, there and back, and turns about on a circle at each end."""
    ends = shapely.buffer(shapely.points(line.coords[:: len(line.coords) - 1]), turn)
    whole = shapely.union_all([shapely.buffer(line, side), *ends])
    return shapely.orient_polygons(shapely.buffer(shapely.buffer(whole, turn), -turn)).exterior


def without_corners(line):
    """A line that goes round its corners, each of them cut off three times (Chaikin, 1974)."""
    xy = shapely.get_coordinates(line)
    for _ in range(3):
        cuts = np.stack([0.75 * xy[:-1] + 0.25 * xy[1:], 0.25 * xy[:-1] + 0.75 * xy[1:]], 1).reshape(-1, 2)
        xy = np.concatenate([xy[:1], cuts[1:-1], xy[-1:]])
    return shapely.LineString(xy)


def round_of(ring, speed, apart):
    """A group that goes round and round, with as many of them as come nearest to the distance that they should have."""
    count = max(round(ring.length / apart), 1)
    along = rounded(tidy(shapely.get_coordinates(ring)))
    return {"along": along, "bends": "smoothly", "apart": round(ring.length / count, 1), "speed": speed}


class Traffic:
    """The streets of a town, and the long lines that they come together to."""

    def __init__(self, town, years):
        streets, self.others = streets_of(town.raw, years)
        self.streets = town.shown(streets)
        self.lines = lines_of(self.streets)


def parks(street):
    """Whether cars stand along the left and along the right of a street, as its line runs."""
    if street.kind not in PARKING or "link" in street.sort or street.gap >= AMONG_HOUSES or street.width <= WIDE_ENOUGH:
        return False, False
    left, right = street.left >= street.width / 2, street.right >= street.width / 2
    return left and (street.is_one_way or street.width > WIDE_FOR_BOTH), right


def cars(traffic, look):
    """The cars that drive, in the lanes that each line of streets has room for. They keep to the right."""
    groups = []
    for line in traffic.lines:
        xy = tidy(corners_of(traffic.streets, line))
        if xy is None:
            continue
        its = [(traffic.streets[at], 1 if ahead else -1) for at, ahead in line]
        # A line has the lanes that fit into the narrowest of its streets. The shortest of them do not count.
        long = [one for one in its if one[0].length > 15] or its
        room = [
            [reach - (PARKED if is_full else KERB) for reach, is_full in zip((one.left, one.right), parks(one))][::step]
            for one, step in long
        ]
        left, right = np.min(room, axis=0)
        kinds = {}
        for street, _ in its:
            kinds[street.kind] = kinds.get(street.kind, 0) + street.length
        dense, speed = TRAFFIC[max(kinds, key=kinds.get)]
        if its[0][0].sort == "fast link":
            speed = ON_A_RAMP
        # Some streets are busier than others of their class.
        dense *= 0.4 + 1.3 * chance(marks(xy[:1]), 8)[0]
        is_one_way = its[0][0].is_one_way
        wide = (left + right) / (1 if is_one_way else 2)
        count = max(int(wide / LANE), 1)
        lanes = (np.arange(count) + 0.5) * wide / count
        if is_one_way:
            groups.append(laid(xy, lanes - left, 1 / dense, speed))
        else:
            # The half on the right of the way that they go is theirs.
            groups.append(laid(xy, lanes + wide - left, 1 / dense, speed))
            groups.append(laid(xy[::-1], lanes + wide - right, 1 / dense, speed))
    return "cars", look, groups


def parked_cars(traffic):
    """The cars that stand along both kerbs, from one crossing to the next. Each looks the way that its lane goes."""
    groups = []
    for at, block in blocks_of(traffic.streets, traffic.others, traffic.lines, back=5.5):
        street = traffic.streets[at]
        left, right = parks(street)
        xy = tidy(shapely.get_coordinates(block)) if left or right else None
        if xy is None:
            continue
        aside = street.width / 2 - PARKED / 2
        if street.is_one_way:
            groups.append(
                laid(xy, [side * aside for side, is_there in ((-1, left), (1, right)) if is_there], PARKED_APART)
            )
        else:
            groups += [
                laid(way, [aside], PARKED_APART) for way, is_there in ((xy, right), (xy[::-1], left)) if is_there
            ]
    return "parked cars", "car", groups


def lamps(traffic):
    """The lamps beside the kerbs. Wide streets have them on both sides, and none stands on a crossing."""
    groups = []
    for at, block in blocks_of(traffic.streets, traffic.others, traffic.lines, back=1):
        street = traffic.streets[at]
        xy = tidy(shapely.get_coordinates(block))
        sides = [
            side
            for side, reach in ((-1, street.left), (1, street.right))
            if reach >= street.width / 2 and (side > 0 or street.width > ONE_SIDE)
        ]
        if xy is not None and sides:
            aside = street.width / 2 + 0.7
            groups.append(laid(xy, [side * aside for side in sides], 34 if street.kind in BRIGHT else 40))
    return "lamps", "lamp", groups


def people(town, traffic):
    """The people on the pavements of streets, on ways of their own and on squares. They go both ways."""
    built = built_up(town)
    groups = []

    def walk(xy, kind, there, back):
        """People who go along a line there and back, each in files so far to the right of the way that they go."""
        xy = tidy(xy)
        if xy is None or not there + back:
            return
        middle = shapely.get_coordinates(shapely.LineString(xy).interpolate(0.5, normalized=True))
        busy = max(float(built.at(*middle.T)[0]), 0.1) / BUILT
        apart = min(max(PEOPLE[kind] / np.sqrt(busy), CLOSEST), FURTHEST)
        groups.extend(laid(way, files, apart, PACE) for way, files in ((xy, there), (xy[::-1], back)) if files)

    for line in traffic.lines:
        for run in pavements(traffic, line):
            walk(*run)
    walks = town.shown(walks_of(town.raw, town.houses))
    for line in lines_of(walks):
        kind, aside, xy = walks[line[0][0]].kind, walks[line[0][0]].width / 5, corners_of(walks, line)
        if kind == "pedestrian":
            walk(xy, kind, [aside], [aside])
        elif shapely.LineString(xy).length > LONG_WALK:
            # So few people are on a path that all of them can go one way.
            walk(xy if chance(marks(xy[:1]), 9)[0] < 0.5 else xy[::-1], kind, [aside], [])
    for ring in squares(town):
        walk(shapely.get_coordinates(ring), "square", [0.7], [0.7])
    return "people", "person", groups


def pavements(traffic, line):
    """
    The runs of a line on which its pavements lie at one distance from it: the corners of each, the class of its
    street, and the files of people that go along it and back.
    """
    runs, goes_on = [], False
    for at, ahead in line:
        street = traffic.streets[at]
        if street.walk == 0:
            goes_on = False
            continue
        free = [street.left >= street.width / 2, street.right >= street.width / 2][:: 1 if ahead else -1]
        middle = (street.width + street.walk) / 2
        if not goes_on or runs[-1][1] != free or abs(runs[-1][2] - middle) > 0.6:
            runs.append(([], free, middle, street.walk, street.kind))
        runs[-1][0].append((at, ahead))
        goes_on = True
    for its, (left, right), middle, walk, kind in runs:
        # Everybody keeps to the right half of a pavement.
        files = [0.12 * walk, 0.32 * walk] if walk > WIDE_WALK else [0.2 * walk]
        there = [side * middle + file for side, is_free in ((-1, left), (1, right)) if is_free for file in files]
        back = [side * middle + file for side, is_free in ((-1, right), (1, left)) if is_free for file in files]
        yield corners_of(traffic.streets, its), kind, there, back


def squares(town):
    """Rounds on the squares of a town, one inside the other, clear of the houses."""
    shapes, held = town.raw.table("land_use", "class", "level")
    is_square = np.isin(words(held["class"]), ("pedestrian", "plaza")) & (shapely.get_dimensions(shapes) == 2)
    shapes = shapely.make_valid(shapes[is_square & ~(numbers(held["level"]) < 0)])
    tree = shapely.STRtree(town.houses)
    rounds = []
    for shape in shapely.intersection(shapes, town.raw.circle()):
        free = shapely.difference(shape, shapely.union_all(town.houses[tree.query(shape, predicate="intersects")]))
        for depth in (3, 9):
            pieces = polygons([shapely.buffer(free, -depth)])[0]
            rounds += [piece.exterior for piece in pieces if piece.exterior.length > 40]
    return rounds


def built_up(town, side=100):
    """How high the houses round each place would be if they were spread out over all of its ground, in metres."""
    reach = town.raw.reach
    count = int(2 * reach / side) + 1
    volume = np.zeros((count, count))
    high = np.array([one["height"] - one.get("from", 0) for one in town.buildings])
    middle = shapely.centroid(town.houses)
    row, column = ((at / side).astype(int) for at in (reach - shapely.get_y(middle), shapely.get_x(middle) + reach))
    np.add.at(volume, (row, column), shapely.area(town.houses) * high)
    return Grid(ndimage.gaussian_filter(volume / side**2, 1), side, -reach, reach)


def corners_of(streets, line):
    """The corners of a line of streets."""
    return np.concatenate([streets[at].xy[:: 1 if ahead else -1] for at, ahead in line])


def tidy(xy, least=20):
    """The corners of a line without those that it can do without, or nothing if the line is short."""
    line = shapely.simplify(shapely.LineString(xy), 0.3)
    xy = np.round(shapely.get_coordinates(line), 1)
    return xy[np.r_[True, np.any(np.diff(xy, axis=0) != 0, axis=1)]] if line.length >= least else None


def rounded(values):
    """Values to a tenth, as they stand in a recipe. There is no zero below zero."""
    return (np.round(values, 1) + 0.0).tolist()


def laid(xy, aside, apart, speed=None):
    """A group that is laid out by rule along a line."""
    group = {"along": rounded(xy), "aside": rounded(aside), "apart": round(float(apart), 1)}
    return group if speed is None else {**group, "speed": speed}
