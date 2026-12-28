"""What covers the ground: patches of green, sand and water, and streets with a width that fits between the houses."""

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from shapely.ops import substring

from raw import corners, numbers, polygons, words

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
    "grass": ("grass", "earth"),
    "scrub": ("scrub", "earth"),
    "wood": ("wood", "earth"),
    "turf": ("turf", "earth"),
    "sports grounds": ("sports ground", "asphalt"),
    "water": ("water", "water"),
    "pools": ("pool", "water"),
    "piers": ("pier", "wood"),
    "pavements": ("paving", "stone"),
    "carriageways": ("asphalt", "asphalt"),
    "rails": ("rails", "gravel"),
    "bridges": ("bridge", "asphalt"),
}


def layers_of(raw, houses):
    """The layers of the ground as records of a recipe, and what was left out on the way."""
    found = {name: [] for name in LAYERS}
    circle = raw.circle()

    def patch(layer, shapes, grain=0.3):
        cut = shapely.intersection(shapely.make_valid(shapes), circle)
        for piece in polygons(shapely.set_precision(shapely.simplify(cut, grain), STEP))[0]:
            if piece.area > 1:
                found[layer] += [{"outline": corners(whole.exterior, 1)} for whole in without_holes(piece)]

    def way(layer, line, width):
        for piece in shapely.get_parts(shapely.intersection(line, circle)):
            if piece.length > 0.5:
                along = np.round(shapely.get_coordinates(shapely.simplify(piece, 0.15)), 1).tolist()
                found[layer].append({"along": along, "width": round(float(width), 1)})

    patch("floor", [circle], grain=0)
    land_use(raw, patch)
    wet, piers = water(raw, patch, way)
    left_out = streets(raw, houses, wet, piers, way)
    records = [
        {"name": name, "look": look, "material": material, "shapes": found[name]}
        for name, (look, material) in LAYERS.items()
        if found[name]
    ]
    return records, left_out


def land_use(raw, patch):
    shapes, held = raw.table("land_use", "class", "surface", "level")
    kind, surface = words(held["class"]), words(held["surface"])
    is_there = (shapely.get_dimensions(shapes) == 2) & ~(numbers(held["level"]) < 0)
    area = shapely.area(shapes)
    is_turf = (kind == "pitch") & (
        np.isin(surface, ("grass", "artificial_turf", "turf")) | ((surface == "") & (area > 1500))
    )
    is_green = np.isin(kind, GREEN) | (np.isin(kind, OFTEN_GREEN) & (greenness(raw, shapes, is_there) > 0.3))
    for layer, belongs in {
        "bare soil": np.isin(kind, ("construction", "brownfield", "railway", "landfill", "quarry")),
        "sand": np.isin(kind, ("bunker", "beach")),
        "grass": is_green,
        "turf": is_turf,
        "sports grounds": (np.isin(kind, ("pitch", "playground", "track")) & ~is_turf),
        "pavements": np.isin(kind, ("pedestrian", "plaza")),
    }.items():
        patch(layer, shapes[belongs & is_there])
    shapes, held = raw.table("land", "class")
    kind, is_there = words(held["class"]), shapely.get_dimensions(shapes) == 2
    for layer, kinds in {
        "sand": ("sand", "beach", "shingle", "dune"),
        "rock": ("bare_rock", "scree", "rock", "stone"),
        "grass": ("grass", "grassland", "wetland", "meadow"),
        "scrub": ("scrub", "shrub", "shrubbery", "heath"),
        "wood": ("wood", "forest"),
    }.items():
        patch(layer, shapes[np.isin(kind, kinds) & is_there])


def greenness(raw, shapes, is_there):
    """How green the satellite saw each shape in summer, from -1 to 1. Smaller shapes on top of it do not count."""
    red, near_red = raw.grid(f"s2_{raw.summer}_B04"), raw.grid(f"s2_{raw.summer}_B08")
    green = (near_red.values * 1.0 - red.values) / np.maximum(near_red.values * 1.0 + red.values, 1)
    down, over = green.shape
    image = Image.new("I", (over, down))
    draw = ImageDraw.Draw(image)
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
        return ndimage.mean(green, np.asarray(image), np.arange(len(shapes)) + 1)


def water(raw, patch, way):
    """Lays water, and what stands in it. Answers with the open water and with the piers."""
    shapes, held = raw.table("water", "class", "level")
    kind = words(held["class"])
    is_there = (shapely.get_dimensions(shapes) == 2) & ~(numbers(held["level"]) < 0)
    sea = shapely.union_all(shapely.make_valid(shapes[is_there & ~np.isin(kind, NOT_WATER)]))
    patch("water", [sea])
    patch("pools", shapes[is_there & (kind == "swimming_pool")])
    shapes, held = raw.table("infrastructure", "class")
    is_pier = np.isin(words(held["class"]), ("pier", "breakwater", "groyne", "quay"))
    is_wide = shapely.get_dimensions(shapes) == 2
    patch("piers", shapes[is_pier & is_wide])
    for line in shapes[is_pier & (shapely.get_dimensions(shapes) == 1)]:
        way("piers", line, 3)
    patch("carriageways", shapes[is_wide & (words(held["class"]) == "parking")])
    decks = np.isin(words(held["class"]), ("bridge", "viaduct", "boardwalk", "movable", "aqueduct"))
    patch("bridges", shapes[is_wide & decks])
    piers = shapely.union_all(shapely.make_valid(shapes[is_pier & is_wide]))
    wet = shapely.difference(sea, piers)
    shapely.prepare(wet)
    return wet, piers


def streets(raw, houses, wet, piers, way):
    """Lays streets, paths and rails. What crosses water is a deck, whether or not somebody has said so."""
    shapes, held = raw.table("segment", "subtype", "class", "subclass", "road_flags", "level_rules", "width_rules")
    room = Room(raw, houses)
    left_out = {"ferries": 0, "tunnels": 0, "pavements that a street has": 0}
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

    def __init__(self, raw, houses):
        self.side = int(raw.across / self.GRAIN) + 8
        if not len(houses):
            self.far = np.full((self.side, self.side), raw.across, dtype=np.float32)
            return
        image = Image.new("L", (self.side, self.side), 1)
        draw = ImageDraw.Draw(image)
        rings = shapely.get_exterior_ring(houses)
        xy, whose = shapely.get_coordinates(rings, return_index=True)
        cells = np.stack([xy[:, 0], -xy[:, 1]], 1) / self.GRAIN + self.side / 2
        for ring in np.split(cells, np.flatnonzero(np.diff(whose)) + 1):
            draw.polygon(ring.ravel().tolist(), fill=0)
        self.far = ndimage.distance_transform_edt(np.asarray(image)).astype(np.float32) * self.GRAIN

    def for_street(self, line, kind, part, is_link, given):
        """The width of a street, that of the pavement on each side of it, and the gap between the houses, in metres."""
        if kind in PATHS:
            return PATHS[kind], 0, 0
        count = max(int(line.length / 6), 2)
        shares = (np.arange(count) + 0.5) / count
        xy = shapely.get_coordinates(shapely.line_interpolate_point(line, shares, normalized=True))
        cells = np.clip(np.stack([-xy[:, 1], xy[:, 0]], 1) / self.GRAIN + self.side / 2, 0, self.side - 1).astype(int)
        gap = 2 * float(np.percentile(self.far[cells[:, 0], cells[:, 1]], 40))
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
