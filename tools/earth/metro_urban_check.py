"""Check gUrban PNG order and compare its last tile to nearby GHSL observations."""

import argparse
from pathlib import Path

import numpy as np
from metro_extents import METRES, SIZE, directory
from metro_urban import DATES, PITCH, SIDE
from PIL import Image


def correlation(a, b):
    if a.std() < 1e-6 or b.std() < 1.0e-6:
        return np.nan
    return float(np.corrcoef(a.ravel(), b.ravel())[0, 1])


def compare(path, modern, centre):
    with Image.open(path) as image:
        if image.size != (4 * SIDE, 3 * SIDE) or image.mode != "L":
            raise ValueError(f"Invalid gUrban PNG {path}")
        atlas = np.asarray(image)
    # Slice from row and column independently of the packing transform.
    tiles = np.array(
        [
            atlas[
                (i // 4) * SIDE : (i // 4 + 1) * SIDE,
                (i % 4) * SIDE : (i % 4 + 1) * SIDE,
            ]
            for i in range(12)
        ]
    )
    if np.any(tiles[1:] < tiles[:-1]) or not np.array_equal(tiles[10], tiles[11]):
        raise ValueError(f"Invalid date order for {path}")
    fields = tiles[: len(DATES)] / 255.0
    with Image.open(modern) as image:
        density = np.asarray(image.convert("RGBA"))[:, :, 0].astype(float) ** 2 / 255**2
    ratio = SIZE // SIDE
    if ratio * METRES != PITCH or density.shape != (SIZE, SIZE):
        raise ValueError(f"GHSL grid mismatch for {path}")
    base = density.reshape(SIDE, ratio, SIDE, ratio).mean(axis=(1, 3))
    last = fields[-1]
    # Remove the mean at each 2 km radius band to check for signal beyond
    # a simple radial gradient. Distance is from the common survey origin.
    xy = (np.arange(SIDE) + 0.5 - SIDE / 2) * PITCH
    ring = np.floor(np.hypot(xy[None, :], xy[:, None]) / 2000).astype(int).ravel()

    def residual(a):
        avg = np.bincount(ring, a.ravel()) / np.bincount(ring)
        return a.ravel() - avg[ring]

    return {
        "id": path.stem,
        "centre": centre,
        "years": DATES,
        "area": np.round(fields.mean(axis=(1, 2)) * 6400, 3).tolist(),
        "ghsl": base.mean() * 6400,
        "corr": correlation(last, base),
        "residual": correlation(residual(last), residual(base)),
        "bytes": path.stat().st_size,
    }


def check(urban, epochs):
    places = dict(directory())
    if not places or set(places) != {p.stem for p in urban.glob("*.png")}:
        raise ValueError("Expected one gUrban PNG per district")
    records = []
    for key, centre in places.items():
        name = key + ".png"
        r = compare(urban / name, epochs / name, centre)
        records.append(r)
        print(
            key,
            "km²",
            r["area"][0],
            r["area"][-1],
            "GHSL",
            round(r["ghsl"], 2),
            "r",
            round(r["corr"], 3),
            "adj",
            round(r["residual"], 3),
        )
    print("cities", len(records), "bytes", sum(r["bytes"] for r in records))
    for field in ("corr", "residual"):
        a = np.array([r[field] for r in records])
        print(
            field,
            "nonconstant",
            np.isfinite(a).sum(),
            "positive",
            (a > 0).sum(),
            "median",
            np.nanmedian(a),
        )
    print(
        "between dates, cells with changed weights in",
        sum(r["area"][-1] > r["area"][0] for r in records),
        "areas",
    )
    return records


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--urban", type=Path, default=Path("apps/omnia/metro/urban"))
    parser.add_argument("--epochs", type=Path, default=Path("apps/omnia/metro/epochs"))
    args = parser.parse_args()
    check(args.urban, args.epochs)
