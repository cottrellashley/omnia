"""Build indexed temporal PNGs and check encoded fractions against source estimates."""

import argparse
import hashlib
import heapq
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from metro_epochs import EPOCHS, FOLDER, SIZE, URLS, directory
from PIL import Image
from scipy.spatial import cKDTree


def group(values, weights):
    """Split high variance clusters, keeping zero prefix and static areas distinct."""
    mask = (values > 0).astype(int) @ np.array([1, 2, 4, 8])
    mask += 16 * (values[:, 0] == values[:, 3])
    groups = {m: np.flatnonzero(mask == m) for m in np.unique(mask)}
    weights = weights**0.88
    tree = []
    next_id = 0

    def push(sub):
        nonlocal next_id
        pts = values[sub]
        weight = weights[sub]
        centre = np.average(pts, axis=0, weights=weight)
        variance = ((pts - centre) ** 2 * weight[:, None]).sum(axis=0)
        # A blend of density and rarity avoids ignoring unusual trajectories.
        score = -variance.sum() / (weight.sum() ** 0.45)
        heapq.heappush(tree, (score, next_id, sub, centre, variance.argmax()))
        next_id += 1

    for subset in groups.values():
        push(subset)
    while len(tree) < 175 and tree[0][0] < -1.0e-6:
        _, _, sub, centre, axis = heapq.heappop(tree)
        lower = values[sub, axis] < centre[axis]
        push(sub[lower])
        push(sub[~lower])
    palette = np.stack([e[3] for e in tree])
    slot = np.empty(len(values), np.int32)
    for i, e in enumerate(tree):
        slot[e[2]] = i
    for subset in groups.values():
        ids = np.unique(slot[subset])
        if len(ids) == 1:
            continue
        pts = values[subset]
        w = weights[subset]
        centres = palette[ids].copy()
        for _ in range(6):
            choice = cKDTree(centres).query(pts)[1]
            sums = np.bincount(choice, w, minlength=len(ids))
            valid = sums > 0
            for k in range(4):
                totals = np.bincount(choice, pts[:, k] * w, minlength=len(ids))
                centres[valid, k] = totals[valid] / sums[valid]
        slot[subset] = ids[choice]
        palette[ids] = centres
    # Spend remaining entries on rare cells with large built-area error.
    palette = np.concatenate((palette, np.zeros((256 - len(tree), 4))))
    q = ((np.sqrt(1 + 4 * values) - 1) / 2) ** 2
    target = ((np.sqrt(1 + 4 * palette[slot]) - 1) / 2) ** 2
    score = np.max(np.abs(q - target), axis=1)
    for i in range(len(tree), 256):
        farthest = np.argmax(score)
        if score[farthest] < 0.0001:
            return slot, palette[:i]
        palette[i] = values[farthest]
        subset = groups[mask[farthest]]
        dist = np.max(np.abs(q[subset] - q[farthest]), axis=1)
        improve = dist < score[subset]
        slot[subset[improve]] = i
        score[subset[improve]] = dist[improve]
    return slot, palette


def encode(built):
    points = built.reshape(-1, 4)
    if np.any(points[:, :-1] > points[:, 1:]):
        raise ValueError("Expected nondecreasing R2023A surface")
    # Pre-bin similar trajectories. Preserve the first appearance epoch for each cell.
    vals = np.sqrt(points.astype(np.float64)) / 100
    bins = np.maximum(np.rint(vals * 31), vals > 0).astype(np.int32)
    key = bins @ np.array([1, 32, 1024, 32768], np.int32)
    key += 1048576 * (points[:, 0] == points[:, 3])
    _, ids, count = np.unique(key, return_inverse=True, return_counts=True)
    centres = np.stack([np.bincount(ids, vals[:, k]) / count for k in range(4)], axis=1)
    # Include both the square-root code and its decoded fraction in the metric.
    slot, pal = group(centres * (1 + centres), count)
    pal = (np.sqrt(1 + 4 * pal) - 1) / 2
    # Odd positive values can be represented exactly alongside the packed alpha.
    q = np.where(
        pal > 0, 1 + 2 * np.clip(np.rint((255 * pal - 1) / 2), 0, 127), 0
    ).astype(np.uint8)
    if np.any(q[:, :-1] > q[:, 1:]):
        raise ValueError("Nonmonotone palette")
    index = slot[ids].astype(np.uint8)
    image = Image.frombytes("P", (SIZE, SIZE), index.tobytes())
    image.putpalette(q[:, :3].tobytes())
    image.info["transparency"] = (
        ((q[:, 3].astype(np.uint16) + 255) // 2).astype(np.uint8).tobytes()
    )
    return image


def decoded(path):
    with Image.open(path) as image:
        pixels = np.array(image.convert("RGBA")).astype(np.float64) / 255
    if pixels.shape != (SIZE, SIZE, 4) or pixels[:, :, 3].min() < 127 / 255:
        raise ValueError("Invalid size or alpha")
    pixels[:, :, 3] = np.maximum(0, pixels[:, :, 3] * 2 - 1)
    result = pixels**2
    if np.any(np.diff(result, axis=2) < -1.0e-9):
        raise ValueError("Reversed sequence")
    return result


def check(path, built):
    result = decoded(path)
    if np.any((result == 0) != (built == 0)):
        raise ValueError("Changed presence")
    stable = built[:, :, 0] == built[:, :, 3]
    if np.any(np.abs(result[:, :, 0][stable] - result[:, :, 3][stable]) > 1.0e-9):
        raise ValueError("Changed static cells")
    error = result - built / 10000
    if np.abs(error).max() > 0.15 or np.abs(error).mean(axis=(0, 1)).max() > 0.015:
        raise ValueError(f"Excessive local or average error for {path}")
    return {
        "sourceFraction": (built.mean(axis=(0, 1)) / 10000).tolist(),
        "encodedFraction": result.mean(axis=(0, 1)).tolist(),
        "meanAbsoluteError": np.abs(error).mean(axis=(0, 1)).tolist(),
        "maxError": np.abs(error).max(axis=(0, 1)).tolist(),
        "squaredError": np.square(error).sum(axis=(0, 1)).tolist(),
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "bytes": path.stat().st_size,
    }


def process(name, centre, folder, verify):
    with np.load(folder / "samples" / (name + ".npz")) as data:
        if (
            not np.array_equal(data["centre"], centre)
            or not np.array_equal(data["epochs"], EPOCHS)
            or not np.array_equal(data["urls"], URLS)
        ):
            raise ValueError("Different source or grid")
        built = data["built"]
        missing = data["missing"].tolist() if "missing" in data else [0] * 4
    path = (verify or folder / "palette") / (name + ".png")
    if not verify:
        encode(built).save(path, compress_level=9)
    report = dict(
        id=name,
        centre=centre,
        epochs=EPOCHS,
        urls=URLS,
        missing=missing,
        **check(path, built),
    )
    if not verify:
        (folder / "audit" / (name + ".json")).write_text(
            json.dumps(report, indent=2) + "\n"
        )
    print(name, report["bytes"], np.round(report["meanAbsoluteError"], 5), flush=True)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--folder", type=Path, default=FOLDER)
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument(
        "--verify",
        type=Path,
        help="Compare an existing PNG folder with extracted samples, without writing files",
    )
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
    if not args.verify:
        for part in ("palette", "audit"):
            (args.folder / part).mkdir(exist_ok=True, parents=True)
    elif not args.ids and set(places) != {f.stem for f in args.verify.glob("*.png")}:
        parser.error("Expected one epoch PNG per district")
    with ThreadPoolExecutor(args.jobs) as pool:
        reports = list(
            pool.map(lambda k: process(k, places[k], args.folder, args.verify), keys)
        )
    print("regions", len(reports), "bytes", sum(m["bytes"] for m in reports))
    print("RMS", np.sqrt(np.mean([m["squaredError"] for m in reports], axis=0)) / SIZE)
    print("MAE", np.mean([m["meanAbsoluteError"] for m in reports], axis=0))
    print("max", np.max([m["maxError"] for m in reports], axis=0))


if __name__ == "__main__":
    main()
