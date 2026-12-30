"""Offline checks for the installed geographic grids and their four date channels."""

import argparse
import math
from pathlib import Path

import numpy as np
from metro_epochs import GRID, METRES, RADIUS, SIZE, directory, grid, integrate
from metro_palette import decoded
from pyproj import Transformer


def projection(centre):
    """Test projected edge integration independently at pixel centres."""
    lon, lat = centre
    window, params = grid(lon, lat)
    shape = (window.height, window.width)
    assert np.all(integrate(np.full(shape, 7319, np.uint16), *params) == 7319)
    sample = np.array([0, 219, 399, 641, SIZE - 1])
    x, y = np.meshgrid(sample, sample)
    step = math.degrees(METRES / RADIUS)
    lon_grid = lon + (x + 0.5 - SIZE / 2) * step / math.cos(math.radians(lat))
    lat_grid = lat + (SIZE / 2 - y - 0.5) * step
    t = Transformer.from_crs("EPSG:4326", "ESRI:54009", always_xy=True)
    col, row = (~GRID) * t.transform(lon_grid, lat_grid)
    # An area-weighted mean of stepped ramps approximates the source grid
    # position at the target cell centre, up to discretisation at each edge.
    for axis, expected in enumerate([row - window.row_off, col - window.col_off]):
        ramp = np.indices(shape, dtype=np.uint16)[axis] * 4 + 2
        test = integrate(ramp, *params)[y, x] / 4
        assert np.max(np.abs(test - expected)) < 0.4, (centre, axis, test - expected)


def check(images):
    centres = dict(directory())
    assert centres and set(centres) == {p.stem for p in images.glob("*.png")}
    for key in ["london", "tokyo", "brisbane"]:
        projection(centres[key])
    controls = {
        "london": (-0.106, 51.515, 0.4, 0.75, 0),
        "new-york": (-74.02, 40.746, 0, 0.001, 0),
        "chicago": (-87.56, 41.91, 0, 0.001, 0),
        "shenzhen": (114.0541, 22.6373, 0, 0.1, 0.2),
        "beijing": (116.3357, 40.0776, 0, 0.1, 0.2),
        "dubai": (55.21, 25.1085, 0, 0.1, 0.2),
    }
    for key, (lon, lat) in centres.items():
        fractions = decoded(images / (key + ".png"))
        assert np.isfinite(fractions).all() and fractions[:, :, 3].max() > 0, key
        if key not in controls:
            continue
        x, y, low, high, growth = controls[key]
        ix = math.floor(
            SIZE / 2
            + math.radians(x - lon) * RADIUS * math.cos(math.radians(lat)) / METRES
        )
        iy = math.floor(SIZE / 2 - math.radians(y - lat) * RADIUS / METRES)
        if growth:
            row = fractions[iy - 20 : iy + 20, ix - 20 : ix + 20].mean(axis=(0, 1))
        else:
            row = fractions[iy, ix]
        assert low <= row[0] <= high and row[-1] - row[0] >= growth - 1e-9, (key, row)
        print(key, np.round(row, 4))
    print("Verified", len(centres), "epoch fields")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path, default=Path("apps/omnia/metro/epochs"))
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run without -O so the test assertions are active")
    check(args.images)
