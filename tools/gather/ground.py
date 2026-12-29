"""What covers the ground: patches of green, sand and water, and streets with a width that fits between the houses."""

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.ops import substring

from raw import corners, cut, numbers, polygons, words

# How wide a street of each class is at least and at most, in metres, from kerb to kerb.
STREETS = {
    "motorway": (8, 13),
    "trunk": (8, 13),
    "primary": (8, 21),
    "secondary": (7, 18),
    "tertiary": (6.5, 13),
    "residential": (5.2, 10.4),
    "unclassified": (5.2, 9.5),
    "living_street": (4, 8),
    "service": (3.4, 6),
    "unknown": (3.4, 6),
    "track": (2.4, 3.2),
}
LANES = {"driveway": (3, 3.6), "alley": (3.2, 5), "parking_aisle": (5.5, 6.5)}
NO_WALKS = ("motorway", "trunk", "track")
PATHS = {"footway": 2.2, "path": 1.6, "cycleway": 2.8, "pedestrian": 5, "steps": 2.4, "bridleway": 2.5}
RAILS = 3.4
# The map gives the middle of a runway alone. All of an airfield are so wide, in metres, if one of them is longer than that.
RUNWAYS = ((2500, 61), (1200, 46), (0, 23))
TAXIWAYS = {"taxiway": 23, "taxilane": 18}
# Runways that lie no further apart than twice this belong to one airfield, in metres.
AIRFIELD = 500

GREEN = (
    "grass garden flowerbed green fairway rough tee greenfield meadow village_green golf_course cemetery allotments "
    "orchard vineyard farmland"
).split()
# These are often paved, so they are green only where the satellite saw them so.
OFTEN_GREEN = ("park", "recreation_ground", "dog_park")
# Every place of a layer lies on a grid of this many metres, so that no line crosses itself once it is rounded.
STEP = 0.1
NOT_WATER = ("swimming_pool", "shoal", "cape", "bay", "strait", "fairway")

# From the lowest to the highest: what each layer looks like, and what it is made of.
LAYERS = {
    "floor": ("paving", "stone"),
    "bare soil": ("soil", "earth"),
    "sand": ("sand", "sand"),
    "rock": ("rock", "rock"),
    "grass": ("grass", "turf"),
    "scrub": ("scrub", "turf"),
    "wood": ("wood", "earth"),
    "turf": ("turf", "turf"),
    "sports grounds": ("sports ground", "asphalt"),
    "water": ("water", "water"),
    "pools": ("pool", "water"),
    "piers": ("pier", "wood"),
    "pavements": ("paving", "stone"),
    "carriageways": ("asphalt", "asphalt"),
    "rails": ("rails", "gravel"),
    "bridges": ("bridge", "asphalt"),
}


def layers_of(square, greenness, rolled_on, years=None):
    """What covers a square, as the shapes of each layer, and what was left out on the way."""
    found = {name: [] for name in LAYERS}
    circle = square.raw.circle()

    def patch(layer, shapes, grain=0.3):
        within = shapely.intersection(shapely.make_valid(shapes), circle)
        for piece in polygons(shapely.set_precision(shapely.simplify(within, grain), STEP))[0]:
            if piece.area > 1:
                found[layer] += [{"outline": corners(whole.exterior, 1)} for whole in without_holes(piece)]

    def way(layer, line, width):
        for piece in shapely.get_parts(shapely.intersection(line, circle)):
            if piece.length > 0.5:
                along = np.round(shapely.get_coordinates(shapely.simplify(piece, 0.15)), 1).tolist()
                found[layer].append({"along": along, "width": round(float(width), 1)})

    land_use(square, greenness, patch)
    water(square, patch, way)
    airfields(square, rolled_on, patch)
    left_out = streets(square, way, years)
    return {name: shapes for name, shapes in found.items() if shapes}, left_out


def floor_of(circle):
    """The floor under all else, which reaches over the whole ground."""
    return {"outline": corners(circle.exterior, 1)}


def land_use(square, greenness, patch):
    shapes, held = square.patches("land_use", "class", "surface", "level")
    kind, surface = words(held["class"]), words(held["surface"])
    is_there = (shapely.get_dimensions(shapes) == 2) & ~(numbers(held["level"]) < 0)
    area = shapely.area(shapes)
    is_turf = (kind == "pitch") & (
        np.isin(surface, ("grass", "artificial_turf", "turf")) | ((surface == "") & (area > 1500))
    )
    is_green = np.isin(kind, GREEN) | (np.isin(kind, OFTEN_GREEN) & (greenness[held["row"]] > 0.3))
    for layer, belongs in {
        "bare soil": np.isin(kind, ("construction", "brownfield", "railway", "landfill", "quarry")),
        "sand": np.isin(kind, ("bunker", "beach", "beach_resort")),
        "grass": is_green,
        "turf": is_turf,
        "sports grounds": (np.isin(kind, ("pitch", "playground", "track")) & ~is_turf),
        "pavements": np.isin(kind, ("pedestrian", "plaza")),
    }.items():
        patch(layer, shapes[belongs & is_there])
    shapes, held = square.patches("land", "class")
    kind, is_there = words(held["class"]), shapely.get_dimensions(shapes) == 2
    for layer, kinds in {
        "sand": ("sand", "beach", "shingle", "dune"),
        "rock": ("bare_rock", "scree", "rock", "stone"),
        "grass": ("grass", "grassland", "wetland", "meadow"),
        "scrub": ("scrub", "shrub", "shrubbery", "heath"),
        "wood": ("wood", "forest"),
    }.items():
        patch(layer, shapes[np.isin(kind, kinds) & is_there])


def greenness_of(raw):
    """
    How green the satellite saw each piece of land use in summer, from -1 to 1. Smaller ones on top of it do not count.
    It goes by whole pieces, so a park that reaches over many squares is green in all of them or in none.
    """
    red, near_red = raw.grid(f"s2_{raw.summer}_B04"), raw.grid(f"s2_{raw.summer}_B08")
    green = (near_red.values * np.float32(1) - red.values) / np.maximum(near_red.values * np.float32(1) + red.values, 1)
    down, over = green.shape
    image = Image.new("I", (over, down))
    draw = ImageDraw.Draw(image)
    rows = np.arange(len(raw.tables["land_use"]))
    shapes, held = raw.shapes("land_use", rows, "level")
    is_there = (shapely.get_dimensions(shapes) == 2) & ~(numbers(held["level"]) < 0)
    order = np.argsort(-shapely.area(shapes))
    for at in order[is_there[order]]:
        for part in shapely.get_parts(shapes[at]):
            if part.geom_type != "Polygon":
                continue
            xy = shapely.get_coordinates(part.exterior)
            cells = np.stack([xy[:, 0] - raw.west, raw.north - xy[:, 1]], 1) / red.step
            draw.polygon([tuple(cell) for cell in cells], fill=int(at) + 1)
    # A shape too small for a cell of its own has no light to go by, and comes out as NaN.
    with np.errstate(invalid="ignore"):
        return ndimage.mean(green, np.asarray(image), rows + 1)


def airfields_of(raw):
    """
    What aircraft roll on, for each layer as one shape. The lines of two runways end where they cross, so the longest line
    of an airfield says how wide all of its runways are.
    """
    shapes, held = raw.near("infrastructure", (-raw.reach, -raw.reach, raw.reach, raw.reach), "class")
    kind, dimensions = words(held["class"]), shapely.get_dimensions(shapes)
    lines = shapely.get_parts(shapely.line_merge(shapely.union_all(shapes[(kind == "runway") & (dimensions == 1)])))
    asphalt = []
    for field in shapely.get_parts(shapely.union_all(shapely.buffer(lines, AIRFIELD))):
        own = lines[shapely.intersects(lines, field)]
        longest = shapely.length(own).max()
        wide = next(wide for length, wide in RUNWAYS if longest > length)
        asphalt.extend(shapely.buffer(own, wide / 2, cap_style="flat"))
    for name, wide in TAXIWAYS.items():
        asphalt.extend(shapely.buffer(shapes[(kind == name) & (dimensions == 1)], wide / 2))
    slabs = shapely.make_valid(shapes[(kind == "apron") & (dimensions == 2)])
    return {"carriageways": shapely.union_all(asphalt), "pavements": shapely.union_all(slabs)}


def airfields(square, rolled_on, patch):
    """Lays what aircraft roll on, as far as it is land. The runway of a seaplane is water."""
    for layer, shape in rolled_on.items():
        here = cut(np.array([shape]), square.box)
        if not shapely.is_empty(here).all():
            patch(layer, shapely.difference(here, open_water(square, square.box)))


def is_water(shapes, held):
    return (
        (shapely.get_dimensions(shapes) == 2)
        & ~(numbers(held["level"]) < 0)
        & ~np.isin(words(held["class"]), NOT_WATER)
    )


def is_pier(held):
    return np.isin(words(held["class"]), ("pier", "breakwater", "groyne", "quay"))


def water(square, patch, way):
    """Lays water, and what stands in it."""
    shapes, held = square.patches("water", "class", "level")
    patch("water", [shapely.union_all(shapely.make_valid(shapes[is_water(shapes, held)]))])
    is_pool = (shapely.get_dimensions(shapes) == 2) & ~(numbers(held["level"]) < 0)
    patch("pools", shapes[is_pool & (words(held["class"]) == "swimming_pool")])
    shapes, held = square.patches("infrastructure", "class")
    stands, is_wide = is_pier(held), shapely.get_dimensions(shapes) == 2
    patch("piers", shapes[stands & is_wide])
    for line in shapes[stands & (shapely.get_dimensions(shapes) == 1)]:
        way("piers", line, 3)
    patch("carriageways", shapes[is_wide & (words(held["class"]) == "parking")])
    decks = np.isin(words(held["class"]), ("bridge", "viaduct", "boardwalk", "movable", "aqueduct"))
    patch("bridges", shapes[is_wide & decks])


def open_water(square, box):
    """The water in a box on which nothing stands."""
    shapes, held = square.raw.near("water", box, "class", "level")
    sea = shapely.union_all(cut(shapes[is_water(shapes, held)], box))
    shapes, held = square.raw.near("infrastructure", box, "class")
    is_wide = shapely.get_dimensions(shapes) == 2
    wet = shapely.difference(sea, shapely.union_all(shapely.make_valid(shapes[is_pier(held) & is_wide])))
    shapely.prepare(wet)
    return wet


def streets(square, way, years):
    """Lays streets, paths and rails. What crosses water is a deck, whether or not somebody has said so."""
    columns = ("subtype", "class", "subclass", "road_flags", "level_rules", "width_rules")
    shapes, held = square.own("segment", *columns)
    left_out = {"ferries": 0, "tunnels": 0, "pavements that a street has": 0}
    if len(shapes) == 0:
        return left_out
    room = Room(square, years)
    west, south, east, north = shapely.total_bounds(shapes)
    wet = open_water(square, (west - 1, south - 1, east + 1, north + 1))
    for at in np.lexsort((words(held["class"]), words(held["subtype"]))):
        line, sort, kind, part = shapes[at], held["subtype"][at], held["class"][at] or "unknown", held["subclass"][at]
        if sort not in ("road", "rail"):
            left_out["ferries"] += 1
            continue
        if part in ("sidewalk", "crosswalk"):
            left_out["pavements that a street has"] += 1
            continue
        given = next((rule["value"] for rule in held["width_rules"][at] or [] if rule.get("value")), None)
        for piece, flags, level in stretches(line, held["road_flags"][at], held["level_rules"][at]):
            is_deck = "is_bridge" in flags or level > 0
            if "is_tunnel" in flags or level < 0 or (kind == "subway" and not is_deck):
                left_out["tunnels"] += 1
                continue
            width, walk = RAILS, 0
            if sort == "road":
                width, walk, _ = room.for_street(piece, kind, part or "", "is_link" in flags, given)
            dry, over = (None, piece) if is_deck else apart(piece, wet)
            if over is not None:
                way("bridges", over, width + 2 * walk)
            if dry is None:
                continue
            if sort == "rail":
                way("rails", dry, width)
            elif kind in PATHS:
                way("pavements", dry, width)
            else:
                if walk > 0:
                    way("pavements", dry, width + 2 * walk)
                way("carriageways", dry, width)
    return left_out


def stretches(line, flags, levels):
    """The stretches of a line on which one thing holds: what is said of each, and the level that it lies on."""
    said = [(rule.get("between") or (0, 1), rule) for rule in [*(flags or []), *(levels or [])]]
    ends = sorted({0.0, 1.0, *(float(end) for between, _ in said for end in between)})
    for start, end in zip(ends[:-1], ends[1:]):
        if (end - start) * line.length < 0.5:
            continue
        holds = [rule for (first, last), rule in said if first <= (start + end) / 2 <= last]
        words = {word for rule in holds for word in rule.get("values") or []}
        level = next((rule["value"] for rule in holds if rule.get("value")), 0)
        yield (line if end - start == 1 else substring(line, start, end, normalized=True)), words, level


def apart(line, wet):
    """What of a line lies on land, and what crosses open water for more than a step."""
    if not wet.intersects(line):
        return line, None
    over = wet.intersection(line)
    if over.length < 3:
        return line, None
    dry = line.difference(wet)
    return (dry if dry.length > 0.5 else None), over


class Room:
    """How much room there is between the houses along a line."""

    GRAIN = 2.0
    # So far round its square it knows the houses, in metres. A street that goes on further is judged by what lies within.
    ROUND = 600

    def __init__(self, square, years):
        west, south, east, north = square.box
        self.west, self.north = west - self.ROUND, north + self.ROUND
        self.side = int((east - west + 2 * self.ROUND) / self.GRAIN)
        box = (self.west, south - self.ROUND, east + self.ROUND, self.north)
        shapes, held = square.raw.near("building", box, "id", "is_underground")
        # The streets are the streets of today. A vanished wall cannot narrow one of them.
        stands = ~held["is_underground"].astype(bool)
        if years:
            stands &= ~np.array([years.is_gone(name) for name in held["id"]], dtype=bool)
        image = Image.new("L", (self.side, self.side), 1)
        draw = ImageDraw.Draw(image)
        rings = shapely.get_exterior_ring(polygons(shapes[stands])[0])
        xy, whose = shapely.get_coordinates(rings, return_index=True)
        cells = self.cells_of(xy)
        for ring in np.split(cells, np.flatnonzero(np.diff(whose)) + 1) if len(cells) else []:
            draw.polygon(ring.ravel().tolist(), fill=0)
        free = np.asarray(image)
        # With no house near, there is as much room as anybody could ask for.
        self.far = (
            ndimage.distance_transform_edt(free).astype(np.float32) * self.GRAIN if not free.all() else free * 100.0
        )

    def cells_of(self, xy):
        return np.stack([xy[:, 0] - self.west, self.north - xy[:, 1]], 1) / self.GRAIN

    def for_street(self, line, kind, part, is_link, given):
        """The width of a street, that of the pavement on each side of it, and the gap between the houses, in metres."""
        if kind in PATHS:
            return PATHS[kind], 0, 0
        count = max(int(line.length / 6), 2)
        shares = (np.arange(count) + 0.5) / count
        cells = self.cells_of(shapely.get_coordinates(shapely.line_interpolate_point(line, shares, normalized=True)))
        cells = cells[((cells >= 0) & (cells < self.side)).all(1)].astype(int)
        gap = 2 * float(np.percentile(self.far[cells[:, 1], cells[:, 0]], 40)) if len(cells) else 100.0
        least, most = LANES.get(part) or STREETS.get(kind, (5, 9))
        if is_link:
            most = min(most, 7.5)
        width = min(max(0.58 * gap, least), most) if given is None else min(max(given, 2.5), 30)
        has_walk = kind not in NO_WALKS and part not in ("driveway", "parking_aisle")
        return width, min(max((gap - width) / 2, 1.2), 6.5) if has_walk else 0, gap


def without_holes(polygon, lap=0.4):
    """
    Cuts a polygon through each of its holes, because a patch of the ground has none. The pieces lie over each other by
    a little, so that no seam opens between two of them.
    """
    waiting, whole = [polygon], []
    while waiting:
        piece = waiting.pop()
        holes = [hole for hole in piece.interiors if shapely.Polygon(hole).area > 12]
        if not holes:
            whole.append(shapely.Polygon(piece.exterior))
            continue
        # The hole in the midst of them all, so that few cuts are enough for many holes.
        west, south, east, north = piece.bounds
        lies_wide = east - west > north - south
        middles = sorted(
            holes, key=lambda hole: hole.bounds[0] + hole.bounds[2] if lies_wide else hole.bounds[1] + hole.bounds[3]
        )
        left, low, right, high = middles[len(middles) // 2].bounds
        x, y = (left + right) / 2, (low + high) / 2
        # Across the hole where it is widest, so that both halves lose it.
        if right - left > high - low:
            halves = ((west, south, x + lap, north), (x - lap, south, east, north))
        else:
            halves = ((west, south, east, y + lap), (west, y - lap, east, north))
        for half in halves:
            cut = shapely.intersection(shapely.Polygon(piece.exterior, holes), shapely.box(*half))
            waiting += [part for part in polygons([shapely.set_precision(cut, STEP)])[0] if part.area > 1]
    return whole
