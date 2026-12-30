"""Build a bounded, resumable set of vector tiles across metropolitan areas.

An immutable release has its own output and shared range cache. This program
does not publish tiles or send place names. One sequential reader per theme
fetches adjacent ranges together, reusing the archive ETag and retry checks.
"""

import argparse
import gzip
import hashlib
import json
import os
import tarfile
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

from atlas_cities_tiles import RELEASE, TAGS, Archive
from metro_tiles import THEMES, compact, selected
from pmtiles.reader import Reader
from pmtiles.tile import Compression, deserialize_directory, find_tile, zxy_to_tileid


@lru_cache(maxsize=32)
def directory(archive, offset, size):
    return deserialize_directory(archive.reader.get_bytes(offset, size))


def byte_range(archive, tile):
    """Resolve the immutable PMTiles index, stopping at a missing tile."""
    key = zxy_to_tileid(*tile)
    h = archive.reader.header()
    offset, size = h["root_offset"], h["root_length"]
    for _ in range(4):
        entry = find_tile(directory(archive, offset, size), key)
        if not entry:
            return None
        if entry.run_length:
            return h["tile_data_offset"] + entry.offset, entry.length
        offset, size = h["leaf_directory_offset"] + entry.offset, entry.length
    raise ValueError(f"Invalid PMTiles index for {tile}")


def write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + f".{os.getpid()}.part")
    temporary.write_bytes(content)
    temporary.replace(path)


def batches(archive, spans):
    """Cap each coalesced range at 8 MiB. Never include unrelated tiles."""
    groups = []
    for offset, size in sorted(spans):
        path = archive.cache / f"{offset}.{size}"
        if path.exists() and path.stat().st_size == size:
            continue
        if (
            not groups
            or offset != sum(groups[-1][-1])
            or offset + size - groups[-1][0][0] > 8 * 1024 * 1024
        ):
            groups.append([])
        groups[-1].append((offset, size))
    for group in groups:
        start = group[0][0]
        size = sum(pair[1] for pair in group)
        chunk = archive._read(start, size)
        if len(group) > 1:
            for pos, n in group:
                write(
                    archive.cache / f"{pos}.{n}", chunk[pos - start : pos - start + n]
                )
            (archive.cache / f"{start}.{size}").unlink()
        yield size


class LocalArchive:
    """Read a self-hosted release with the same layers from a local PMTiles file."""

    def __init__(self, path):
        self.path = path
        self.reader = Reader(self.read)

    def read(self, offset, size):
        with self.path.open("rb") as file:
            file.seek(offset)
            data = file.read(size)
        if len(data) != size:
            raise ValueError(f"Short read from {self.path}")
        return data


def collect(args, theme, plan):
    archive = (
        LocalArchive(args.cache / f"{theme}.pmtiles")
        if args.release
        else Archive(args.cache, theme, not args.fetch)
    )
    header = archive.reader.header()
    compression = header["tile_compression"]
    if compression not in (Compression.GZIP, Compression.NONE):
        raise ValueError("Use a gzip or uncompressed PMTiles vector archive.")
    started = time.monotonic()
    files = 0
    total = 0
    downloaded = 0
    failures = {}
    for i, (city, tiles) in enumerate(plan.items(), start=1):
        try:
            missing = {}
            for tile in tiles:
                z, x, y = tile
                if not header["min_zoom"] <= z <= header["max_zoom"]:
                    raise ValueError(f"Zoom {z} is missing from {theme}.")
                dest = args.output / theme / str(z) / str(x) / f"{y}.mvt"
                if dest.is_file() and dest.stat().st_size >= 20:
                    files += 1
                    total += dest.stat().st_size
                    continue
                missing[dest] = byte_range(archive, tile)
            if not args.release:
                for n in batches(archive, set(missing.values()) - {None}):
                    downloaded += n
            for dest, key in missing.items():
                if key:
                    data = archive.reader.get_bytes(*key)
                    tile, _ = compact(
                        gzip.decompress(data)
                        if compression == Compression.GZIP
                        else data,
                        theme,
                    )
                else:
                    tile = b""
                body = gzip.compress(tile, compresslevel=6, mtime=0)
                write(dest, body)
                files += 1
                total += len(body)
            print(
                theme,
                i,
                city,
                files,
                total,
                downloaded,
                round(time.monotonic() - started, 1),
                flush=True,
            )
        except (OSError, ValueError) as err:
            failures[city] = str(err)
            print("failed", theme, city, str(err), flush=True)
            if len(failures) >= 4:
                break
    return theme, files, total, failures


def view_requests(path, regions):
    """Validate the output of the viewer's planner before reading any tile data."""
    if path is None:
        return {}
    visits = json.loads(path.read_text(encoding="utf8"))["regions"]
    if visits.keys() != regions.keys():
        raise ValueError("Refresh the visit plan. The list of regions changed.")
    for name, row in visits.items():
        if row["region"] != regions[name]["ground"]:
            raise ValueError(f"Refresh the visit plan. The centre of {name} changed.")
        extras = {theme: set() for theme in THEMES}
        for value in row["tiles"]:
            theme, level, east, south = value.split("/")
            z, x, y = int(level), int(east), int(south)
            top = 13 if theme == "base" else 14
            if (
                theme not in THEMES
                or not 0 <= z <= top
                or not (0 <= x < 2**z and 0 <= y < 2**z)
            ):
                raise ValueError(f"Invalid request for {name} at {value}.")
            extras[theme].add((z, x, y))
        row["tiles"] = extras
    return visits


def requests(args, city, centre, theme):
    """Union the centred square with the exact edge tiles used by the app."""
    tiles = set(
        selected(centre, args.span, 13 if theme == "base" else 14, args.max_tiles)
    )
    for point in args.coverage.get(city, []):
        tiles.update(
            selected(point, args.span, 13 if theme == "base" else 14, args.max_tiles)
        )
    if args.plan:
        tiles.update(args.plan[city]["tiles"][theme])
    return sorted(tiles)


def manifest(args, identity, report):
    """Check every gzip stream and bind the coverage and checksums to this release."""
    regions = {}
    checked = {}
    for name, centre in identity["centres"].items():
        levels = {}
        for theme in THEMES:
            for z, x, y in requests(args, name, centre, theme):
                info = levels.setdefault(
                    z, {"bounds": [x, y, x, y], "tiles": 0, "bytes": 0, "columns": {}}
                )
                box = info["bounds"]
                info["bounds"] = [
                    min(box[0], x),
                    min(box[1], y),
                    max(box[2], x),
                    max(box[3], y),
                ]
                columns = info["columns"].setdefault(theme, [])
                if columns and columns[-1][0] == x and columns[-1][2] + 1 == y:
                    columns[-1][2] = y
                else:
                    columns.append([x, y, y])
                key = f"{theme}/{z}/{x}/{y}.mvt"
                if key not in checked:
                    data = (args.output / key).read_bytes()
                    try:
                        gzip.decompress(data)
                    except (ValueError, OSError, EOFError) as err:
                        raise ValueError(
                            f"Remove the damaged {key} and resume this release."
                        ) from err
                    checked[key] = (len(data), hashlib.sha256(data).hexdigest())
                info["tiles"] += 1
                info["bytes"] += checked[key][0]
        regions[name] = {"ground": centre, "levels": levels}
        if args.plan:
            regions[name]["atlas"] = args.plan[name]["centre"]
            regions[name]["distance"] = args.plan[name]["distance"]
    checks = "".join(f"{checked[key][1]}  {key}\n" for key in sorted(checked)).encode()
    write(args.output / "SHA256SUMS", checks)
    if args.views:
        write(args.output / "views.json", args.views.read_bytes())
    data = {
        "release": identity["release"],
        "inspection": identity["inspection"],
        "scheme": "XYZ, north-west origin, inclusive bounds [minX,minY,maxX,maxY]",
        "source": "sources.json",
        "credit": identity["credit"],
        "licence": identity["licence"],
        "attribution": identity["source"],
        "description": "Selected and re-encoded vector geometries. Source attributes reduced to those used for drawing. The public inspection archives can expire. Keep an independent self-built source edition for production.",
        "columns": "Exact coverage per layer [x, firstY, lastY] inclusive. Bounds alone can include gaps.",
        "checksums": "SHA256SUMS",
        "layers": report,
        "tiles": len(checked),
        "bytes": sum(r[0] for r in checked.values()),
        "regions": regions,
    }
    write(
        args.output / "manifest.json",
        json.dumps(data, ensure_ascii=False, indent=2).encode(),
    )


def archive_pack(output, path):
    """Pack only declared tiles and handoff files, with no machine-specific metadata."""
    if path.exists():
        raise ValueError(f"Choose a fresh archive name. {path} already exists.")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(f".{os.getpid()}.part")
    entries = ["sources.json", "totals.json", "manifest.json", "SHA256SUMS"]
    if (output / "views.json").exists():
        entries.append("views.json")
    for line in (output / "SHA256SUMS").read_text().splitlines():
        entries.append(line.split("  ", 1)[1])
    with tarfile.open(temporary, "w", format=tarfile.USTAR_FORMAT) as bundle:
        for filename in entries:
            source = output / filename
            info = tarfile.TarInfo("modern/" + filename)
            info.size = source.stat().st_size
            with source.open("rb") as stream:
                bundle.addfile(info, stream)
    temporary.replace(path)
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    write(
        path.with_suffix(path.suffix + ".sha256"), f"{digest}  {path.name}\n".encode()
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("regions", type=Path)
    parser.add_argument(
        "cache",
        type=Path,
        help="Directory of self-built PMTiles archives or local review range cache",
    )
    parser.add_argument("output", type=Path)
    parser.add_argument(
        "--span", action="append", nargs=2, metavar=("ZOOM", "KM"), required=True
    )
    parser.add_argument(
        "--views",
        type=Path,
        help="Include a JSON request list from the metro coverage probe.",
    )
    parser.add_argument(
        "--archive",
        type=Path,
        help="Write a local uncompressed tar and a SHA-256 sidecar.",
    )
    parser.add_argument("--first", nargs="*", default=[])
    parser.add_argument("--workers", type=int, choices=(1, 2, 3), default=3)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--release",
        help="Immutable name of self-built local archives. Never contacts the network.",
    )
    mode.add_argument(
        "--fetch",
        action="store_true",
        help="Download missing Overture ranges for local inspection.",
    )
    parser.add_argument(
        "--extend",
        action="store_true",
        help="Allow expanded coverage that retains every previously prepared tile.",
    )
    parser.add_argument("--max-tiles", type=int, required=True)
    args = parser.parse_args()
    regions = json.loads(args.regions.read_text(encoding="utf8"))
    args.plan = view_requests(args.views, regions)
    args.coverage = {k: r["coverage"] for k, r in regions.items() if r.get("coverage")}
    cities = list(dict.fromkeys([*args.first, *regions]))
    if not set(cities) <= set(regions):
        parser.error("Missing city in the regions file.")
    plans = {}
    count = 0
    for theme in THEMES:
        plan = {}
        seen = set()
        for city in cities:
            tiles = requests(args, city, regions[city]["ground"], theme)
            plan[city] = [t for t in tiles if t not in seen]
            seen.update(tiles)
        plans[theme] = plan
        count += len(seen)
        print(theme, "planned", len(seen), flush=True)
    if count > args.max_tiles:
        parser.error(f"Selected {count} tiles. Review the spans and --max-tiles.")
    identity = {
        "release": args.release or RELEASE,
        "tags": {
            theme: (args.cache / f"{theme}.pmtiles").stat().st_size for theme in THEMES
        }
        if args.release
        else TAGS,
        "format": 1,
        "inspection": not bool(args.release),
        "source": "https://docs.overturemaps.org/attribution/",
        "licence": "https://opendatacommons.org/licenses/odbl/1-0/",
        "credit": "© OpenStreetMap contributors, Overture Maps Foundation",
        "spans": args.span,
        "centres": {city: regions[city]["ground"] for city in cities},
    }
    if args.coverage:
        identity["coverage"] = args.coverage
    if args.views:
        identity["views"] = hashlib.sha256(args.views.read_bytes()).hexdigest()
    target = args.output / "sources.json"
    if target.exists():
        existing = json.loads(target.read_text(encoding="utf8"))
        if args.extend:
            # A changed centre may retain the previous point as extra coverage.
            # Require the same edition and every existing tile in the new plan.
            expected = {
                f"{theme}/{z}/{x}/{y}.mvt"
                for theme, plan in plans.items()
                for group in plan.values()
                for z, x, y in group
            }
            for file in args.output.glob("*/*/*/*.mvt"):
                if file.relative_to(args.output).as_posix() not in expected:
                    parser.error(f"Existing tile outside extended coverage at {file}.")
            for key in ("spans", "centres", "coverage", "views"):
                if key in identity:
                    existing[key] = identity[key]
                else:
                    existing.pop(key, None)
        if existing != identity:
            parser.error(
                "Use an empty destination for a new selection or source edition."
            )
    elif args.output.exists() and any(args.output.iterdir()):
        parser.error("Use an empty destination.")
    write(target, json.dumps(identity, ensure_ascii=False, indent=2).encode())
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        jobs = [
            pool.submit(collect, args, theme, plan) for theme, plan in plans.items()
        ]
        results = [job.result() for job in jobs]
    if (
        any(errors for _, _, _, errors in results)
        or sum(size for _, size, _, _ in results) != count
    ):
        raise SystemExit(
            "Incomplete pack. Review failed ranges and rerun the same command to resume."
        )
    report = {theme: {"files": n, "bytes": size} for theme, n, size, _ in results}
    write(args.output / "totals.json", json.dumps(report, indent=2).encode())
    manifest(args, identity, report)
    if args.archive:
        archive_pack(args.output, args.archive)
    print(json.dumps(report), flush=True)


if __name__ == "__main__":
    main()
