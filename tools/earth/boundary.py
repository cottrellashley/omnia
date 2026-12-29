"""Write the first state boundary with Python 3, from the Census Bureau's two yearly files.

Run python3 tools/earth/boundary.py /path/to/downloads at the root. Put tl_2025_us_state.zip
and tl_2026_us_state.zip there first. Each comes from
https://www2.census.gov/geo/tiger/TIGER<year>/STATE/tl_<year>_us_state.zip .
"""
import json
import sys
from pathlib import Path
from struct import unpack_from
from zipfile import ZipFile


def state(folder, year, code):
    stem = f"tl_{year}_us_state"
    with ZipFile(folder / (stem + ".zip")) as files:
        table = files.read(stem + ".dbf")
        index = files.read(stem + ".shx")
        shapes = files.read(stem + ".shp")
    rows, first, step = unpack_from("<IHH", table, 4)
    offset = 1  # The flag for a deleted record.
    for pos in range(32, first - 1, 32):
        if table[pos:pos+11].rstrip(b"\0") == b"STATEFP":
            break
        offset += table[pos + 16]
    else:
        raise ValueError("No STATEFP column")
    starts = [first + offset + row * step for row in range(rows)]
    [row] = [i for i, at in enumerate(starts) if table[at:at+2] == code]
    # The index counts 16-bit words, from the start of the file to the record header.
    start = 2 * unpack_from(">i", index, 100 + row * 8)[0] + 8
    if unpack_from("<i", shapes, start)[0] != 5:
        raise ValueError("Expected polygons")
    count, total = unpack_from("<ii", shapes, start + 36)
    parts = (*unpack_from(f"<{count}i", shapes, start + 44), total)
    points = [unpack_from("<dd", shapes, start + 44 + count * 4 + i * 16) for i in range(total)]
    return [points[a:b] for a, b in zip(parts, parts[1:])]


def edges(rings):
    return {tuple(sorted(pair)) for ring in rings for pair in zip(ring, ring[1:])}


def simplify(line, tolerance):
    # Local metres per degree near 40 degrees north. The map itself is drawn on the globe.
    a, b = line[0]
    dx, dy = (line[-1][0] - a) * 85500, (line[-1][1] - b) * 111200
    def distance(point):
        x, y = (point[0] - a) * 85500, (point[1] - b) * 111200
        along = max(0, min(1, (x * dx + y * dy) / (dx * dx + dy * dy or 1)))
        return (x - along * dx) ** 2 + (y - along * dy) ** 2
    far, cut = max((distance(p), i) for i, p in enumerate(line))
    if far <= tolerance ** 2:
        return [line[0], line[-1]]
    return simplify(line[:cut+1], tolerance)[:-1] + simplify(line[cut:], tolerance)


def recipe(folder):
    rings = state(folder, 2025, b"34")
    if edges(rings) != edges(state(folder, 2026, b"34")):
        raise ValueError("The outlines differ. Give each year a key.")
    # The two small outlines in the harbour matter up close. Preserve their own edges.
    shapes = [{"plate": "none", "outline": (simplify(ring, 45) if len(ring) > 500 else ring)[:-1]} for ring in rings]
    sources = [{
        "source": f"block:cosmos/us-states-{year}",
        "title": f"TIGER/Line Shapefiles, States and Equivalent Entities, 1 January {year}",
        "by": "U.S. Census Bureau",
        "link": f"https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.{year}.html",
        "licence": "In the public domain",
        "credit": f"New Jersey boundary simplified from U.S. Census Bureau TIGER/Line {year}",
    } for year in (2025, 2026)]
    globe = {
        "part": "map on a globe", "of": "block:cosmos/earth", "name": "state boundaries",
        "life": {"start": "2025-01-01 00:00", "end": "2027-01-01 00:00"}, "detail": 160,
        "layers": [{"name": "New Jersey state boundary", "look": "boundary", "shown": "when asked",
                    "change": "jumps", "keys": [{"shapes": shapes}]}],
        "evidence": [{"source": s["source"], "sure": "worked out"} for s in sources],
    }
    return [*sources, globe]


if __name__ == "__main__":
    records = recipe(Path(sys.argv[1]))
    rows = [json.dumps(record, separators=(",", ":")) for record in records]
    Path("content/cosmos/state-boundaries.json").write_text("[\n" + ",\n".join(rows) + "\n]\n")
