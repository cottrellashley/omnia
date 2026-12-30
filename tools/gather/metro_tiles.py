"""Prepare same-origin vector tiles for the city viewer.

Install pmtiles==3.4.1 mapbox-vector-tile==2.2.0 requests==2.32.5.
Use --archives DIR with self-built, Overture-schema building, street and base
PMTiles for production. Keep attribution and the derivative database available.
For local inspection only, --cache DIR reads pinned preview ranges instead.
Both modes are offline unless an inspection run explicitly requests --fetch.

Example (run from the repository root)
python3 tools/gather/metro_tiles.py film/metro-packed --cache film/metro-source \
    --centre -0.1276 51.5074 --span 12 13 --span 13 5 --span 14 5 --fetch

Each --span specifies zoom and square width in kilometres. Tile edges round
outwards. Serve <root>/<theme>/<z>/<x>/<y>.mvt with Content-Encoding gzip
and application/vnd.mapbox-vector-tile. Set VITE_OMNIA_METRO_URL to that root.
"""

import argparse
import gzip
import json
import math
from collections import Counter
from contextlib import ExitStack
from pathlib import Path

from atlas_cities_tiles import RELEASE, Archive, grid
from mapbox_vector_tile.Mapbox import vector_tile_pb2
from pmtiles.reader import MmapSource, Reader
from pmtiles.tile import Compression

THEMES = {
    "base": ("land", "land_use", "water"),
    "transportation": ("segment",),
    "buildings": ("building",),
}
KEEP = {
    "id",
    "class",
    "subtype",
    "subclass",
    "road_flags",
    "height",
    "num_floors",
    "is_underground",
    "roof_shape",
    "facade_material",
}


def compact(data, theme):
    """Keep original coordinates, ring grouping, source identity and visual attributes."""
    tile = vector_tile_pb2.tile.FromString(data)
    output = vector_tile_pb2.tile()
    count = 0
    for layer in tile.layers:
        if layer.name not in THEMES[theme]:
            continue
        result = output.layers.add(
            name=layer.name, version=layer.version, extent=layer.extent
        )
        keys, values = {}, {}
        for feature in layer.features:
            if feature.type != (2 if layer.name == "segment" else 3):
                continue
            record = result.features.add(type=feature.type)
            count += 1
            record.geometry.extend(feature.geometry)
            if feature.HasField("id"):
                record.id = feature.id
            for k, v in zip(feature.tags[::2], feature.tags[1::2], strict=True):
                name = layer.keys[k]
                if name not in KEEP:
                    continue
                if k not in keys:
                    keys[k] = len(result.keys)
                    result.keys.append(name)
                if v not in values:
                    values[v] = len(result.values)
                    result.values.add().CopyFrom(layer.values[v])
                record.tags.extend((keys[k], values[v]))
    return output.SerializeToString(deterministic=True), count


def tile_box(centre, zoom, width):
    lon, lat = centre
    if not -180 <= lon <= 180 or not -85 <= lat <= 85:
        raise ValueError("Give a longitude and a Web Mercator latitude.")
    if not (math.isfinite(width) and width > 0 and 0 <= zoom <= 14):
        raise ValueError("Give a zoom from 0 to 14 and a positive span in km.")
    north = width * 500 / 111195
    east = north / math.cos(math.radians(lat))
    if abs(lat) + north > 85.05112 or abs(lon) + east > 180:
        raise ValueError("Split this window at the Mercator boundary.")
    left, top = grid(lon - east, lat + north, zoom)
    right, bottom = grid(lon + east, lat - north, zoom)
    return range(int(left), math.ceil(right)), range(int(top), math.ceil(bottom))


def selected(centre, spans, highest, limit):
    seen = set()
    for level, width in spans:
        z = int(level)
        if z > highest:
            continue
        xs, ys = tile_box(centre, z, float(width))
        if len(xs) * len(ys) > limit:
            raise ValueError(
                f"Too many tiles in one span. Review --max-tiles ({limit})."
            )
        for x in xs:
            for y in ys:
                seen.add((z, x, y))
    return sorted(seen)


def source(args, theme, stack):
    if args.cache:
        return Archive(args.cache, theme, not args.fetch).reader
    stream = stack.enter_context((args.archives / f"{theme}.pmtiles").open("rb"))
    return Reader(MmapSource(stream))


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("output", type=Path)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument(
        "--cache", type=Path, help="Pinned inspection ranges for local testing"
    )
    inputs.add_argument(
        "--archives",
        type=Path,
        help="Directory of self-hosted <theme>.pmtiles archives",
    )
    parser.add_argument(
        "--fetch", action="store_true", help="Retrieve missing inspection ranges"
    )
    parser.add_argument(
        "--centre", nargs=2, type=float, metavar=("LON", "LAT"), required=True
    )
    parser.add_argument(
        "--span", nargs=2, action="append", metavar=("ZOOM", "KM"), required=True
    )
    parser.add_argument(
        "--max-tiles",
        type=int,
        default=200,
        help="Maximum files across all themes, default 200",
    )
    args = parser.parse_args()
    if args.fetch and not args.cache:
        parser.error("Only inspection runs with --cache can use --fetch.")
    args.output.mkdir(parents=True, exist_ok=True)
    if any(args.output.iterdir()):
        parser.error("Use an empty destination to keep releases separate.")
    totals = Counter()
    manifest = {
        "release": RELEASE if args.cache else "local archives",
        "inspection": bool(args.cache),
        "source": "https://docs.overturemaps.org/attribution/",
        "licence": "https://opendatacommons.org/licenses/odbl/1-0/",
        "credit": "© OpenStreetMap contributors, Overture Maps Foundation",
        "centre": args.centre,
        "spans": args.span,
        "tiles": [],
    }
    with ExitStack() as stack:
        readers = {theme: source(args, theme, stack) for theme in THEMES}
        tasks = []
        for theme, reader in readers.items():
            header = reader.header()
            for z, x, y in selected(
                args.centre, args.span, header["max_zoom"], args.max_tiles
            ):
                if z >= header["min_zoom"]:
                    tasks.append((theme, z, x, y))
        if not tasks or len(tasks) > args.max_tiles:
            parser.error(f"Selected {len(tasks)} tiles. Review --span and --max-tiles.")
        for theme, z, x, y in tasks:
            reader = readers[theme]
            raw = reader.get(z, x, y)
            count = 0
            tile = b""
            if raw:
                compression = reader.header()["tile_compression"]
                if compression == Compression.GZIP:
                    source_bytes = gzip.decompress(raw)
                elif compression == Compression.NONE:
                    source_bytes = raw
                else:
                    raise ValueError("Use a gzip or uncompressed vector archive.")
                tile, count = compact(source_bytes, theme)
            packed = gzip.compress(tile, compresslevel=6, mtime=0)
            name = f"{theme}/{z}/{x}/{y}.mvt"
            dest = args.output / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(packed)
            totals.update(
                files=1,
                features=count,
                sourceBytes=len(raw or b""),
                outputBytes=len(packed),
            )
            manifest["tiles"].append([name, count, len(packed)])
    manifest["totals"] = totals
    (args.output / "tiles.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf8"
    )
    print(json.dumps(totals))


if __name__ == "__main__":
    main()
