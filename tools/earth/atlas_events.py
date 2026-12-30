"""Compare Omnia's natural events with their source geometry. Never writes files."""

import argparse
import csv
import hashlib
import itertools
import json
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

NATURE = Path(__file__).resolve().parents[2] / "apps/omnia/atlas/nature"
# Fingerprint source products, including the small polygons this illustration omits.
CEMS = {
    "daugava-thaw-flood": "83ca6dc0388c1eed9f8877d86c3d60932d01769606170b17b64288f8f3851a00",
    "rhodes-wildfire": "576bb0dd2ca71bdcccf2b9dca99ccf7eff05f31e7cd44579b91eaddb99e67dc8",
    "valparaiso-wildfires": "28f5600ebe4cfd972476ef77cb073d7fcddf81993aa200eb7c0e9476432a28db",
    "rio-grande-do-sul-floods": "4721fd30738090cb52ad311c147dc3fee045c3bc42496a128592dfc153dc4717",
    "guatemala-wildfires": "1089d1603b9092ec740cb23bffd9966bbd89d6177bfacf9c43e5d4a1ffa36d0a",
    "madeira-wildfire": "2bb1fe250fe1c16eea05f6a7a3ee8e5733069df04dff131829533faef55e2963",
    "talanico-mudslide": "b07d6225e1b746104f1c398340a32bad59395fd82368cb980e51a959438ddcfd",
    "santa-cruz-wildfires": "fe70c3f27e47cadc102fd24687a024229571db9adcf5280881462202eef88202",
    "valencia-flash-floods": "fe759aa0499432dc0d5e1c0d8f19fed8eeac85fc4c531bd7eb73cfe9fcf00f96",
    "logone-floods": "6848624398560306cdcbfe70fbc1c7045fef08d94f07dff0d7af27f270fee5d0",
}

# Selected upper edges of the finite-rupture models. Some models have several
# fault strands. A single representative line must not run back down a branch.
SECTIONS = {
    "great-alaska-quake": [0, 1],
    "kaikoura-uplift": [0, 1, 3, 7, 8, 9, 10],
    "ridgecrest-sequence": [0, 6, 7, 1, 2, 5, 8],
    "kahramanmaras-earthquakes": [0],
}


def require(ok, why):
    if not ok:
        raise ValueError(why)


def fetch(url, prefix):
    require(url.startswith(prefix), f"Unexpected source {url}")
    return subprocess.check_output(
        ["curl", "-fsS", "--retry", "2", "--max-time", "60", url]
    )


def ibtracs(row):
    return (
        row["kind"] == "cyclone-track"
        and row["basis"] == "observations"
        and row["sources"][-1]["link"] == "https://doi.org/10.25921/82ty-9e16"
    )


def check_tracks(events, stream):
    storms = {
        row["sources"][-1]["title"].split()[-1]: row
        for row in events.values()
        if ibtracs(row)
    }
    series = {sid: [] for sid in storms}
    for raw in csv.DictReader(stream):
        sid = raw["SID"]
        if sid not in storms or raw["TRACK_TYPE"] != "main":
            continue
        storm = storms[sid]
        when = raw["ISO_TIME"][:16]
        if not storm["start"] <= when <= storm["end"]:
            continue
        if when[11:] not in ("00:00", "06:00", "12:00", "18:00"):
            continue
        # The fallback is a display setting. No wind speed is attributed to Bhola.
        wind = float(raw["USA_WIND"].strip() or raw["WMO_WIND"].strip() or 60)
        diameter = round(195000 + 2400 * min(160, wind))
        opacity = round(min(0.98, 0.35 + wind / 210), 3)
        series[sid].append(
            [when, float(raw["LON"]), float(raw["LAT"]), diameter, diameter, 0, opacity]
        )
    for sid, row in storms.items():
        require(series[sid] == row["frames"], f"IBTrACS series differs for {sid}")
    print("Checked", sum(map(len, series.values())), "six-hour IBTrACS centres.")


def check_outline(row):
    from shapely import get_parts, make_valid
    from shapely.affinity import scale
    from shapely.geometry import Polygon, shape

    key = row["id"]
    url = row["sources"][-1]["link"]
    # A composite uses the last calendar day in its post-event image set.
    raw = fetch(
        row["sources"][0]["link"], "https://rapidmapping.emergency.copernicus.eu/"
    )
    products = [
        p
        for activation in json.loads(raw)["results"]
        for aoi in activation["aois"]
        for p in aoi["products"]
        if any(layer.get("json") == url for layer in p["layers"])
    ]
    require(len(products) == 1, f"{key} product missing or ambiguous")
    images = products[0]["images"]
    selected = [image for image in images if image["new"]] or images
    require(
        max(i["acquisitionTime"][:10] for i in selected) == row["focus"],
        f"{key} acquisition date",
    )
    body = fetch(url, "https://rapidmapping-viewer.s3.eu-west-1.amazonaws.com/")
    require(hashlib.sha256(body).hexdigest() == CEMS[key], f"{key} source changed")
    source = json.loads(body)
    if source.get("crs"):
        crs = source["crs"]["properties"]["name"].split(":")[-1]
        require(crs in ("CRS84", "4326"), f"{key} unexpected coordinates")
    parts = [
        part
        for f in source["features"]
        if f["geometry"]
        for part in get_parts(shape(f["geometry"]))
        if part.geom_type == "Polygon"
    ]
    # Keep one connected patch instead of bridging different fires or flood areas.
    biggest = max(parts, key=lambda p: p.area)
    biggest = max(get_parts(make_valid(biggest)), key=lambda p: p.area)
    metres_x = 111320 * math.cos(math.radians(biggest.centroid.y))
    metres_y = 111132
    flat = scale(Polygon(biggest.exterior), metres_x, metres_y, origin=(0, 0))
    result = flat
    tolerance = 0.1
    while len(result.exterior.coords) > 65:
        tolerance *= 1.2
        result = flat.simplify(tolerance, preserve_topology=True)
    ring = [
        [round(x / metres_x, 6), round(y / metres_y, 6)]
        for x, y in list(result.exterior.coords)[:-1]
    ]
    require(Polygon(ring).is_valid and ring == row["outline"], f"{key} simplified ring")
    bbox = flat.minimum_rotated_rectangle
    xy = list(bbox.exterior.coords)
    length, angle = max(
        (math.dist(a, b), math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) % 180)
        for a, b in itertools.pairwise(xy)
    )
    center = [
        round(bbox.centroid.x / metres_x, 6),
        round(bbox.centroid.y / metres_y, 6),
    ]
    dims = [round(length), round(bbox.area / length), round(angle, 2)]
    require(center == row["ground"], f"{key} centre")
    require(all(f[1:6] == center + dims for f in row["frames"]), f"{key} dimensions")


def check_fault(row):
    key = row["id"]
    body = fetch(
        row["sources"][-1]["link"], "https://earthquake.usgs.gov/product/shakemap/"
    )
    rings = json.loads(body)["features"][0]["geometry"]["coordinates"][0]
    points = [
        [round(x, 5), round(y, 5)]
        for i in SECTIONS.get(key, range(len(rings)))
        for x, y, _ in rings[i][: len(rings[i]) // 2]
    ]
    if key == "san-francisco-rupture":
        points.sort(key=lambda p: -p[1])
    if key == "denali-fault-rupture":
        points.sort(key=lambda p: p[0])
    if key == "ridgecrest-sequence":
        points.sort(key=lambda p: -p[0])
    points = [p for i, p in enumerate(points) if i == 0 or p != points[i - 1]]
    if len(points) > 64:
        points = [points[round(i * (len(points) - 1) / 63)] for i in range(64)]
    require(points == row["path"], f"{key} simplified USGS geometry")


def check_source(row):
    key = row["id"]
    require(len(row["frames"]) <= 160, f"{key} too many frames")
    require(row["focus"] in {f[0] for f in row["frames"]}, f"{key} focus")
    require(row["start"] == row["frames"][0][0], f"{key} start")
    require(row["end"] == row["frames"][-1][0], f"{key} end")
    for name in ("path", "outline"):
        require(len(row.get(name, [])) <= 64, f"{key} too many vertices")
    if row["basis"] == "observations" and key not in CEMS and not ibtracs(row):
        print(f"{key} has no automated source comparison available", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--tracks", metavar="CSV", help="IBTrACS v4r01 CSV or - for stdin"
    )
    parser.add_argument(
        "--outlines", action="store_true", help="Download Copernicus products"
    )
    parser.add_argument(
        "--faults", action="store_true", help="Download USGS rupture models"
    )
    args = parser.parse_args()
    events = {}
    for path in sorted(NATURE.glob("*.json")):
        row = json.loads(path.read_text(encoding="utf8"))
        require(row["id"] == path.stem, f"Wrong id in {path}")
        check_source(row)
        events[row["id"]] = row
    require(CEMS.keys() <= events.keys(), "Missing mapped event")
    print("Checked", len(events), "event records.")
    if args.tracks == "-":
        check_tracks(events, sys.stdin)
    elif args.tracks:
        with open(args.tracks, encoding="utf-8-sig", newline="") as stream:
            check_tracks(events, stream)
    with ThreadPoolExecutor(max_workers=3) as pool:
        if args.outlines:
            list(pool.map(check_outline, (events[key] for key in CEMS)))
            print("Checked", len(CEMS), "Copernicus outlines.")
        if args.faults:
            faults = [
                row
                for row in events.values()
                if row["kind"] == "ground-displacement"
                and "path" in row
                and row["sources"][-1]["link"].startswith(
                    "https://earthquake.usgs.gov/product/shakemap/"
                )
            ]
            list(pool.map(check_fault, faults))
            print("Checked", len(faults), "USGS rupture traces.")


if __name__ == "__main__":
    main()
