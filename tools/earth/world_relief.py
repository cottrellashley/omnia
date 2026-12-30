"""Reduce the NOAA ETOPO 2022 ice surface and seafloor to a global ten-minute grid."""

import argparse
import hashlib
import shutil
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import Window


FILE = "ETOPO_2022_v1_60s_N90W180_surface.tif"
URL = "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/" + FILE
SOURCE_SHA256 = "9d27d4b8ea8e76977e2988bca667d7c8fa68b927355feffcddd6b4875a7fd08e"
OUTPUT_SHA256 = "27b46d62599847d58405311a3dcf71312bd90c49df5c81b5d08df5e4097586bf"
HEIGHT, WIDTH = 1080, 2160
# A symmetric, mildly centre-weighted footprint. No negative lobes to ring near coasts.
TAPS = np.array([6, 7, 8, 9, 10, 10, 9, 8, 7, 6], dtype=np.float64)
SIDE = len(TAPS)


def reduce_rows(rows, top):
    """Each output cell takes all 100 source cells within its bounds."""
    if not np.isfinite(rows).all() or rows.min() < -16384 or rows.max() > 16383.5:
        raise ValueError("Missing or out-of-range surface heights")
    # Weight by area on the sphere as well, particularly near the poles.
    latitude = 90 - (top + np.arange(len(rows)) + 0.5) / 60
    vertical = np.cos(np.deg2rad(latitude)).reshape(-1, SIDE) * TAPS
    across = np.sum(rows.reshape(-1, WIDTH, SIDE) * TAPS, axis=2) / TAPS.sum()
    columns = across.reshape(-1, SIDE, WIDTH)
    means = np.sum(columns * vertical[:, :, None], axis=1) / vertical.sum(axis=1)[:, None]
    return np.rint(32768 + 2 * means).astype("<u2")


def convert(source):
    with source.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != SOURCE_SHA256:
            raise ValueError("Expected the published NOAA 60 arc-second surface GeoTIFF")
    grid = np.empty((HEIGHT, WIDTH), dtype="<u2")
    with rasterio.open(source) as src:
        if src.shape != (HEIGHT * SIDE, WIDTH * SIDE) or src.bounds != (-180, -90, 180, 90):
            raise ValueError("Expected a global north-up geographic raster")
        # Read a few output rows at a time, without decoding the whole globe into RAM.
        for first in range(0, HEIGHT, 20):
            top = first * SIDE
            window = Window(0, top, src.width, 20 * SIDE)
            grid[first:first + 20] = reduce_rows(src.read(1, window=window), top)
    return grid.tobytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source", type=Path, help="Use a local copy of " + FILE)
    args = parser.parse_args()
    if args.source is None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / FILE
            with urllib.request.urlopen(URL, timeout=90) as response, source.open("wb") as raw:
                shutil.copyfileobj(response, raw, length=1024 * 1024)
            data = convert(source)
    else:
        data = convert(args.source)
    if hashlib.sha256(data).hexdigest() != OUTPUT_SHA256:
        raise ValueError("The reduced surface differs from the reference grid")
    args.output.write_bytes(data)


if __name__ == "__main__":
    main()
