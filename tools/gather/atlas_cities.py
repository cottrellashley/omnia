"""Generate small contemporary surveys from pinned public Overture vector tiles.

Run with a private range cache and output directory. See the atlas cities handoff.
The viewer reads the generated data and never connects to the source archives.
"""

import argparse
import csv
import json
import math
from collections import Counter
from itertools import pairwise
from pathlib import Path

from atlas_cities_tiles import RELEASE, TAGS, Archive, grid
from shapely import STRtree, get_parts, make_valid, set_precision, union_all
from shapely.geometry import LineString, Point, Polygon, box

# Masonry, plaster and painted metal. The palette is art direction, not a survey of finishes.
COLOURS = {
    "slate": ("c6ae94", "c6876e", "65707d", "524c56"),
    "clay": ("e3c7a0", "dd9674", "b66346", "cc7b55"),
    "brick": ("b97b60", "d6b48f", "695b55", "90694f"),
    "glass": ("aeafb1", "c7bfae", "788695", "867971"),
    "sand": ("deb785", "ebd7ae", "be996b", "ceac82"),
    "palm": ("d5ba9f", "e0c17d", "55858a", "a44f42"),
}
WIDTH = {  # decimetres, estimated from the mapped road class
    "motorway": 90,
    "trunk": 90,
    "primary": 92,
    "secondary": 82,
    "tertiary": 75,
    "residential": 61,
    "living_street": 44,
    "unclassified": 58,
    "service": 35,
    "pedestrian": 31,
    "alley": 28,
    "track": 28,
    "footway": 19,
}
CREDIT = "© OpenStreetMap contributors, Overture Maps Foundation"
LICENCE = (
    "Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/"
)


def appearance(name, walls, material, tint, roofs, colour, storey, bay):
    pitched = roofs in ("gabled", "hipped")
    roof = {
        "shape": roofs,
        "look": "shingles" if pitched else "gravel",
        "material": "bitumen" if pitched else "gravel",
        "colour": "#" + colour,
    }
    if pitched:
        roof["pitch"] = 28
    else:
        roof.update(rim=0.56, lifts=0.58, plant=0.46)
    return {
        "name": name,
        "walls": walls,
        "material": material,
        "colour": "#" + tint,
        "floor": storey,
        "bay": bay,
        "roof": roof,
    }


def library():
    styles = {}
    for key, (a, b, c, d) in COLOURS.items():
        for label, walls, material, colour, roof, shade in (
            ("row", "punched", "brick", a, "flat", c),
            ("court", "piers", "stone", b, "flat", d),
            ("house", "house", "brick", a, "gabled", d),
            ("villa", "punched", "stone", b, "hipped", c),
        ):
            name = key + "-" + label
            styles[name] = appearance(
                name, walls, material, colour, roof, shade, 3.2, 2.4
            )
    for name, walls, material, colour, shade, storey, bay in (
        ("curtain", "glass", "glass", "78a4b1", "85929a", 3.8, 1.65),
        ("banded", "ribbon", "concrete", "c8c0ad", "aaa593", 3.6, 2.15),
        ("tower", "fins", "steel", "617588", "949599", 3.95, 1.95),
        ("shed", "works", "concrete", "aa9c89", "8b918b", 4.0, 3.0),
    ):
        styles[name] = appearance(
            name, walls, material, colour, "flat", shade, storey, bay
        )
    return {"assets": "district", "version": 1, "entries": styles}


def choices(palette):
    return [
        "district/" + palette + "-" + key for key in ["row", "court", "house", "villa"]
    ] + ["district/" + key for key in ["curtain", "banded", "tower", "shed"]]


def centred(seed, zoom):
    """Stay inside one source tile. There is no MVT edge clipping inside the survey."""
    lon, lat = float(seed["lon"]), float(seed["lat"])
    x, y = grid(lon, lat, zoom)
    span = 40000000 * math.cos(math.radians(lat)) / 2**zoom
    margin = min(0.46, (int(seed.get("radius") or 400) + 32) / span)

    def within(value):
        return min(max(value, int(value) + margin), int(value) + 1 - margin)

    lon = 360 * within(x) / 2**zoom - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * within(y) / 2**zoom))))
    return (round(lon, 7), round(lat, 7))


def features(archive, centre, wanted, reach=435, tile=None):
    # Convert the local piece of Mercator to an east/north tangent grid in metres.
    lon, lat = centre
    zoom = archive.zoom
    u, v = grid(lon, lat, zoom)
    x, y = tile or (int(u), int(v))
    scale = 2**zoom
    east = math.cos(math.radians(lat)) * 6371000
    for name, layer in archive.tile(x, y).items():
        if name not in wanted:
            continue
        n = layer["extent"]
        extent = (reach * n * scale) / (math.tau * east)
        px, py = (u - x) * n, (v - y) * n

        def here(a, b, n=n, px=px):
            phi = math.atan(math.sinh(math.pi * (1 - 2 * (y + b / n) / scale)))
            return (
                math.tau * (a - px) * east / (n * scale),
                (phi - math.radians(lat)) * 6371000,
            )

        for feature in layer["features"]:
            prop = feature["properties"]
            if not wanted[name](prop):
                continue
            geo = feature["geometry"]
            geometry = geo["type"]
            if geometry not in (
                "Point",
                "LineString",
                "Polygon",
                "MultiPolygon",
                "MultiLineString",
            ):
                continue
            routes = (
                geo["coordinates"]
                if geometry.startswith("Multi")
                else [geo["coordinates"]]
            )
            for route in routes:
                if geometry == "Point":
                    a, b = route
                    if max(abs(a - px), abs(b - py)) < extent:
                        yield name, prop, Point(here(a, b))
                    continue
                ring = route[0] if geometry.endswith("Polygon") else route
                xx, yy = zip(*ring)
                if max(min(xx) - px, px - max(xx), min(yy) - py, py - max(yy)) > extent:
                    continue
                if geometry.endswith("Polygon"):
                    polygon = Polygon(
                        [here(*p) for p in ring],
                        [[here(*p) for p in h] for h in route[1:]],
                    )
                    if polygon.is_valid:
                        yield name, prop, polygon
                    else:
                        for piece in get_parts(make_valid(polygon)):
                            if isinstance(piece, Polygon):
                                yield name, prop, piece
                else:
                    yield name, prop, LineString([here(*p) for p in route])


def as_row(points):
    return [round(v * 10) for point in points for v in point]


def ring(poly):
    return as_row(poly.exterior.coords[:-1])


def simple_patches(surface):
    """A single ring cannot describe an island. Split a holed patch through its interior."""
    for part in get_parts(set_precision(surface, 0.1)):
        if not isinstance(part, Polygon) or part.area < 5:
            continue
        if not part.interiors:
            yield part
            continue
        x0, y0, x1, y1 = part.bounds
        split = Polygon(part.interiors[0]).representative_point().x
        # A coarse cut through a very narrow hole can snap onto its boundary. Use a
        # constrained triangulation for the rare remainder to avoid an endless split.
        for x, xx in ((x0, split), (split, x1)):
            for piece in get_parts(part.intersection(box(x, y0, xx, y1))):
                if not isinstance(piece, Polygon) or piece.area < 5:
                    continue
                if piece.interiors:
                    from shapely import constrained_delaunay_triangles

                    yield from get_parts(constrained_delaunay_triangles(piece))
                else:
                    yield piece


def ground_patches(surface):
    # Cut through all lake interiors before serialising a ground mask as single
    # rings. One strip per lake avoids hundreds of little triangles inland.
    for poly in get_parts(set_precision(surface, 0.1)):
        if not isinstance(poly, Polygon):
            continue
        if len(poly.interiors) < 2:
            yield from simple_patches(poly)
            continue
        west, south, east, north = poly.bounds
        cuts = sorted(
            {west, east, *(Polygon(h).representative_point().x for h in poly.interiors)}
        )
        for x, xx in pairwise(cuts):
            yield from simple_patches(poly.intersection(box(x, south, xx, north)))


def attributes(p, area, palette):
    seed = int(p["id"].replace("-", "")[-8:], 16)
    floors = p.get("num_floors")
    direct = isinstance(floors, int) and 0 < floors <= 130
    if not direct:
        high = p.get("height", 0)
        floors = (
            max(1, round(high / (3.7 if high >= 35 else 3.2)))
            if 2 <= high <= 470
            else None
        )
    if p.get("class") in (
        "garage",
        "garages",
        "shed",
        "warehouse",
        "hangar",
        "industrial",
    ):
        style = 7
    elif (floors or 0) > 12 or p.get("facade_material") == "glass":
        style = 4 + seed % 3
    elif (floors or 0) >= 7:
        style = 5 if palette in ("glass", "palm") else 1
    elif p.get("roof_shape") in ("gabled", "hipped"):
        style = 2 if p["roof_shape"] == "gabled" else 3
    elif p.get("roof_shape") == "flat" or palette == "sand" or area > 450:
        style = seed % 2
    elif palette in ("slate", "clay") or (area < 165 and palette in ("palm", "brick")):
        style = 2 + seed % 2
    else:
        style = seed % 2
    return style, floors, direct


def buildings(features, circle, water, palette):
    seen = set()
    for _, p, g in features:
        if not isinstance(g, Polygon) or g.area < 18:
            continue
        cut = g.intersection(circle).simplify(0.45)
        for piece in get_parts(set_precision(cut, 0.1)):
            if not isinstance(piece, Polygon) or piece.area < max(18, g.area * 0.35):
                continue
            if piece.intersection(water).area > 0.08 * piece.area:
                continue
            signature = piece.normalize().exterior.wkb
            if signature in seen:
                continue
            seen.add(signature)
            style, floors, direct = attributes(p, piece.area, palette)
            yards = [
                as_row(h.coords[:-1]) for h in piece.interiors if Polygon(h).area >= 5
            ]
            yield piece, [style, floors, None, ring(piece), *yards], direct, p


def footprints(rows):
    # A cut can expose an overlap on a much smaller piece. Recheck divided
    # floor plates with their new areas and stop if a source needs review.
    for _ in range(3):
        after = list(trimmed(rows))
        if after == rows:
            return rows
        rows = after
    raise ValueError("Overlapping floor plates need review.")


def trimmed(rows):
    """Render nested towers and podiums as a single envelope on the decimetre lattice.

    Work only on substantial overlaps. The normal sub-metre survey noise along
    party walls is outside this rule. Keep the higher roof and cut its outline
    out of the lower floor plate. Keep the remaining exterior and real yards.
    """

    def corners(flat):
        return list(zip(flat[::2], flat[1::2]))

    def encode(coords):
        return [round(v) for xy in coords[:-1] for v in xy]

    def priority(i):
        # No observed floor count means the runtime can infer 1 to 4 floors.
        # Prefer the better-supported height on a tie and keep input order stable.
        style, floors, *_ = rows[i]
        step = (3.2, 3.2, 3.2, 3.2, 3.8, 3.6, 3.95, 4.0)[style]
        return ((floors or 2) * step, floors is not None, -i)

    outlines = [Polygon(corners(r[3]), [corners(h) for h in r[4:]]) for r in rows]
    index = STRtree(outlines)
    conflicts = {}
    for i, poly in enumerate(outlines):
        for j in index.query(poly, predicate="intersects"):
            if j <= i:
                continue
            other = outlines[j]
            overlap = poly.intersection(other).area
            if overlap <= min(5000, min(poly.area, other.area) * 0.2):
                continue
            lower, upper = sorted([i, int(j)], key=priority)
            conflicts.setdefault(lower, []).append(outlines[upper])

    for i, row in enumerate(rows):
        if i not in conflicts:
            yield row
            continue
        reduced = outlines[i].difference(union_all(conflicts[i]))
        for part in get_parts(set_precision(reduced, 1.0)):
            if isinstance(part, Polygon) and part.area >= 100:
                yield [
                    *row[:3],
                    encode(part.exterior.coords),
                    *(encode(y.coords) for y in part.interiors),
                ]


def driveable(p):
    flags = p.get("road_flags", "")
    if any(flag in flags for flag in ("is_tunnel", "is_indoor", "is_bridge")):
        return False
    if p.get("subclass") in ("sidewalk", "driveway", "crosswalk", "parking_aisle"):
        return False
    return p.get("subtype") == "road" and p.get("class") in WIDTH


def streets(features, circle, water):
    names = Counter()
    paths = []
    for _, p, g in features:
        if not isinstance(g, LineString):
            continue
        width = WIDTH[p["class"]]
        denied = [
            r.get("when", {})
            for r in json.loads(p.get("access_restrictions", "[]"))
            if r.get("access_type") == "denied" and "between" not in r
        ]
        if {"heading": "forward"} in denied:
            g = g.reverse()
        both = not any(
            r in denied for r in ({"heading": "forward"}, {"heading": "backward"})
        )
        # Narrow walks remain visible but cannot carry vehicle streams.
        if p["class"] in ("pedestrian", "footway", "alley", "track", "service"):
            both = True
        pieces = g.intersection(circle).difference(water.buffer(width / 20 + 1))
        for line in get_parts(set_precision(pieces.simplify(0.5), 0.1)):
            if not isinstance(line, LineString) or line.length < 7:
                continue
            if p.get("@name") and width >= 40:
                names[p["@name"]] += line.length / (
                    1 + line.distance(Point(0, 0)) / 100
                )
            paths.append([width, int(both), as_row(line.coords)])
    return paths, names


def planted(surveyed, plots, roads, water, circle, climate):
    """Keep mapped trees where there is room. Fill only illustrative clear verges."""
    paths = [(LineString(zip(coords[::2], coords[1::2])), w) for w, _, coords in roads]
    # Street rows are decimetres. Convert once before testing against other features.
    lines = [
        (LineString([(x / 10, y / 10) for x, y in line.coords]), w / 10)
        for line, w in paths
    ]
    forbidden = STRtree(
        [*plots, water, *(line.buffer(w / 2 + 0.8) for line, w in lines)]
    )
    cells = set()
    rows = []

    def add(p):
        key = (math.floor(p.x / 6), math.floor(p.y / 6))
        if (
            key not in cells
            and circle.contains(p)
            and not forbidden.query(p.buffer(0.8), predicate="intersects").size
        ):
            cells.add(key)
            rows.append((p.x, p.y))

    for point in surveyed:
        add(point)
    observed = len(rows)
    spacing = 56 if climate == "sand" else 24 if climate == "palm" else 32
    for line, width in lines:
        if width < 6 or line.length < 35:
            continue
        for side in (-1, 1):
            verge = line.offset_curve(side * (width / 2 + 2.5))
            for offset in range(14, int(verge.length) - 12, spacing):
                add(verge.interpolate(offset))
    return as_row(rows), observed


def sources(tile, names):
    return [
        {
            "key": "map",
            "title": f"Overture Maps {RELEASE}. Clipped and simplified buildings, transport and base, tile {tile}",
            "by": "Overture Maps Foundation. Local footprint sources include "
            + ", ".join(names),
            "link": "https://docs.overturemaps.org/attribution/",
            "licence": LICENCE
            + ". The derived geographic data is offered under ODbL 1.0 with this repository.",
            "credit": CREDIT,
            "onPicture": CREDIT,
        },
        {
            "key": "model",
            "by": "Omnia",
            "credit": "Omnia",
            "licence": "Illustration",
            "title": "Illustrative replacement dates, predecessors, road widths and ages, traffic, styles, missing storeys and extra trees. Level local ground.",
        },
    ]


def layers(archives, centre):
    plots = list(
        features(
            archives["buildings"],
            centre,
            {
                "building": lambda p: (
                    not p.get("is_underground")
                    and p.get("class") not in ("ruins", "roof")
                ),
            },
        )
    )
    routes = list(features(archives["transportation"], centre, {"segment": driveable}))
    base = list(
        features(
            archives["base"],
            centre,
            {
                "water": lambda p: p.get("class") not in ("swimming_pool", "fountain"),
                "land": lambda p: p.get("class") in ("tree", "grass", "wood", "forest"),
                "land_use": lambda p: (
                    p.get("class")
                    in ("garden", "grass", "park", "pitch", "recreation_ground")
                ),
            },
        )
    )
    return plots, routes, base


def shoreline(archive, centre, radius, circle, water):
    # The outer quarter of a survey may fade into the larger globe. Keep its
    # full built area inside opaque ground, including the edges of tiny islands.
    extended = math.ceil(radius * 1.4)
    disc = Point(0, 0).buffer(extended - 0.4, quad_segs=48)
    collar = disc.difference(circle)
    zoom = archive.zoom
    u, v = grid(*centre, zoom)
    margin = (
        (extended + 2)
        * 2**zoom
        / (math.tau * 6371000 * math.cos(math.radians(centre[1])))
    )
    land, wet = [], []
    wanted = {
        "water": lambda p: p.get("class") not in ("swimming_pool", "fountain"),
        "land": lambda p: p.get("class") == "land",
    }
    for x in range(int(u - margin), int(u + margin) + 1):
        for y in range(int(v - margin), int(v + margin) + 1):
            for layer, _, shape in features(
                archive, centre, wanted, extended + 2, (x, y)
            ):
                if isinstance(shape, Polygon):
                    (land if layer == "land" else wet).append(shape)
    # Exclude observed water beyond the buildings. Existing interior waterways
    # and all inhabited features remain unchanged.
    outside = union_all(wet).intersection(collar)
    ground = union_all(land).intersection(disc).difference(water).difference(outside)
    return extended, ground


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")


def build(seed, archives, out):
    key, palette = seed["id"], seed["palette"]
    centre = centred(seed, archives["buildings"].zoom)
    x, y = grid(*centre, archives["buildings"].zoom)
    tile = f"14/{int(x)}/{int(y)}"
    coast = seed["coast"] == "yes"
    plots, routes, base = layers(archives, centre)
    # The radius shrinks in dense districts. Outside the disc the ordinary world keeps ownership.
    distances = sorted(
        g.centroid.distance(Point(0, 0)) for _, _, g in plots if g.area >= 18
    )
    radius = 400 if len(distances) < 375 else min(400, max(92, int(distances[374])))
    radius = min(radius, int(seed.get("radius") or 400))
    circle = Point(0, 0).buffer(radius - 0.4, quad_segs=48)

    def cover(is_water):
        shapes = [
            g
            for layer, _, g in base
            if isinstance(g, Polygon) and (layer == "water") == is_water
        ]
        return union_all(shapes).intersection(circle).simplify(0.6)

    water = cover(True)
    lawns = cover(False).difference(water)
    rows = list(buildings(plots, circle, water, palette))
    roads, names = streets(routes, circle, water)
    result = {
        "id": key,
        "centre": list(centre),
        "across": radius * 2,
        "plots": len(rows),
        "streets": len(roads),
    }
    if seed.get("reference"):
        result.update(
            site=[float(seed["site_lon"]), float(seed["site_lat"])],
            reference=seed["reference"],
        )
    if not roads or len(rows) < 25:
        result["reason"] = "Insufficient present fabric for district ownership"
        return result
    trees, observed = planted(
        [g for layer, _, g in base if layer == "land" and isinstance(g, Point)],
        [item[0] for item in rows],
        roads,
        water,
        circle,
        palette,
    )
    original = Counter(p.get("@geometry_source", "Overture") for _, _, _, p in rows)
    label = seed.get("label") or (
        names.most_common(1)[0][0] if names else "Street survey"
    )
    name = f"{seed['name']} · {label}"
    start, paved, motors = (int(seed[field]) for field in ("start", "paved", "motors"))
    data = {
        "name": name,
        "centre": list(centre),
        "across": radius * 2,
        "arrival": round(radius * 0.8),
        "elevation": 0,
        "start": start,
        "paved": paved,
        "motors": motors,
        "survey": 2026,
        "side": seed["side"],
        "styles": choices(palette),
        "plots": footprints([row for _, row, _, _ in rows]),
        "streets": roads,
        "trees": trees,
        "lawns": [ring(poly) for poly in simple_patches(lawns)],
        "water": [ring(poly) for poly in simple_patches(water)],
    }
    if coast:
        edge, surface = shoreline(archives["base"], centre, radius, circle, water)
        data["across"] = result["across"] = edge * 2
        data["land"] = [ring(poly) for poly in ground_patches(surface)]
        if not data["land"]:
            raise ValueError(f"Missing coastline for {key}")
    module = seed["module"]
    part = {
        "use": "district/3",
        "key": "centre",
        "evidence": {"map": "worked out", "model": "example"},
        "data": data,
    }
    write(
        out / key / "centre.module.json",
        {
            "module": module,
            "version": 1,
            "of": "block:cosmos/earth",
            "sources": sources(tile, sorted(original)),
            "parts": [part],
        },
    )
    floors = sum(bool(row[1]) for _, row, _, _ in rows)
    reported = sum(int(actual) for _, _, actual, _ in rows)
    result.update(
        name=name,
        module=module,
        sourcePlots=len(rows),
        plots=len(data["plots"]),
        withStoreys=sum(row[1] is not None for row in data["plots"]),
        arrival=data["arrival"],
        trees=len(trees) // 2,
        observedTrees=observed,
        coverage=round(sum(g.area for g, *_ in rows) / circle.area, 3),
        floors=reported,
        heights=floors - reported,
        sources=original,
        water=len(data["water"]),
        wet=round(water.area / circle.area, 3),
        lawns=len(data["lawns"]),
    )
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--only", nargs="+")
    args = parser.parse_args()
    archives = {theme: Archive(args.cache, theme, args.offline) for theme in TAGS}
    with Path(__file__).with_suffix(".tsv").open(encoding="utf8") as f:
        seeds = list(csv.DictReader(f, delimiter="\t"))
    ids = {s["id"] for s in seeds}
    if len(ids) != len(seeds) or len({s["module"] for s in seeds}) != len(seeds):
        raise ValueError("Duplicate id or module name in the selection table.")
    if args.only and not set(args.only) <= ids:
        parser.error(f"Unknown survey {sorted(set(args.only) - ids)}")
    for key in ids:
        if not key or any(not word.isalnum() for word in key.split("-")):
            raise ValueError("Use short, hyphenated ids for survey folders.")
    write(args.output / "district.assets.json", library())
    for seed in seeds:
        if args.only and seed["id"] not in args.only:
            continue
        result = build(seed, archives, args.output)
        print(json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
