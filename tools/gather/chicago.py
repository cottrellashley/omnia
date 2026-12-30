"""Make two inland Chicago survey modules. Run from the repository root.

python3 -m venv film/cities/.venv
film/cities/.venv/bin/pip install pyshp==3.2.0 pyproj==3.8.0 shapely==2.2.0
film/cities/.venv/bin/python tools/gather/chicago.py film/cities OUTPUT_DIRECTORY

Only the archived public files are fetched. Nothing in Omnia needs these
packages to read, publish or visit a district. Reject lookalike input files.
"""

import argparse
import json
from hashlib import sha256
from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen
from zipfile import ZipFile

import pyproj
import shapefile
from shapely import (
    Point,
    Polygon,
    STRtree,
    get_parts,
    make_valid,
    set_precision,
    transform,
    union_all,
)
from shapely.geometry import shape

BUILDINGS = "osd-building-footprints/73327bfae4ebe7d84f2b1285c4f6bace8c68d4d7"
STREETS = "osd-street-center-line/ee45d118cec6760619568a5675278454d6324cf1"


def take(folder, source, file, checksum):
    local = folder / Path(file).name
    if not local.exists():
        url = f"https://raw.githubusercontent.com/Chicago/{source}/{file}"
        with urlopen(url, timeout=120) as response, local.open("wb") as out:
            copyfileobj(response, out)
    if sha256(local.read_bytes()).hexdigest() != checksum:
        raise ValueError(f"Unexpected {local}. Remove it to fetch the pinned archive.")
    return local


def style(name, walls, material, colour, floor, bay, roof, shade, pitch=0):
    top = {
        "shape": "flat",
        "look": roof,
        "material": "gravel" if roof == "gravel" else "steel",
        "colour": "#" + shade,
        "rim": 0.6,
        "lifts": 0.68,
        "plant": 0.48,
    }
    if pitch:
        top = {
            "shape": "gabled",
            "look": roof,
            "material": "bitumen",
            "colour": "#" + shade,
            "pitch": pitch,
        }
    return {
        "name": name,
        "walls": walls,
        "material": material,
        "colour": "#" + colour,
        "floor": floor,
        "bay": bay,
        "roof": top,
    }


# Entries are a style dictionary. Plot rows address a style by index, not by a wall or roof name.
BRICK = style("row", "punched", "brick", "a5654e", 3.25, 2.45, "gravel", "887b70")
STONE = style("stone", "piers", "stone", "d6bd96", 3.7, 2.15, "gravel", "bbb2a3")
LOOP = [
    BRICK,
    STONE,
    style("terracotta", "piers", "brick", "925541", 3.65, 2.25, "metal", "857a68"),
    style("glass", "glass", "glass", "7597ab", 4.1, 1.64, "metal", "b3bbc2"),
    style("steel", "fins", "steel", "445563", 4.05, 1.75, "gravel", "8b9399"),
    style("ribbons", "ribbon", "concrete", "cabcaa", 3.9, 2.9, "gravel", "b1ac99"),
]
WICKER = [
    BRICK,
    STONE,
    style("gable", "house", "wood", "cfb086", 3.0, 2.85, "shingles", "645959", 33),
    style("cottage", "house", "wood", "8eaaad", 3.1, 2.7, "shingles", "595c64", 29),
    style("yard", "works", "concrete", "9f9181", 3.4, 3.0, "metal", "85817d"),
]
# Keep both flat districts on the local zero plane. A local height here is relief
# above the globe, not a city elevation above sea level. The two cannot be mixed.
# Dates of street paving and traffic are illustrative.
# Both disks lie inland. A district including water needs shoreline data too.
SAMPLES = [
    ("loop", "Chicago Loop", (-87.63099, 41.87966), 1160, 0, 1830, 1885, 1905, LOOP),
    (
        "wicker-park",
        "Wicker Park, Chicago",
        (-87.6775, 41.9104),
        1480,
        0,
        1868,
        1898,
        1912,
        WICKER,
    ),
]


def as_ints(points):
    return [round(v * 10) for xy in points for v in xy]


def buildings_in(source, centre, local, circle, palette, start):
    x, y = pyproj.Transformer.from_crs(4326, 3435, always_xy=True).transform(*centre)
    # The source coordinates are in Illinois East US survey feet.
    span = circle.bounds[2] / 0.3048 + 10
    project = pyproj.Transformer.from_crs(3435, local, always_xy=True).transform
    for row in source.iterShapeRecords(bbox=(x - span, y - span, x + span, y + span)):
        r = row.record
        if r.BLDG_STATU != "ACTIVE":
            continue
        geo = transform(shape(row.shape.__geo_interface__), project, interleaved=False)
        cut = make_valid(geo).intersection(circle).simplify(0.35)
        for part in get_parts(set_precision(cut, 0.1)):
            if (
                not isinstance(part, Polygon)
                or part.area < 18
                or part.area < 0.25 * geo.area
            ):
                continue
            floors = r.STORIES if 0 < (r.STORIES or 0) <= 120 else None
            year = r.YEAR_BUILT if start <= (r.YEAR_BUILT or 0) <= 2015 else None
            # No administrative timestamps are interpreted as construction dates.
            seed = r.BLDG_ID
            if palette is LOOP:
                if (floors or 0) > 75:
                    style_id = 4
                elif (year or 0) >= 1950 or (not year and (floors or 0) >= 18):
                    style_id = 3 + seed % 3
                elif (floors or 0) > 5:
                    style_id = 1 + seed % 2
                else:
                    style_id = seed % 3
            elif part.area < 65:
                style_id = 4
            elif (floors or 2) <= 2 and part.area < 190:
                style_id = 2 + seed % 2
            else:
                style_id = seed % 2
            yield (
                part,
                [
                    style_id,
                    floors,
                    year,
                    as_ints(part.exterior.coords[:-1]),
                    *(as_ints(ring.coords[:-1]) for ring in part.interiors),
                ],
            )


def streets_in(file, centre, local, circle):
    project = pyproj.Transformer.from_crs(4326, local, always_xy=True).transform
    widths = {"2": 15, "3": 12, "4": 9, "5": 4}
    # This particular release has one feature per line.
    with file.open() as rows:
        for line in rows:
            if not line.startswith('{ "type": "Feature"'):
                continue
            feature = json.loads(line.rstrip(",\n"))
            data, g = feature["properties"], feature["geometry"]
            if not g or data["CLASS"] not in widths or data["F_ZLEV"] or data["T_ZLEV"]:
                continue
            lon, lat = g["coordinates"][0]
            if abs(lon - centre[0]) > 0.03 or abs(lat - centre[1]) > 0.03:
                continue
            route = transform(shape(g), project, interleaved=False).intersection(circle)
            for piece in get_parts(route):
                if piece.length > 8:
                    path = piece.simplify(0.25)
                    yield (
                        path.reverse() if data["DIR_TRAVEL"] == "T" else path,
                        widths[data["CLASS"]],
                        data["DIR_TRAVEL"] == "B",
                    )


def landscape(plots, routes, spacing, circle):
    # Put plausible street trees only where there is room. No trees inside
    # buildings, crossing streets or on top of trees of an adjacent block.
    occupied = STRtree(
        [*plots, *(line.buffer(width / 2 + 0.9) for line, width, _ in routes)]
    )
    trees = []
    cells = set()
    for line, width, _ in routes:
        if width < 6:
            continue
        for side in (1, -1):
            edge = line.offset_curve(side * (width / 2 + 2.2))
            for along in range(14, int(edge.length) - 12, spacing):
                p = edge.interpolate(along)
                cell = (int(p.x // 6), int(p.y // 6))
                if (
                    cell not in cells
                    and circle.contains(p)
                    and not occupied.query(p, predicate="intersects").size
                ):
                    cells.add(cell)
                    trees.append(p)
    return as_ints(p.coords[0] for p in trees)


def lawns_in(circle, ways):
    # The outline of each residential block comes from the street survey.
    # Grass between houses is illustrative. No extra image or 3D data.
    rows = union_all([line.buffer(width / 2 + 3.5) for line, width, _ in ways])
    yards = circle.buffer(-3).difference(rows).buffer(-2).buffer(2).simplify(1.4)
    return [
        as_ints(part.exterior.coords[:-1])
        for part in get_parts(set_precision(yards, 0.1))
        if isinstance(part, Polygon) and part.area > 120
    ]


def asset_keys(palette, entries):
    keys = []
    for style in palette:
        key = style["name"]
        if entries.setdefault(key, style) != style:
            raise ValueError(
                f"Different styles share the name {key}. Give each a unique name."
            )
        keys.append("chicago/" + key)
    return keys


def district(buildings, roads, licence, sample, entries, output):
    key, name, centre, across, elevation, start, paved, motors, palette = sample
    local = f"+proj=aeqd +lon_0={centre[0]} +lat_0={centre[1]} +datum=WGS84 +units=m"
    circle = Point(0, 0).buffer(across / 2 - 0.3, quad_segs=64)
    plots, rows = zip(*buildings_in(buildings, centre, local, circle, palette, start))
    ways = list(streets_in(roads, centre, local, circle))
    streets = [
        [width * 10, int(both), as_ints(line.coords)] for line, width, both in ways
    ]
    trees = landscape(plots, ways, 40 if palette is LOOP else 13, circle)
    # The data on the portal is published separately. Keep the MIT notice from
    # these two releases with the survey, including in the cooked source credits.
    sources = [
        {
            "key": k,
            "title": title,
            "by": "City of Chicago",
            "link": "https://github.com/Chicago/" + repo.replace("/", "/tree/"),
            "licence": "MIT. " + licence,
            "credit": "Copyright (c) 2013 City of Chicago",
        }
        for k, title, repo in [
            ("buildings", "Building footprints, 2015 snapshot", BUILDINGS),
            ("streets", "Street center lines", STREETS),
        ]
    ]
    sources.append(
        {
            "key": "model",
            "title": "Illustrative building heights, previous occupants of plots, undated construction, street widths, street dates, lawns, trees and traffic. Ground is level. The survey omits changes after 2015.",
            "by": "Omnia",
            "licence": "Illustration",
            "credit": "Omnia",
        }
    )
    data = {
        "name": name,
        "centre": centre,
        "elevation": elevation,
        "across": across,
        "arrival": round(across * 0.45),
        "start": start,
        "paved": paved,
        "motors": motors,
        "survey": 2015,
        "styles": asset_keys(palette, entries),
        "plots": rows,
        "streets": streets,
        "trees": trees,
    }
    part = {
        "use": "district/1",
        "key": "centre",
        "evidence": {
            "buildings": "worked out",
            "streets": "worked out",
            "model": "example",
        },
        "data": data,
    }
    module = {
        "module": "chicago-" + key,
        "version": 1,
        "of": "block:cosmos/earth",
        "sources": sources,
        "parts": [part],
    }
    if palette is WICKER:
        data["lawns"] = lawns_in(circle, ways)
    path = output / f"chicago-{key}.module.json"
    path.write_text(json.dumps(module, separators=(",", ":")) + "\n")
    print(
        path,
        len(rows),
        "footprints,",
        sum(row[2] is not None for row in rows),
        "with years,",
        sum(row[1] is not None for row in rows),
        "with storeys,",
        len(streets),
        "streets,",
        len(trees) // 2,
        "trees",
    )


def main(folder, output):
    output.mkdir(parents=True, exist_ok=True)
    folder.mkdir(parents=True, exist_ok=True)
    blocks = take(
        folder,
        BUILDINGS,
        "data/Buildings.zip",
        "5a2af60531cf6fbf814ce58c92bf1770a09f282b7c53acbcc0adb4715e138e1c",
    )
    roads = take(
        folder,
        STREETS,
        "data/Transportation.geojson",
        "212bfb7e1adc160c66b80d791a2f5f4387dc2fbf1a934ed76b5db8f4f88a2904",
    )
    licence = take(
        folder,
        BUILDINGS,
        "LICENSE.txt",
        "66b21886099fb494ffdd84e4f1e738b83f3c3e3097c8d405deb4f1c43260373f",
    )
    with ZipFile(blocks) as archive:
        for suffix in ("shp", "shx", "dbf"):
            archive.extract("buildings." + suffix, folder)
    entries = {}
    with shapefile.Reader(
        str(folder / "buildings.shp"), encoding="latin1"
    ) as buildings:
        for sample in SAMPLES:
            district(
                buildings,
                roads,
                " ".join(licence.read_text().split()),
                sample,
                entries,
                output,
            )
    assets = {"assets": "chicago", "version": 1, "entries": entries}
    (output / "chicago.assets.json").write_text(json.dumps(assets, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Write two Chicago districts and their shared style library."
    )
    parser.add_argument(
        "cache", type=Path, help="Working folder for the archived source files"
    )
    parser.add_argument(
        "output",
        type=Path,
        help="Destination folder for the three generated JSON files",
    )
    args = parser.parse_args()
    main(args.cache, args.output)
