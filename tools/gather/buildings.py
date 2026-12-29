"""Buildings out of outlines and a few numbers. Whatever a map does not say follows from what is usual in the region."""

import hashlib

import numpy as np
import shapely

from parts import Parts
from plane import chance
from raw import corners, numbers, polygons, words

COLUMNS = """
height min_height num_floors min_floor facade_color facade_material roof_material roof_shape roof_direction
roof_orientation roof_color roof_height is_underground
""".split()

# What a map calls a roof, and the shape among ours that comes nearest to it.
ROOFS = {
    "flat": "flat",
    "gabled": "gabled",
    "hipped": "hipped",
    "pyramidal": "pyramid",
    "skillion": "shed",
    "dome": "dome",
}
NEAREST = {
    "round": "gabled",
    "gambrel": "gabled",
    "saltbox": "gabled",
    "mansard": "hipped",
    "half_hipped": "hipped",
    "onion": "dome",
    "spherical": "dome",
    "cone": "pyramid",
    "conical": "pyramid",
}

HOUSES = "house detached semidetached_house bungalow cabin farm static_caravan houseboat".split()
FLATS = "apartments residential dormitory terrace".split()
OFFICES = "office commercial bank government public civic hotel".split()
HALLS = "industrial warehouse factory manufacture garage garages shed hangar parking depot service".split()
COVERS = "bridge_structure roof carport".split()
SMALL = "garage shed garages shelter roof".split()
TALL = "church cathedral mosque temple".split()

# A house in a row has a front of fewer metres than this.
NARROW = 12

# Walls that hang on a frame of steel or concrete. They are younger than those of stone and brick.
MODERN = "glass fins ribbon slab".split()

# From which years on flat roofs have houses of lifts and water tanks, and machines that cool a house.
LIFTS_SINCE, MACHINES_SINCE = 1890, 1950
# A style is there in up to three forms, for roofs that have all that is usual and for those that have less.
LESS = {"": (), " no machines": ("plant",), " rim alone": ("lifts", "plant", "tanks")}


def buildings_of(square, heights, habits, years=None):
    """The buildings of a square as records of a recipe, the styles that they use, and a few counts of what was found."""
    raw = square.raw
    solids, counts = solids_of(square, habits, years)
    whose, area = solids["whose"], shapely.area(solids["shape"])
    if not len(area):
        return {}, [], counts
    luck = Luck(solids["seeds"])
    middle = shapely.centroid(solids["shape"])
    east, north = shapely.get_x(middle), shapely.get_y(middle)

    top, known = tops_of(solids, area, habits, luck)
    counts["with a height of their own"] = int(known.sum())
    start = np.where(np.isnan(solids["min_height"]), solids["min_floor"] * habits.floor, solids["min_height"])
    start = np.minimum(np.nan_to_num(start), top - 0.5)
    # The parts of one building stand on the same ground, and each height of ours counts from the ground under its own.
    under = heights.at(east, north)
    size = np.bincount(whose, area)
    lift = (np.bincount(whose, area * under) / np.maximum(size, 1e-9))[whose] - under

    ahead, _, wide = boxes_of(solids["shape"])
    is_old = solids["built"] < (habits.modern_since or -np.inf)
    sort = walls_of(solids, area, wide, top, start, luck, is_old)
    shape = roofs_of(solids, area, top, start, sort, habits, luck, counts)
    rise = rises_of(solids, shape, top - start, wide / 2, habits, luck)
    wall, roof = colours_of(raw, solids, area, top, shape, sort, east, north, habits, luck)
    look = roof_looks(solids, shape, sort)
    along = ridges_of(solids, shape, ahead)

    # A town has three sizes of floors and windows for each sort of wall, and one where the roof is less usual.
    step = np.where((look == "gravel") & (sort != "plain"), (luck.of(4) * 3).astype(int), 1)
    less = lacks_of(solids, top, start)
    styles, records = {}, []
    for at in np.lexsort((area, start, north, east, solids["seeds"], -top)):
        usual, has = (things_on(sort[at], look[at], shape[at], form, habits) for form in ("", less[at]))
        name = f"{sort[at]} {look[at]} {shape[at]} {('low', 'usual', 'high')[step[at]]}{'' if has == usual else less[at]}"
        if name not in styles:
            styles[name] = style_of(name, sort[at], look[at], shape[at], step[at], habits, has)
        record = {"style": name, "outline": corners(shapely.get_exterior_ring(solids["shape"][at]), 2)}
        if solids["lives"][at]:
            record["life"] = solids["lives"][at]
        yards = [corners(ring, 2) for ring in solids["shape"][at].interiors if shapely.Polygon(ring).area > 4]
        if yards:
            record["yards"] = yards
        begins = round(float(start[at] + lift[at]), 2) if start[at] > 0 else 0
        ends = max(round(float(top[at] - rise[at] + lift[at]), 2), round(begins + 0.1, 2), 1)
        record["height"] = ends
        if begins > 0:
            record["from"] = begins
        if rise[at] > 0:
            record["roof height"] = max(round(float(rise[at]), 2), 0.1)
        if not np.isnan(along[at]):
            record["along"] = round(float(along[at]) % 360, 1) % 360
        record["wall colour"], record["roof colour"] = wall[at], roof[at]
        records.append(record)
    return styles, records, counts


class Luck:
    """Numbers from 0 to 1 that belong to a building, so that all of its parts share them."""

    def __init__(self, whose):
        self.whose = whose

    def of(self, sort):
        return chance(self.whose, sort)


def with_ids(raw):
    """Refuses tables in which a dated building could not be told from another one."""
    ids = raw.column("building", "id")
    if len(set(ids)) != len(ids) or not all(map(is_id, ids)):
        raise SystemExit("In building.parquet, give every dated building a distinct, non-empty map id.")
    under = raw.column("building_part", "is_underground")
    if not all(is_id(name) or is_under for name, is_under in zip(raw.column("building_part", "building_id"), under)):
        raise SystemExit("In building_part.parquet, give each part the map id of the building it belongs to.")


def is_id(name):
    return isinstance(name, str) and bool(name.strip())


def dated_in(square, years):
    """The ids with dates of their own that a building or a part in a square has."""
    _, whole = square.own("building", "id")
    _, parts = square.own("building_part", "building_id")
    return years.intervals.keys() & {*whole["id"], *parts["building_id"]}


def solids_of(square, habits, years=None):
    """Each building, or the parts that stand for it: the shape, what a map says of it, and whose it is."""
    raw = square.raw
    whole, held = square.own("building", "id", "class", "subtype", *COLUMNS)
    parts, of_parts = square.own("building_part", "building_id", *COLUMNS)
    number = {name: at for at, name in enumerate(held["id"])}
    owner = np.array([number.get(name, -1) for name in of_parts["building_id"]], int)
    whole, parts = shapely.make_valid(whole), shapely.make_valid(parts)
    above = [~np.asarray(table["is_underground"], dtype=bool) for table in (held, of_parts)]

    begins, ends = stands_of(of_parts, habits)
    _, high = stands_of(held, habits)
    near = lambda part: beside(raw, parts[part], of_parts["building_id"][part], habits)
    fitted = Parts(whole, high, parts, begins, ends, np.where(above[1], owner, -1), habits.floor, near)
    whole, is_podium, moved = fitted.outlines, fitted.is_podium, fitted.begins != begins
    held["height"][is_podium], held["roof_shape"][is_podium] = fitted.high[is_podium], "flat"
    of_parts["min_height"][moved] = fitted.begins[moved]
    keep, keep_parts = np.flatnonzero(~fitted.is_told & above[0]), np.flatnonzero(~fitted.is_inside & above[1])
    # A part whose building nobody has drawn is one of its own.
    own = np.where(owner[keep_parts] < 0, len(whole) + keep_parts, owner[keep_parts])
    whose = np.concatenate([keep, own])
    # The same map id follows all parts, even where the whole outline is outside the cut.
    ids = np.concatenate([held["id"][keep], of_parts["building_id"][keep_parts]])
    columns = {name: np.concatenate([held[name][keep], of_parts[name][keep_parts]]) for name in COLUMNS}
    for name in ("class", "subtype"):
        columns[name] = np.concatenate(
            [held[name][keep], [held[name][at] if at >= 0 else None for at in owner[keep_parts]]]
        )

    shape, place = polygons(np.concatenate([whole[keep], parts[keep_parts]]))
    shape = shapely.simplify(shape, 0.15)
    lives = np.full(len(ids), None, dtype=object)
    in_summer = np.ones(len(ids), dtype=bool)
    built = np.full(len(ids), np.nan)
    if years:
        built[:] = [years.built(name) for name in ids]
        summer = int(raw.summer[:4])
        in_summer[:] = [years.standing(name, summer) for name in ids]
        lives[:] = [years.life(name) for name in ids]
        active = np.array([life is not None for life in lives], dtype=bool)[place]
        shape, place = shape[active], place[active]
    rim = np.array([np.abs(shapely.get_coordinates(piece)).max(initial=0) for piece in shape])
    edge = shapely.within(shape, raw.circle()) | (rim < raw.reach / 1.5)
    fits = edge & (shapely.area(shape) > 4) & shapely.is_valid(shape) & (shapely.get_type_id(shape) == 3)
    shape, place = shape[fits], place[fits]
    solids = {name: held[place] for name, held in columns.items()}
    for name in ("height", "min_height", "num_floors", "min_floor", "roof_height", "roof_direction"):
        solids[name] = numbers(solids[name])
    for name in ("class", "subtype", "facade_material", "roof_material", "roof_shape", "roof_orientation"):
        solids[name] = words(solids[name])
    # A dense row number is useful for sums, but changes whenever an earlier row is added.
    # Draw variation from a stable name instead. An unnamed part falls back to its outline.
    _, first, whose = np.unique(whose[place], return_index=True, return_inverse=True)
    seeds = np.empty(len(first), dtype=np.uint64)
    for at, index in enumerate(first):
        name = ids[place[index]]
        key = str(name).encode() if name else shape[index].wkb
        seeds[at] = int.from_bytes(hashlib.blake2b(key, digest_size=8).digest(), "little")
    solids["seeds"] = seeds[whose]
    solids["lives"] = lives[place]
    solids["in_summer"] = in_summer[place]
    solids["built"] = built[place]
    counts = {
        "buildings in the data": len(whole),
        "buildings told by their parts": int(fitted.is_told.sum()),
        "buildings that are the podium of their parts": int(is_podium.sum()),
        "buildings that make room for a lower part": int(fitted.is_cut.sum()),
        "parts that lie inside of their building": int(fitted.is_inside.sum()),
        "solids": len(shape),
        "of these parts": int((place >= len(keep)).sum()),
    }
    return {"shape": shape, "whose": whose, **solids}, counts


def stands_of(table, habits):
    """At which height each shape of a table begins, and at which it ends. NaN is an end that nobody has told."""
    foot, top, below, floors = (numbers(table[name]) for name in ("min_height", "height", "min_floor", "num_floors"))
    begins = np.nan_to_num(np.where(np.isnan(foot), below * habits.floor, foot))
    return begins, np.where(np.isnan(top), floors * habits.floor + 1, top)


def beside(raw, shape, own, habits):
    """What stands close to a part and belongs to other buildings: the shapes, and where each begins and ends."""
    west, south, east, north = shapely.bounds(shape)
    found = []
    for name, whose in (("building", "id"), ("building_part", "building_id")):
        shapes, held = raw.near(name, (west - 1, south - 1, east + 1, north + 1), whose, *COLUMNS)
        is_other = (held[whose] != own) & ~np.asarray(held["is_underground"], dtype=bool)
        begins, ends = stands_of(held, habits)
        found.append((shapely.make_valid(shapes)[is_other], begins[is_other], ends[is_other]))
    return [np.concatenate(columns) for columns in zip(*found)]


def tops_of(solids, area, habits, luck):
    """How high each reaches over its ground, and whether somebody has said so."""
    top = np.where(np.isnan(solids["height"]), solids["num_floors"] * habits.floor + 1, solids["height"])
    known = ~np.isnan(solids["height"])
    shed, house, block, hall = habits.heights
    usual = np.select([area < 35, area < 120, area < 600], [shed, house, block], hall) * (0.8 + 0.45 * luck.of(1))
    usual = np.where(np.isin(solids["class"], SMALL), 3 + luck.of(1), usual)
    usual = np.where(np.isin(solids["class"], TALL), np.maximum(usual, 14), usual)
    return np.maximum(np.where(np.isnan(top), usual, top), 2.4), known


def walls_of(solids, area, wide, top, start, luck, is_old=False):
    """The sort of its walls, by the names that the kit gives to walls. It follows from how high it is and from what it is for."""
    kind, group, made_of = solids["class"], solids["subtype"], solids["facade_material"]
    highest = np.zeros(solids["whose"].max(initial=-1) + 1)
    np.maximum.at(highest, solids["whose"], top)
    high, r = highest[solids["whose"]], luck.of(20)
    is_office = np.isin(kind, OFFICES) | np.isin(group, ("commercial", "civic"))
    is_flats = np.isin(kind, FLATS) | (group == "residential")
    is_hall = np.isin(kind, HALLS) | (group == "industrial") | ((area > 1400) & (high < 16))
    is_masonry = np.isin(made_of, ("brick", "stone"))

    low = np.select([high < 13, r < 0.86, r < 0.93], ["punched", "punched", "ribbon"], "glass")
    middle = np.select([r < 0.42, r < 0.62, r < 0.78, r < 0.9], ["piers", "slab", "ribbon", "glass"], "fins")
    tall = np.select([r < 0.36, r < 0.68, r < 0.86], ["piers", "glass", "fins"], "ribbon")
    sort = np.select([high < 42, high < 95], [low, middle], tall)
    flats = np.select([r < 0.45, r < 0.8], ["slab", "piers"], "glass")
    sort = np.where(is_flats & (high >= 30), np.where(high > 140, np.where(r < 0.7, "glass", "piers"), flats), sort)
    offices = np.select([r < 0.4, r < 0.6, r < 0.75], ["glass", "fins", "ribbon"], "piers")
    sort = np.where(is_office & (high >= 42), offices, sort)
    # High houses with flats had windows in walls of brick, and those with offices had piers of stone from foot to top.
    old = np.where(luck.of(25) < np.select([high < 42, is_flats], [0.6, 0.7], 0.25), "punched", "piers")
    sort = np.where(is_old & np.isin(sort, MODERN), old, sort)
    # A front this narrow is that of an old house in a row, whatever stands round it.
    sort = np.where((wide < NARROW) & (high < 42), "punched", sort)
    sort = np.where(np.isin(kind, HOUSES), "house", sort)
    sort = np.where(is_hall, "works", sort)
    sort = np.where((high < 6) & (area < 50), "plain", sort)
    sort = np.where(made_of == "glass", "glass", sort)
    sort = np.where((made_of == "brick") & (high < 42), "punched", sort)
    sort = np.where(is_masonry & (high >= 42) & np.isin(sort, ("glass", "fins", "ribbon")), "piers", sort)
    return np.where(np.isin(kind, COVERS) | (top - start < 2.6), "plain", sort)


def roofs_of(solids, area, top, start, sort, habits, luck, counts):
    """The shape of each roof. Where nobody has said it, some low houses have one that slopes."""
    said = solids["roof_shape"]
    fills = area / np.maximum(shapely.area(shapely.oriented_envelope(solids["shape"])), 1e-6)
    r = luck.of(30)
    is_low = (top < 14) & (area < 700) & (fills > 0.8) & (sort != "works")
    slopes = ((sort == "house") & (r < habits.sloped_houses)) | (is_low & (r < habits.sloped))
    slopes |= np.isin(solids["class"], TALL) & (fills > 0.6)
    by_rule = np.where(slopes & (start == 0), np.where(luck.of(31) < 0.72, "gabled", "hipped"), "flat")
    shape = np.where(said == "", by_rule, "flat").astype("U8")
    for table in (ROOFS, NEAREST):
        for theirs, ours in table.items():
            shape[said == theirs] = ours
    counts["roofs with a shape of their own"] = int((said != "").sum())
    counts["roofs that ours cannot say"] = int(np.isin(said, [*NEAREST]).sum())
    return shape


def boxes_of(shapes):
    """The way that each outline lies, along its longer side, and how long and how wide it is."""
    box = shapely.get_coordinates(shapely.get_exterior_ring(shapely.oriented_envelope(shapes))).reshape(-1, 5, 2)
    one, other = box[:, 1] - box[:, 0], box[:, 2] - box[:, 1]
    first, second = np.hypot(*one.T), np.hypot(*other.T)
    longer = np.where((first >= second)[:, None], one, other)
    return (
        np.degrees(np.arctan2(longer[:, 0], longer[:, 1])) % 180,
        np.maximum(first, second),
        np.minimum(first, second),
    )


def rises_of(solids, shape, high, half, habits, luck):
    """How far the highest line of each roof lies over its walls."""
    rise = half * habits.slope * (1 + 0.3 * luck.of(2))
    rise = np.select(
        [shape == "flat", shape == "dome", shape == "pyramid", shape == "shed"],
        [0, half * 0.9, np.minimum(half * 1.1, high * 0.45), half * 0.5],
        rise,
    )
    rise = np.minimum(rise, high * 0.6)
    is_said = ~np.isnan(solids["roof_height"]) & (shape != "flat") & (solids["roof_height"] > 0)
    return np.where(is_said, np.minimum(solids["roof_height"], high * 0.98), rise)


def ridges_of(solids, shape, ahead):
    """The way that the highest line of a roof runs, where that does not follow from the outline."""
    down = solids["roof_direction"]
    # A shed roof falls away to the right of whoever walks along its highest line. Other roofs fall to both sides.
    along = np.where(shape == "shed", down - 90, np.where(np.isin(shape, ("gabled", "hipped")), down + 90, np.nan))
    is_across = np.isin(shape, ("gabled", "hipped")) & np.isnan(along) & (solids["roof_orientation"] == "across")
    return np.where(is_across, ahead + 90, along)


def roof_looks(solids, shape, sort):
    """What covers each roof, by the names that the kit gives to roofs. Few towers have shingles, and few houses have metal."""
    is_low = np.isin(sort, ("house", "punched", "works"))
    return np.select(
        [shape != "flat", solids["roof_material"] == "grass"],
        [np.where(is_low, "shingles", "metal"), "grass"],
        "gravel",
    )


def lacks_of(solids, top, start):
    """What each roof lacks, by the names in `LESS`: where another part of the house stands on it, and before there was any."""
    shapes, whose = solids["shape"], solids["whose"]
    middle = shapely.centroid(shapes)
    middle = np.where(shapely.contains_properly(shapes, middle), middle, shapely.point_on_surface(shapes))
    under, over = shapely.STRtree(shapes).query(middle, predicate="within")
    carries = (whose[under] == whose[over]) & (top[over] > top[under] + 1) & (start[over] < top[under] + 4)
    is_under = np.zeros(len(shapes), dtype=bool)
    is_under[under[carries]] = True
    until = np.array([(life or {}).get("end", np.inf) for life in solids["lives"]], float)
    return np.select([is_under | (until <= LIFTS_SINCE), until <= MACHINES_SINCE], [" rim alone", " no machines"], "")


def things_on(sort, look, shape, less, habits):
    """What stands on a roof, for its style."""
    if shape != "flat" or look != "gravel":
        return {}
    return {name: told for name, told in habits.on_roofs.get(sort, {}).items() if name not in LESS[less]}


def style_of(name, sort, look, shape, step, habits, has):
    wall = habits.walls[sort]
    material = {"gravel": "gravel", "grass": "turf", "metal": "steel", "shingles": "bitumen"}[look]
    style = {
        "name": name,
        "walls": sort,
        "material": wall.material,
        "roof": {"shape": str(shape), "look": str(look), "material": material, **has},
    }
    if sort != "plain":
        style["floor"] = round(wall.floor * (0.96, 1, 1.04)[step], 2)
        style["bay"] = round(wall.bay * (0.92, 1.01, 1.1)[step], 2)
    return style


def colours_of(raw, solids, area, top, shape, sort, east, north, habits, luck):
    """The colours of walls and roofs. The satellite says how bright a large roof is, and neighbours look alike."""
    block = np.floor(east / 140).astype(int) * 100003 + np.floor(north / 140).astype(int)
    near = np.clip(chance(block, 3) * 0.55 + luck.of(21) * 0.45, 0, 0.999)
    wall = np.zeros((len(sort), 3))
    for name, look in habits.walls.items():
        its = sort == name
        wall[its] = pick(look.colours, (near if name in ("punched", "house") else luck.of(22))[its])
    is_brick = (sort == "piers") & (luck.of(26) < 0.45)
    wall[is_brick] = pick(habits.walls["punched"].colours, luck.of(27)[is_brick])
    wall *= (0.88 + 0.24 * luck.of(23))[:, None]
    said, is_said = light_of(solids["facade_color"])
    wall = np.where(is_said[:, None], np.clip(said, 0.012, 0.72) * np.where(sort == "glass", 0.55, 0.95)[:, None], wall)

    seen = np.stack([raw.grid(f"s2_{raw.summer}_{band}").at(east, north) / 1e4 for band in ("B04", "B03", "B02")], 1)
    usual = pick(habits.flat_roofs, np.clip(chance(block, 4) * 0.35 + luck.of(28) * 0.65, 0, 0.999))
    usual *= (0.85 + 0.3 * luck.of(29))[:, None]
    trust = np.clip((area - 180) / 900, 0, 0.92) * (top < 70)
    trust = np.where(top < 14, np.maximum(trust, np.clip((area - 60) / 500, 0, 0.75)), trust)[:, None]
    roof = usual * (1 - trust) + np.clip(seen * 1.12, 0.02, 0.72) * trust
    # The light could belong to a different roof on the same plot.
    roof = np.where(solids["in_summer"][:, None], roof, usual)
    sloped = pick(habits.sloped_roofs, luck.of(32)) * (0.85 + 0.3 * luck.of(33))[:, None]
    roof = np.where((shape != "flat")[:, None], sloped, roof)
    for material, colour in {"grass": "#5f7040", "glass": "#5d6d74", "copper": "#6f9c8a"}.items():
        roof[solids["roof_material"] == material] = light_of([colour])[0][0]
    said, is_said = light_of(solids["roof_color"])
    roof = np.where(is_said[:, None], np.clip(said, 0.015, 0.75), roof)
    return in_digits(wall), in_digits(roof)


def pick(colours, luck):
    light = light_of(colours)[0]
    return light[np.minimum((luck * len(light)).astype(int), len(light) - 1)]


# A map often has no more than a word for a colour, such as "blue", and that comes as the blue of a screen. No wall is as full
# as that, so each of these stands for a paint, a brick or a glass that people call by the same word.
PAINTS = {
    "#0000ff": "#6a7f9a",
    "#00008b": "#4a5873",
    "#000080": "#4a5873",
    "#00ffff": "#8fb0b2",
    "#008080": "#5f807d",
    "#20b2aa": "#74968f",
    "#40e0d0": "#8fb5aa",
    "#008000": "#6d7f5c",
    "#00ff00": "#8ea072",
    "#808000": "#7f7b52",
    "#ffff00": "#dcc27a",
    "#ffd700": "#d4b465",
    "#ffa500": "#cc9258",
    "#ff8c00": "#c4824c",
    "#ff4500": "#b4674a",
    "#ff0000": "#a04a3c",
    "#dc143c": "#9c4545",
    "#800000": "#70403a",
    "#a52a2a": "#80503f",
    "#800080": "#7c667c",
    "#ff00ff": "#b98ba6",
    "#ffc0cb": "#d8b3aa",
}


def light_of(colours):
    """Colours in six digits as shares of red, green and blue light, and whether each is one."""
    colours = [PAINTS.get(colour.lower(), colour) if colour else colour for colour in colours]
    is_one = np.array(
        [bool(colour) and len(colour) == 7 and set(colour[1:]) <= set("0123456789abcdefABCDEF") for colour in colours]
    )
    sound = [colour if fits else "#000000" for colour, fits in zip(colours, is_one)]
    shown = (
        np.array([[int(colour[at : at + 2], 16) for at in (1, 3, 5)] for colour in sound], float).reshape(-1, 3) / 255
    )
    return np.where(shown <= 0.04045, shown / 12.92, ((shown + 0.055) / 1.055) ** 2.4), is_one


def in_digits(light):
    light = np.clip(light, 0, 1)
    shown = np.where(light <= 0.0031308, light * 12.92, 1.055 * light ** (1 / 2.4) - 0.055)
    red, green, blue = np.rint(shown * 255).astype(int).T
    return [f"#{value:06x}" for value in (red << 16) | (green << 8) | blue]
