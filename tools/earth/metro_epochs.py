"""Align JRC GHS-BUILT-S R2023A epochs to the 100 m WorldCover extracts.

Run from the repository root with Python, numpy, pyproj and rasterio.
"""

import argparse
import math
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from metro_extents import GDAL, METRES, RADIUS, SIZE, directory
from PIL import Image
from pyproj import Transformer
from rasterio.windows import Window

EPOCHS = (1975, 1990, 2000, 2020)
URLS = [
    f"https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-s/r2023a/54009/100m/{year}/GHS_BUILT_S_E{year}_GLOBE_R2023A_54009_100_V1_0.tif"
    for year in EPOCHS
]
GRID = rasterio.transform.from_origin(-18041000, 9000000, 100, 100)
FOLDER = Path("film/metro-epochs")
SLICES = 5


def grid(lon, lat):
    """Local geographic cell boundaries mapped into global fractional source cells."""
    dphi = math.degrees(METRES / RADIUS)
    west = lon - SIZE / 2 * dphi / math.cos(math.radians(lat))
    east = lon + SIZE / 2 * dphi / math.cos(math.radians(lat))
    if west < -180 or east > 180 or abs(lat) + SIZE / 2 * dphi >= 90:
        raise ValueError("Crop crosses the antimeridian or a pole")
    t = Transformer.from_crs("EPSG:4326", "ESRI:54009", always_xy=True)
    phi = lat + (SIZE / 2 - np.arange(SIZE + 1)) * dphi
    # In Mollweide, y depends just on latitude. At fixed y, x is affine in longitude.
    _, y = t.transform(np.zeros_like(phi), phi)
    y = (GRID.f - y) / 100
    # Split rows at the source pixel boundaries and take midpoints of short slabs.
    # Integrate each horizontal span exactly, weighted by the projected width and height.
    edges = np.unique(
        np.r_[
            y, np.arange(math.ceil(y[0] * SLICES), math.ceil(y[-1] * SLICES)) / SLICES
        ]
    )
    mid = (edges[1:] + edges[:-1]) / 2
    _, phi = t.transform(np.zeros_like(mid), GRID.f - mid * 100, direction="INVERSE")
    x0, _ = t.transform(np.full_like(phi, west), phi)
    x1, _ = t.transform(np.full_like(phi, east), phi)
    left = (x0 - GRID.c) / 100
    dx = (x1 - x0) / 100 / SIZE
    right = (x1 - GRID.c) / 100
    x0, x1 = math.floor(left.min()), math.ceil(right.max()) + 1
    y0, y1 = math.floor(mid[0]), math.floor(mid[-1]) + 1
    window = Window(x0, y0, x1 - x0, y1 - y0)
    row = np.floor(mid).astype(int) - y0
    first = np.searchsorted(edges, y)
    return window, (first, row, np.diff(edges), left - x0, dx)


def integrate(a, first, row, dh, left, dx):
    """Integrate projected m² fractions with piecewise-linear row prefix sums."""
    width = a.shape[1]
    prefix = np.empty((a.shape[0], width + 1), dtype=np.uint32)
    prefix[:, 0] = 0
    np.cumsum(a, axis=1, dtype=np.uint32, out=prefix[:, 1:])
    result = np.empty((SIZE, SIZE), np.uint16)
    for i in range(0, SIZE, 40):
        j = min(i + 40, SIZE)
        span = slice(first[i], first[j])
        x = left[span, None] + np.arange(SIZE + 1) * dx[span, None]
        ix = x.astype(np.int32)
        iy = row[span, None]
        f = prefix[iy, ix] + (x - ix) * a[iy, ix]
        delta = np.diff(f, axis=1) * dh[span, None]
        starts = first[i:j] - first[i]
        total = np.add.reduceat(delta, starts, axis=0)
        area = np.add.reduceat(dh[span] * dx[span], starts)
        if (
            np.any(area <= 0)
            or np.any(total < -0.01)
            or np.any(total > 10000.01 * area[:, None])
        ):
            raise ValueError("Nonphysical area")
        result[i:j] = np.rint(total / area[:, None]).astype(np.uint16)
    return result


def fetch(key, centre, out):
    started = time.monotonic()
    path = out / (key + ".npz")
    if path.exists():
        with np.load(path) as a:
            if (
                np.array_equal(a["centre"], centre)
                and np.array_equal(a["epochs"], EPOCHS)
                and np.array_equal(a["urls"], URLS)
                and a["built"].shape == (SIZE, SIZE, len(EPOCHS))
                and "missing" in a
            ):
                return
    try:
        win, regrid = grid(*centre)
        bands = []
        missing = []
        for url in URLS:
            with rasterio.Env(**GDAL), rasterio.open("/vsicurl/" + url) as dataset:
                if (
                    dataset.crs.to_string() != "ESRI:54009"
                    or dataset.transform != GRID
                    or dataset.nodata != 65535
                ):
                    raise ValueError(f"Unexpected grid {url}")
                a = dataset.read(1, window=win)
                if a.shape != (win.height, win.width) or np.any(
                    (a > 10000) & (a != 65535)
                ):
                    raise ValueError(f"Unexpected coverage {url} {a.max()}")
            blank = a == 65535
            missing.append(0)
            if blank.any():
                # Empty portions of the GHSL ocean mask can clip this grid.
                # Count zero only if WorldCover corroborates no built surface.
                partial = integrate(blank.astype(np.uint16) * 10000, *regrid) > 0
                with Image.open(
                    Path("apps/omnia/metro/fields") / (key + ".png")
                ) as cover:
                    if np.any(np.asarray(cover.convert("RGB"))[:, :, 0][partial]):
                        raise ValueError(f"Missing samples over built cells {url}")
                missing[-1] = int(partial.sum())
                a[blank] = 0
            bands.append(integrate(a, *regrid))
        values = np.stack(bands, axis=-1)
        temporary = path.with_suffix(".tmp.npz")
        np.savez_compressed(
            temporary,
            centre=centre,
            epochs=EPOCHS,
            built=values,
            urls=URLS,
            missing=missing,
        )
        temporary.replace(path)
        print(
            key,
            np.round(values.mean(axis=(0, 1)) / 10000, 4),
            round(time.monotonic() - started, 2),
            flush=True,
        )
    except (OSError, rasterio.errors.RasterioError, ValueError) as error:
        print("FAIL", key, str(error), flush=True)
        return key


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--jobs", type=int, default=3)
    parser.add_argument("--out", type=Path, default=FOLDER / "samples")
    args = parser.parse_args()
    places = dict(directory())
    keys = args.ids or list(places)
    if (
        not places
        or set(keys) - places.keys()
        or len(keys) != len(set(keys))
        or not 1 <= args.jobs <= 4
    ):
        parser.error("Supply valid district names and 1–4 workers")
    args.out.mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(args.jobs) as pool:
        failures = [
            k
            for k in pool.map(lambda key: fetch(key, places[key], args.out), keys)
            if k
        ]
    if failures:
        raise SystemExit("Failed: " + ", ".join(failures))


if __name__ == "__main__":
    main()
