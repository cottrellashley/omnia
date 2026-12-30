"""Extract north-up 100 m fractions from ESA WorldCover 2021 COGs, no application imports.

Run from repository root. Requires numpy, Pillow, rasterio and its GDAL HTTP driver.
"""

import argparse
import hashlib
import json
import math
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.windows import Window

GDAL = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
    "GDAL_HTTP_MULTIRANGE": "YES",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_HTTP_MAX_RETRY": "3",
    "GDAL_HTTP_RETRY_DELAY": "1",
    "GDAL_CACHEMAX": 196 * 1024**2,
    "VSI_CACHE": "FALSE",
}

SOURCE = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
RADIUS = 6371000
SIZE = 800
METRES = 100
DEFAULT = "film/metro-extents/bounded"


def url_for(lon, lat):
    x = "W" if lon < 0 else "E"
    y = "S" if lat < 0 else "N"
    tile = f"{y}{abs(lat):02d}{x}{abs(lon):03d}"
    return f"{SOURCE}ESA_WorldCover_10m_2021_v200_{tile}_Map.tif"


def directory():
    for source in sorted(
        Path("content/cosmos/places/cities").glob("*/centre.module.json")
    ):
        data = json.loads(source.read_text())
        for part in data["parts"]:
            if part["use"] == "district/3":
                yield source.parent.name, part["data"]["centre"]


def coverage(lon, lat):
    """Bin the centres of all native samples in a common local grid."""
    dphi = math.degrees(METRES / RADIUS)
    dlng = dphi / math.cos(math.radians(lat))
    west, north = lon - SIZE / 2 * dlng, lat + SIZE / 2 * dphi
    if abs(lon) + SIZE / 2 * dlng > 180 or abs(lat) + SIZE / 2 * dphi >= 90:
        raise ValueError("Grid crosses the antimeridian or a pole")
    # A global grid of centres avoids seam shifts across the 3 degree source COGs.
    xs = np.arange(math.floor(12000 * west), math.ceil(12000 * (west + SIZE * dlng)))
    ys = np.arange(
        math.ceil(12000 * north) - 1, math.floor(12000 * (north - SIZE * dphi)) - 1, -1
    )
    cx = np.floor(((xs + 0.5) / 12000 - west) / dlng).astype(np.int32)
    cy = np.floor((north - (ys + 0.5) / 12000) / dphi).astype(np.int32)
    accept = (0 <= cx) & (cx < SIZE)
    xs, cx = xs[accept], cx[accept]
    accept = (0 <= cy) & (cy < SIZE)
    ys, cy = ys[accept], cy[accept]
    data = np.full((len(ys), len(xs)), 255, np.uint8)
    links = []
    for tx in np.unique(xs // 36000):
        for ty in np.unique(ys // 36000):
            col = np.flatnonzero(xs // 36000 == tx)
            row = np.flatnonzero(ys // 36000 == ty)
            x0 = int(xs[col[0]] % 36000)
            y0 = int(35999 - (ys[row[0]] % 36000))
            url = url_for(tx * 3, ty * 3)
            with rasterio.Env(**GDAL), rasterio.open("/vsicurl/" + url) as ds:
                if (
                    ds.shape != (36000, 36000)
                    or ds.crs.to_epsg() != 4326
                    or abs(ds.bounds.left - tx * 3) >= 1e-8
                    or abs(ds.bounds.bottom - ty * 3) >= 1e-8
                    or abs(ds.bounds.right - tx * 3 - 3) >= 1e-8
                    or abs(ds.bounds.top - ty * 3 - 3) >= 1e-8
                ):
                    raise ValueError(f"Unexpected grid {url}")
                part = ds.read(1, window=Window(x0, y0, len(col), len(row)))
                data[row[0] : row[-1] + 1, col[0] : col[-1] + 1] = part
                del part
            links.append(url)
    histogram = np.bincount(data.ravel(), minlength=256)
    codes = {0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100}
    if set(np.nonzero(histogram)[0]) - codes:
        raise ValueError("Unmapped or missing sample")
    # Where a product stops offshore, check that blank samples meet water alone.
    if histogram[0]:
        if not histogram[80]:
            raise ValueError("Cannot infer water without a water observation")
        for i in range(0, len(ys), 500):
            d = data[max(i - 1, 0) : i + 501]
            absent, land = d == 0, (d != 0) & (d != 80)
            if (
                np.any(absent[1:] & land[:-1])
                or np.any(absent[:-1] & land[1:])
                or np.any(absent[:, 1:] & land[:, :-1])
                or np.any(absent[:, :-1] & land[:, 1:])
            ):
                raise ValueError("Blank samples touching non-water")
    x0 = np.unique(cx, return_index=True)[1]
    y0 = np.unique(cy, return_index=True)[1]
    if len(x0) != SIZE or len(y0) != SIZE:
        raise ValueError("Incomplete cell grid")
    total = np.outer(np.bincount(cy), np.bincount(cx))

    def channel(*classes):
        lookup = np.zeros(256, np.uint8)
        lookup[list(classes)] = 1
        counts = np.empty((SIZE, SIZE), np.uint16)
        for i in range(0, SIZE, 50):
            j = min(SIZE, i + 50)
            a, b = y0[i], y0[j] if j < SIZE else len(ys)
            samples = lookup[data[a:b]]
            count = np.add.reduceat(samples, x0, axis=1, dtype=np.uint16)
            counts[i:j] = np.add.reduceat(count, y0[i:j] - a, axis=0, dtype=np.uint16)
        return np.rint(counts / total * 15).astype(np.uint16)

    red, green, blue = channel(50), channel(10, 95), channel(80, 0)
    return (red << 8) | (green << 4) | blue, links, int(histogram[0]), data.size


def packed(codes):
    """Store a per-city palette, preserving dry cells and the half-water threshold."""
    freq = np.bincount(codes.ravel(), minlength=4096)
    colors = np.flatnonzero(freq)
    rgb = np.stack([(np.arange(4096) >> k) & 15 for k in (8, 4, 0)], axis=1).astype(
        np.int16
    )
    if len(colors) <= 256:
        pal = colors
    else:
        # Each dry sample is exactly represented. For the coast, never move a cell
        # across the half-water threshold or change whether a class is present.
        dry = colors[(colors & 15) == 0]
        wet = colors[(colors & 15) > 0]
        diff = np.abs(rgb[wet, None, :] - rgb[None, wet, :])
        same = ((rgb[wet, None, :] == 0) == (rgb[None, wet, :] == 0)).all(axis=2)
        same &= (rgb[wet, None, 2] >= 8) == (rgb[None, wet, 2] >= 8)
        # Greedy set cover of occupied wet colours, allowing one step per channel.
        # Use uncovered count then frequency as deterministic tie breakers.
        fit = same & (diff.max(axis=2) <= 1)
        left = np.ones(len(wet), bool)
        required = []
        while left.any():
            gains = fit[left].sum(axis=0)
            best = int(np.argmax(gains * SIZE**2 + freq[wet]))
            required.append(wet[best])
            left[fit[:, best]] = False
        k = 256 - len(dry) - len(required)
        if k < 0:
            raise ValueError(f"Exceeded palette by {-k}")
        remaining = wet[~np.isin(wet, required)]
        most = remaining[np.argsort(-freq[remaining], kind="stable")[:k]]
        pal = np.r_[dry, required, most]
    index = np.zeros(4096, np.uint8)
    diff = np.abs(rgb[colors, None, :] - rgb[None, pal, :])
    score = (diff.astype(np.int32) ** 2 * [2, 1, 4]).sum(axis=2)
    same = ((rgb[colors, None, :] == 0) == (rgb[None, pal, :] == 0)).all(axis=2)
    same &= (rgb[colors, None, 2] >= 8) == (rgb[None, pal, 2] >= 8)
    score[(diff.max(axis=2) > 1) | (~same)] += 100000
    index[colors] = score.argmin(axis=1)
    idx = index[codes]
    err = np.abs(rgb[colors] - rgb[pal[index[colors]]])
    if err.max() > 1 or not same[np.arange(len(colors)), index[colors]].all():
        raise ValueError("Palette changes a class or exceeds allowable error")
    dry = colors[(colors & 15) == 0]
    if not np.array_equal(dry, pal[index[dry]]):
        raise ValueError("Palette changed dry land")
    changed = int(freq[colors][np.any(err, axis=1)].sum())
    image = Image.frombytes("P", (SIZE, SIZE), idx.tobytes())
    image.putpalette((rgb[pal].astype(np.uint8) * 17).tobytes())
    return image, changed, err.max(axis=0).tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--out", type=Path, default=Path(DEFAULT))
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    places = dict(directory())
    if not places or args.jobs < 1:
        parser.error("Run from the repository root with a positive number of workers")
    if set(args.ids) - places.keys() or len(args.ids) != len(set(args.ids)):
        parser.error("Supply unique city module names")
    for sub in ("palette", "audit"):
        (args.out / sub).mkdir(exist_ok=True, parents=True)

    def make(key):
        t0 = time.monotonic()
        name = args.out / "palette" / f"{key}.png"
        meta = args.out / "audit" / f"{key}.json"
        centre = places[key]
        if name.exists() and meta.exists():
            previous = json.loads(meta.read_text())
            if (
                previous["centre"] == centre
                and previous["sha256"] == hashlib.sha256(name.read_bytes()).hexdigest()
            ):
                return
        try:
            codes, links, offshore, samples = coverage(*centre)
            image, changed, err = packed(codes)
            image.save(name, compress_level=9)
            pixels = np.array(image.convert("RGBA"))
            detail = {
                "id": key,
                "centre": centre,
                "links": links,
                "samples": samples,
                "offshore": offshore,
                "built": round(pixels[:, :, 0].mean() / 255, 6),
                "water": round(pixels[:, :, 2].mean() / 255, 6),
                "trees": round(pixels[:, :, 1].mean() / 255, 6),
                "bytes": name.stat().st_size,
                "paletteChanges": changed,
                "maxSteps": err,
                "sha256": hashlib.sha256(name.read_bytes()).hexdigest(),
            }
            meta.write_text(json.dumps(detail, indent=2) + "\n")
            print(
                "ok", key, detail["bytes"], round(time.monotonic() - t0, 1), flush=True
            )
        except (OSError, rasterio.errors.RasterioError, ValueError) as error:
            print("FAIL", key, str(error), flush=True)
            return key

    with ThreadPoolExecutor(args.jobs) as pool:
        failures = [item for item in pool.map(make, args.ids or list(places)) if item]
        if failures:
            raise SystemExit("Not built: " + ", ".join(failures))


if __name__ == "__main__":
    main()
