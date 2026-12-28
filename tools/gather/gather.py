"""
Turns open map data of a place into recipes: a file with its release, a file with a sun, a planet and the town, and a
file with the ground of the town.

    python tools/gather/gather.py <folder with the raw files> <folder for the recipes> --across 13000

The folder holds `place.json` with the name, the middle and the box of the place, tables of shapes in the form of
Overture Maps, and grids of heights and of light. In `place.json`, "heights" is the record of the source of the heights,
as a release holds it. It needs numpy, scipy, shapely, pyarrow and pillow.
For dates of individual buildings, add building-years.json as described in CONTRIBUTING.md and set --since.
A grid of the heights of crowns in chm.npz tells where the trees stand, and crowns.json beside it names its source. With
--only crowds, the trees, the cars, the lamps, the boats and the people of the place go into the ground.json that is in
the folder for the recipes already.
"""

import argparse
import json
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np

from buildings import buildings_of
from crowds import crowds_of
from ground import layers_of
from habits import REGIONS
from raw import Raw, outlines
from years import read_years

HERE = Path(__file__).resolve().parent

# In a wide picture, houses with no wider a gap between them than a yard are one solid. A street is wider than that.
CLUSTERS = {"gaps": 8, "up to": 30, "size": 9}
# What the release says of the grid of heights where `place.json` does not say under "heights" where it comes from. It says
# the same of the grid of crowns where crowns.json is missing.
UNNAMED = {
    "title": "Heights of the bare ground",
    "licence": "Not known yet. The raw files do not say where the grid comes from.",
    "credit": "To be named with the source of the grid",
}


def heights_of(grid, across, step):
    """Heights at even steps over the whole ground, from north to south and each row from west to east."""
    half = int(np.ceil(across / 2 / step))
    steps = np.arange(-half, half + 1) * step
    east, north = np.meshgrid(steps, -steps)
    return np.round(grid.at(east, north), 1)


def written(record, lists):
    """A record as JSON, with each entry of its long lists on a line of its own, so that a person can find one."""
    fields = []
    for name, value in record.items():
        if name in lists:
            entries = ",\n".join(json.dumps(entry, separators=(",", ":")) for entry in value)
        else:
            fields.append(f"{json.dumps(name)}:{json.dumps(value)}")
            continue
        fields.append(f"{json.dumps(name)}:[\n{entries}\n]")
    return "{" + ",\n".join(fields) + "}"


def main():
    ask = argparse.ArgumentParser(description="Turns open map data of a place into recipes.")
    ask.add_argument("raw", type=Path, help="the folder with place.json and the raw files")
    ask.add_argument("recipes", type=Path, help="the folder for the recipes")
    ask.add_argument("--across", type=float, default=13000, help="how wide the round ground is, in metres")
    ask.add_argument("--since", type=int, help="the year from which the town is shown; without it, that of the light")
    ask.add_argument("--apart", type=float, default=15, help="how far one height lies from the next, in metres")
    ask.add_argument("--only", choices=["crowds"], help="renew only this in the ground.json that is there already")
    given = ask.parse_args()
    began = time.time()

    def say(*words):
        print(f"[{time.time() - began:5.1f} s]", *words, flush=True)

    place = json.loads((given.raw / "place.json").read_text())
    if given.only:
        renew_crowds(given, place, say)
        return
    raw = Raw(given.raw, place, given.across)
    raw.summer = place["summer"]
    heights = raw.grid("ground")
    rows = heights_of(heights, given.across, given.apart)
    say("heights", rows.shape)
    today = time.gmtime()
    since = given.since if given.since is not None else int(raw.summer[:4])
    # The release ends at midnight UTC. Day 184 is the first midnight at or after midyear.
    latest = today.tm_year - (today.tm_yday < 184)
    years = read_years(given.raw, since, latest)
    styles, buildings, counts = buildings_of(raw, heights, REGIONS[place["kit"]], years)
    for what, count in counts.items():
        say(f"{count} {what}")
    # The streets are the streets of today. A vanished wall cannot narrow one of them.
    standing = [building for building in buildings if "end" not in building.get("life", {})]
    layers, left_out = layers_of(raw, outlines(standing))
    for layer in layers:
        say(f"{len(layer['shapes'])} shapes of {layer['name']}")
    say("left out:", ", ".join(f"{count} {what}" for what, count in left_out.items()))
    crowds = told(crowds_of(raw, standing, layers, since, REGIONS[place["kit"]]), say)

    slug = re.sub(r"[^a-z0-9]+", "-", place["name"].lower()).strip("-")
    of = f"block:{slug}/town"
    ground = {
        "part": "ground",
        "of": of,
        "across": given.across,
        "detail": 1,
        "heights": {"apart": given.apart, "rows": rows.tolist()},
        "layers": layers,
        "styles": styles,
        "buildings": buildings,
        "clusters": CLUSTERS,
        "crowds": crowds,
        "evidence": [
            {"source": f"block:{slug}/heights", "sure": "worked out"},
            {"source": f"block:{slug}/map", "sure": "worked out", "facts": ["layers", "buildings", "crowds"]},
            {"source": f"block:{slug}/light", "sure": "worked out", "facts": ["layers", "buildings", "crowds"]},
        ],
    }
    if years:
        ground["evidence"].append({"source": f"block:{slug}/years", "sure": "worked out", "facts": ["buildings"]})
    crowns = source_of_crowns(given.raw, slug)
    if crowns:
        ground["evidence"].append(speaks_for_crowds(crowns))
    given.recipes.mkdir(parents=True, exist_ok=True)
    (given.recipes / "ground.json").write_text(f"[{ground_written(ground)}]\n")
    middle = float(rows[rows.shape[0] // 2, rows.shape[1] // 2])
    for name in ("release", "world", "materials"):
        words = (HERE / f"{name}.yaml").read_text()
        for blank, value in {
            "SLUG": slug,
            "NAME": json.dumps(place["name"]),
            "LON": f"{raw.lon:.7f}",
            "LAT": f"{raw.lat:.7f}",
            "HEIGHT": f"{middle:.1f}",
            "WIDTH": f"{given.across:g}",
            "SINCE": str(since),
            "TODAY": time.strftime("%Y-%m-%d", today),
        }.items():
            words = words.replace(f"<{blank}>", value)
        if name == "release":
            sources = {"heights": place.get("heights", UNNAMED), **({"years": years.source} if years else {})}
            records = [{"source": f"block:{slug}/{what}", **source} for what, source in sources.items()]
            for record in [*records, *([crowns] if crowns else [])]:
                words += "\n---\n" + json.dumps(record, ensure_ascii=False) + "\n"
        (given.recipes / f"{name}.yaml").write_text(words)
    size = (given.recipes / "ground.json").stat().st_size
    say(f"{len(styles)} styles, {len(buildings)} buildings, {size / 1e6:.1f} MB in {given.recipes}")


def source_of_crowns(folder, slug):
    """The source of the grid of crowns as a record of a recipe, or nothing where there is no such grid."""
    if not (folder / "chm.npz").exists():
        return None
    path = folder / "crowns.json"
    source = json.loads(path.read_text()) if path.exists() else {**UNNAMED, "title": "Heights of the crowns of trees"}
    return {"source": f"block:{slug}/crowns", **source}


def speaks_for_crowds(source):
    return {"source": source["source"], "sure": "worked out", "facts": ["crowds"]}


def renew_crowds(given, place, say):
    """
    Puts the crowds of the raw data into a ground that is there already, and their source into its release. All else stays
    as it is.
    """
    path = given.recipes / "ground.json"
    if not path.exists():
        raise SystemExit(f"There is no {path} yet. Leave out --only to gather the whole place first.")
    [ground] = json.loads(path.read_text())
    raw = Raw(given.raw, place, ground["across"])
    since = given.since if given.since is not None else int(place["summer"][:4])
    standing = [building for building in ground.get("buildings", []) if "end" not in building.get("life", {})]
    crowds = told(crowds_of(raw, standing, ground["layers"], since, REGIONS[place["kit"]]), say)
    evidence = ground.pop("evidence")
    for line in evidence:
        if {"layers", "buildings"} <= set(line.get("facts", [])) and "crowds" not in line["facts"]:
            line["facts"].append("crowds")
    crowns = source_of_crowns(given.raw, ground["of"].removeprefix("block:").split("/")[0])
    if crowns and speaks_for_crowds(crowns) not in evidence:
        evidence.append(speaks_for_crowds(crowns))
        release = given.recipes / "release.yaml"
        if release.exists() and f'"{crowns["source"]}"' not in release.read_text():
            with release.open("a") as words:
                words.write("\n---\n" + json.dumps(crowns, ensure_ascii=False) + "\n")
    path.write_text(f"[{ground_written({**ground, 'crowds': crowds, 'evidence': evidence})}]\n")
    say(f"{path.stat().st_size / 1e6:.1f} MB in {path}")


def told(crowds, say):
    """Says how many there are of each crowd, and hands them on."""
    for crowd in crowds:
        stand = sum(len(group.get("stand", [])) for group in crowd["groups"])
        say(f"{stand} {crowd['name']}" if stand else f"{len(crowd['groups'])} groups of {crowd['name']}")
    return crowds


def ground_written(ground):
    """
    The ground as JSON, with every row of heights, every shape, every building and every group of a crowd on a line of
    its own.
    """
    fields = []
    for name, value in ground.items():
        if name == "heights":
            fields.append(f'"heights":{written(value, ("rows",))}')
        elif name == "layers":
            fields.append('"layers":[\n' + ",\n".join(written(layer, ("shapes",)) for layer in value) + "\n]")
        elif name == "crowds":
            fields.append('"crowds":[\n' + ",\n".join(crowd_written(crowd) for crowd in value) + "\n]")
        elif name in ("styles", "buildings", "evidence"):
            fields.append(written({name: value}, (name,))[1:-1])
        else:
            fields.append(f"{json.dumps(name)}:{json.dumps(value)}")
    return "{" + ",\n".join(fields) + "}"


def crowd_written(crowd, most=100):
    """A crowd as JSON. What stands at places of its own is one long group, so that takes a line for so many of them."""
    groups = []
    for group in crowd["groups"]:
        if "stand" in group:
            stand = [json.dumps(one, separators=(",", ":")) for one in group["stand"]]
            rows = [",".join(stand[at : at + most]) for at in range(0, len(stand), most)]
            groups.append('{"stand":[\n' + ",\n".join(rows) + "\n]}")
        else:
            groups.append(json.dumps(group, separators=(",", ":")))
    told = json.dumps({**{name: value for name, value in crowd.items() if name != "groups"}, "groups": []})
    return told.removesuffix("]}") + "\n" + ",\n".join(groups) + "\n]}"


if __name__ == "__main__":
    main()
