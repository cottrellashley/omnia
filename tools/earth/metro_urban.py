"""Fetch only the eleven historical layers with checksums (Figshare v1)."""

import argparse
import hashlib
import json
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import rasterio
from metro_extents import RADIUS, directory
from PIL import Image
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter

SIDE = 160
PITCH = 500
SIGMA = 1.5
PAD = 6

ROOT = Path("film/metro-epochs/gurban")
DATES = tuple(range(1870, 1971, 10))
METADATA = "https://api.figshare.com/v2/articles/9696218/versions/1"
URL_PREFIX = "https://ndownloader.figshare.com/files/"


def fetch(out):
    out.mkdir(parents=True, exist_ok=True)
    with urlopen(METADATA, timeout=30) as resp:
        article = json.load(resp)
    files = {f["name"]: f for f in article["files"]}

    def download(year):
        name = f"gUrban_{year}_backward.tif"
        info = files[name]
        if not (
            info["download_url"] == URL_PREFIX + str(info["id"])
            and 0 < info["size"] < 15000000
        ):
            raise ValueError(f"Unexpected source {name}")
        path = out / name

        def correct(data):
            return (
                len(data) == info["size"]
                and hashlib.md5(data, usedforsecurity=False).hexdigest()
                == info["computed_md5"]
            )

        if not path.exists() or not correct(path.read_bytes()):
            with urlopen(info["download_url"], timeout=60) as response:
                data = response.read(info["size"] + 1)
            if not correct(data):
                raise ValueError(f"Bad checksum or size {name}")
            path.write_bytes(data)
        print(year, info["size"], flush=True)

    with ThreadPoolExecutor(2) as pool:
        list(pool.map(download, DATES))


def overlap(edge):
    """Distance fractions in the input columns overlapped by each output column."""
    start = math.floor(edge[0])
    cols = np.arange(start, math.ceil(edge[-1]))
    area = np.maximum(
        0, np.minimum(edge[1:, None], cols + 1) - np.maximum(edge[:-1, None], cols)
    )
    return start, area / area.sum(axis=1)[:, None]


def sample(ds, centre):
    lon, lat = centre
    affine = ds.transform
    pitch = math.degrees(PITCH / RADIUS)
    steps = np.arange(-PAD, SIDE + 1 + PAD) - SIDE / 2
    x, cols = overlap(
        (lon + steps * pitch / math.cos(math.radians(lat)) - affine.c) / affine.a
    )
    y, rows = overlap((lat - steps * pitch - affine.f) / affine.e)
    a = ds.read(1, window=Window(x, y, cols.shape[1], rows.shape[1]))
    if a.shape != (rows.shape[1], cols.shape[1]) or a.max() > 1:
        raise ValueError(f"Unexpected gUrban coverage at {centre}")
    area = rows @ a @ cols.T
    # Include a four-sigma halo before cropping to avoid a false edge.
    smooth = gaussian_filter(area, sigma=SIGMA, truncate=4)
    return np.rint(255 * smooth[PAD:-PAD, PAD:-PAD]).clip(0, 255).astype(np.uint8)


def pack(folder, places):
    tables = {key: np.empty((12, SIDE, SIDE), np.uint8) for key in places}
    for i, year in enumerate(DATES):
        with rasterio.open(folder / f"gUrban_{year}_backward.tif") as ds:
            affine = ds.transform
            if (
                ds.crs.to_epsg() != 4326
                or ds.shape != (16801, 43201)
                or not np.allclose(
                    tuple(affine)[:6],
                    (1 / 120, 0, -180 - 1 / 240, 0, -1 / 120, 75 + 1 / 240),
                    rtol=0,
                    atol=1e-7,
                )
            ):
                raise ValueError(f"Unexpected gUrban transform for {year}")
            for key, centre in places.items():
                tables[key][i] = sample(ds, centre)
        print(year, "sampled", len(places), flush=True)
    images = folder / "palette"
    images.mkdir(exist_ok=True)
    for key, data in tables.items():
        data[11] = data[10]
        if (data[1:] < data[:-1]).any():
            raise ValueError(f"Check non-monotonic source for {key}")
        atlas = (
            data.reshape(3, 4, SIDE, SIDE)
            .transpose(0, 2, 1, 3)
            .reshape(3 * SIDE, 4 * SIDE)
        )
        path = images / (key + ".png")
        Image.fromarray(atlas).save(path, compress_level=9)
        if not np.array_equal(np.asarray(Image.open(path)), atlas):
            raise ValueError(f"Round trip changed {key}")
    print("Wrote", len(places), "images")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--folder", type=Path, default=ROOT)
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Use previously verified local input files",
    )
    args = parser.parse_args()
    places = dict(directory())
    if not places:
        parser.error("Run from the repository root")
    if not args.offline:
        fetch(args.folder)
    pack(args.folder, places)


if __name__ == "__main__":
    main()
