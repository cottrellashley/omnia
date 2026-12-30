"""Prepare London building tiles from the corrected EPFL survey, version 1.1.2.

Download london_buildings_1891-96_corr_v1.gpkg from https://doi.org/10.5281/zenodo.25199855
and run this script with the file and a new output directory. The import runs offline.
The companion encoder requires a C++17 compiler, SQLite 3 and zlib. Python needs
numpy, mapbox-vector-tile and opencv-python-headless. See the metro data handoff.
"""

import argparse
import gzip
import hashlib
import json
import os
import shlex
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import cv2
import numpy as np
from mapbox_vector_tile.Mapbox import vector_tile_pb2

# The native scanline mask starts at this XYZ tile corner, with 2048 cells
# per z12 tile. These bounds cover this edition's full projected extent.
WEST, NORTH = 2043, 1360
COLUMNS, ROWS = 7, 5
CELLS = 2048
SOURCE = {
    "title": "A Layer of Late Victorian London: The Building Footprints from the 1:1,056 Ordnance Survey Map (1891–1896)",
    "by": "Rémi Petitpierre, Isabella di Lenardo, Polly Hudson, Hendrik Herold, Katherine McDonough, Robert Hecht, Beatrice Vaienti and Christopher Fleet",
    "publisher": "EPFL, 2026",
    "version": "1.1.2",
    "link": "https://doi.org/10.5281/zenodo.25199855",
    "licence": "https://creativecommons.org/licenses/by/4.0/",
    "file": "london_buildings_1891-96_corr_v1.gpkg",
    "sha256": "e6a513c24b891f6bbc7730c157c431245f87b90bc09625cc1fd27a6c876c54f7",
    "rows": 1299040,
    "note": "Automatic extraction with corrections from the 1891–95 survey. Quantised and simplified outlines at z13–14. Adjacent plots grouped at z11–12. No building dates or heights are recorded. Missing map sheets and extraction errors can leave gaps.",
}


def encode(rings):
    """Emit vector-tile MoveTo, LineTo and ClosePath commands with signed deltas."""
    cursor = (0, 0)
    for ring in rings:
        yield 9
        for i, (x, y) in enumerate(ring):
            if i == 1:
                yield 2 + 8 * (len(ring) - 1)
            for d in (x - cursor[0], y - cursor[1]):
                yield (d << 1) ^ (d >> 31)
            cursor = x, y
        yield 15


def outline(path, hole, left, top, size, tolerance):
    line = cv2.approxPolyDP(path, tolerance, True)
    area = cv2.contourArea(line, oriented=True)
    if abs(area) < (4 if hole else 2):
        return []
    if (area > 0) == hole:
        line = line[::-1]
    # Each square touches the adjacent strip exactly. This avoids a hairline gap
    # where a continuous terrace crosses a cut in the mask.
    stretch = 256 / 255
    scale = 4096 / size
    return [
        (round((left + x * stretch) * scale), round((top + y * stretch) * scale))
        for x, y in line[:, 0, :].tolist()
    ]


def owned(rings):
    # Reject tiny slivers whose area or centroid no longer belongs in this
    # square after rounding. Use the same centre of mass as the tile renderer.
    area = east = south = 0
    for index, ring in enumerate(rings):
        signed = 0
        u, v = ring[-1]
        for x, y in ring:
            weight = u * y - x * v
            signed += weight
            east += (u + x) * weight
            south += (v + y) * weight
            u, v = x, y
        if signed == 0 or (signed < 0) != (index > 0):
            return False
        area += signed
    return area > 0 and 0 <= east < 4096 * 3 * area and 0 <= south < 4096 * 3 * area


def contours(layer, field, left, top, tolerance):
    # Split large clusters before triangulation to bound the cost of a block
    # with hundreds of courtyards. All such tiles are viewed from above.
    patch = field[top : top + 256, left : left + 256]
    paths, tree = cv2.findContours(patch, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if tree is None:
        return
    for path, row in zip(paths, tree[0], strict=True):
        if row[3] != -1:
            continue
        outer = outline(path, False, left, top, len(field), tolerance)
        if not outer:
            continue
        rings = [outer]
        child = row[2]
        while child != -1:
            hole = outline(paths[child], True, left, top, len(field), tolerance)
            if hole:
                rings.append(hole)
            child = tree[0][child][0]
        if owned(rings):
            layer.features.add(type=3).geometry.extend(encode(rings))


def draw(mask, folder, z, x, y, size, tolerance, threshold):
    width = CELLS * 2 ** (12 - z)
    x0 = x * width - WEST * CELLS
    y0 = y * width - NORTH * CELLS
    i = max(x0, 0)
    j = max(y0, 0)
    source = mask[j : y0 + width, i : x0 + width]
    if not source.any():
        return None
    image = np.zeros((width, width), dtype="uint8")
    h, w = source.shape
    image[j - y0 : j - y0 + h, i - x0 : i - x0 + w] = source
    small = cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA)
    binary = (small >= threshold).astype("uint8")
    built = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, np.ones((3, 3), dtype="uint8"))
    tile = vector_tile_pb2.tile()
    layer = tile.layers.add(name="building", version=2, extent=4096)
    for top in range(0, size, 256):
        for left in range(0, size, 256):
            contours(layer, built, left, top, tolerance)
    if not layer.features:
        return None
    packed = gzip.compress(
        tile.SerializeToString(deterministic=True), compresslevel=6, mtime=0
    )
    dest = folder / "buildings" / str(z) / str(x) / f"{y}.mvt"
    dest.parent.mkdir(exist_ok=True, parents=True)
    dest.write_bytes(packed)
    return x, y, len(layer.features), len(packed)


def aerial(mask, folder, z, size, tolerance, threshold):
    index = []
    step = 2 ** (12 - z)
    for x in range(WEST // step, (WEST + COLUMNS - 1) // step + 1):
        for y in range(NORTH // step, (NORTH + ROWS - 1) // step + 1):
            stat = draw(mask, folder, z, x, y, size, tolerance, threshold)
            if stat:
                index.append(stat)
    (folder / f"tiles-{z}.tsv").write_text(
        "".join("\t".join(map(str, row)) + "\n" for row in index), encoding="utf8"
    )


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("survey", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with args.survey.open("rb") as data:
        if hashlib.file_digest(data, "sha256").hexdigest() != SOURCE["sha256"]:
            parser.error(
                "Use the corrected 1891–95 GeoPackage from the linked edition."
            )
    args.output.mkdir(parents=True, exist_ok=True)
    if any(args.output.iterdir()):
        parser.error("Use an empty output folder.")
    cv2.setNumThreads(1)
    with TemporaryDirectory() as scratch:
        binary = Path(scratch) / "metro_history"
        path = Path(scratch) / "mask.bin"
        cpp = Path(__file__).with_name("metro_history_encode.cpp")
        command = shlex.split(os.environ.get("CXX", "c++"))
        subprocess.run(
            [*command, "-O2", "-std=c++17", cpp, "-lsqlite3", "-lz", "-o", binary],
            check=True,
        )
        subprocess.run([binary, args.survey, args.output, path], check=True)
        mask = np.memmap(
            path, dtype="uint8", mode="r", shape=(CELLS * ROWS, CELLS * COLUMNS)
        )
        aerial(mask, args.output, 12, 1536, 1.08, 99)
        # Closing terrace gaps enlarges coverage most at the coarsest level.
        # Raise that threshold so the total footprint area stays near z14.
        aerial(mask, args.output, 11, 1280, 1.25, 160)
        del mask
    levels = {}
    for z in range(11, 15):
        rows = [
            list(map(int, r.split()))
            for r in (args.output / f"tiles-{z}.tsv").read_text().splitlines()
        ]
        levels[z] = {
            "tiles": len(rows),
            "shapes": sum(r[2] for r in rows),
            "bytes": sum(r[3] for r in rows),
        }
    manifest = {"source": SOURCE, "levels": levels}
    (args.output / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
    )
    print(json.dumps(levels))


if __name__ == "__main__":
    main()
