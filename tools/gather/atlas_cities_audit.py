"""Check the released compact rows without fetching or decoding a source archive."""

import argparse
import gzip
import json
from pathlib import Path

from shapely import STRtree, union_all
from shapely.geometry import LineString, Point, Polygon


def pairs(flat):
    return list(zip(flat[::2], flat[1::2], strict=True))


def verify(file):
    data = json.loads(file.read_text())["parts"][0]["data"]
    shapes = [
        Polygon(pairs(row[3]), [pairs(yard) for yard in row[4:]])
        for row in data["plots"]
    ]
    index = STRtree(shapes)
    problems = []
    for i, shape in enumerate(shapes):
        if not shape.is_valid:
            problems.append(f"invalid plot {i}")
            continue
        for j in index.query(shape, predicate="intersects"):
            if j >= i:
                continue
            other = shapes[j]
            overlap = shape.intersection(other).area
            # Areas are square decimetres. The two independent criteria also
            # catch thin towers embedded in the corner of a much larger building.
            if overlap > 5000 or overlap > min(shape.area, other.area) / 5:
                problems.append(f"overlapping plots {i}, {j}")
    wet = union_all([Polygon(pairs(r)) for r in data["water"]])
    for i, (_, _, path) in enumerate(data["streets"]):
        if wet.intersection(LineString(pairs(path))).length:
            problems.append(f"street {i} enters water")
    trees = pairs(data["trees"])
    for i, tree in enumerate(trees):
        if wet.contains(Point(tree)):
            problems.append(f"tree {i} in water")
    if data.get("land"):
        ground = union_all([Polygon(pairs(r)) for r in data["land"]])
        # Rounded ring edges can differ by a grid unit. Buildings partly over
        # the sea must still have a representative point on mapped ground.
        buffered = ground.buffer(2)
        if any(not buffered.covers(shape.representative_point()) for shape in shapes):
            problems.append("building off mapped ground")
        if any(
            not buffered.covers(LineString(pairs(p))) for _, _, p in data["streets"]
        ):
            problems.append("road off mapped ground")
        if any(not buffered.covers(Point(point)) for point in trees):
            problems.append("tree off mapped ground")
        if ground.intersection(wet).area > 100:
            problems.append("ambiguous coast over one square metre")
    if problems:
        raise ValueError(f"{file}: {', '.join(problems)}")
    return {
        "plots": len(shapes),
        "withStoreys": sum(row[1] is not None for row in data["plots"]),
        "streetSegments": len(data["streets"]),
        "greenPatches": len(data["lawns"]),
        "waterPatches": len(data["water"]),
        "landPatches": len(data.get("land", [])),
        "trees": len(trees),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    files = sorted(args.folder.glob("*/centre.module.json"))
    if not files:
        parser.error("Expected at least one district.")
    reports = [verify(f) for f in files]
    summary = {key: sum(row[key] for row in reports) for key in reports[0]}
    stored = [f.read_bytes() for f in [*files, *args.folder.glob("*.assets.json")]]
    summary.update(
        districts=len(files),
        sourceBytes=sum(len(blob) for blob in stored),
        gzipBytes=sum(
            len(gzip.compress(blob, compresslevel=9, mtime=0)) for blob in stored
        ),
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
