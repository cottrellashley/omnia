"""Verify downloaded artefacts against module centres, integrity and land/water controls."""

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from metro_extents import METRES, RADIUS, SIZE, directory
from PIL import Image


def check(folder, audit):
    centres = dict(directory())
    assert centres and set(centres) == {p.stem for p in folder.glob("*.png")}
    metrics = []
    sizes = []
    for name, centre in centres.items():
        path = folder / (name + ".png")
        sizes.append(path.stat().st_size)
        if audit:
            meta = json.loads((audit / (name + ".json")).read_text())
            assert meta["id"] == name and meta["centre"] == centre, name
            assert hashlib.sha256(path.read_bytes()).hexdigest() == meta["sha256"], name
            assert max(meta["maxSteps"]) <= 1, name
            metrics.append(meta)
        with Image.open(path) as data:
            assert data.mode == "P" and data.format == "PNG", name
            a = np.array(data.convert("RGBA"))
        assert (
            a.shape == (SIZE, SIZE, 4)
            and np.all(a[:, :, 3] == 255)
            and not np.any(a % 17)
        ), name
        assert np.all(a[:, :, 0].astype(int) + a[:, :, 1] + a[:, :, 2] <= 16 * 17), name

    def sample(name, x, y, channel, label):
        lon, lat = centres[name]
        ix = math.floor(
            SIZE / 2
            + math.radians(x - lon) * RADIUS * math.cos(math.radians(lat)) / METRES
        )
        iy = math.floor(SIZE / 2 - math.radians(y - lat) * RADIUS / METRES)
        with Image.open(folder / (name + ".png")) as source:
            rgb = source.convert("RGB").getpixel((ix, iy))
        assert rgb[channel] >= 128, (name, label, rgb)
        print(label, rgb)

    sample("london", 0.0374, 51.4977, 2, "Thames")
    sample("new-york", -74.02, 40.746, 2, "Hudson")
    sample("new-york", -73.9575, 40.7978, 1, "Central Park")
    sample("san-francisco", -122.47, 37.78, 0, "Richmond District")
    sample("london", -0.106, 51.515, 0, "City of London")
    sample("chicago", -87.56, 41.91, 2, "Lake Michigan")
    print("cities", len(sizes), "bytes", sum(sizes), "biggest", max(sizes))
    if not audit:
        return
    print(
        "samples",
        sum(m["samples"] for m in metrics),
        "source tiles",
        len({t for m in metrics for t in m["links"]}),
        "offshore blanks",
        sum(m["offshore"] for m in metrics),
        "changed",
        sum(m["paletteChanges"] for m in metrics),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--images", type=Path, default=Path("apps/omnia/metro/fields"))
    parser.add_argument(
        "--audit",
        type=Path,
        help="Check hashes and anchors in local extraction reports",
    )
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run without -O so the test assertions are active")
    check(args.images, args.audit)
