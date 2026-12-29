"""
Turns open map data of a place into recipes: a file with its release, a file with a sun, a planet and the town, a file
with the ground of the town, one more for each square of that ground, with what covers it and what is built on it, and
one for its crowds.

    python tools/gather/gather.py <folder with the raw files> <folder for the recipes> --across 13000

The folder holds `place.json` with the name, the middle and the box of the place, tables of shapes in the form of
Overture Maps, and grids of heights and of light. In `place.json`, "heights" is the record of the source of the heights,
as a release holds it. It needs numpy, scipy, shapely, pyarrow and pillow.
For dates of individual buildings, add building-years.json as described in CONTRIBUTING.md and set --since.
A grid of the heights of crowns in chm.npz tells where the trees stand, and crowns.json beside it names its source. With
--only crowds, the trees, the cars, the lamps, the boats and the people of the place join the recipes that are in their
folder already.

A square needs nothing that was found in another one. So a place of any size takes no more memory than its largest
squares, and they are worked on side by side. Crowds go along streets and shores from one square into the next, so they
are laid out for the whole place at once.
"""

import argparse
import json
import multiprocessing
import os
import re
import sys
import tempfile
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np

from buildings import buildings_of, dated_in, with_ids
from crowds import crowds_of
from ground import LAYERS, airfields_of, floor_of, greenness_of, layers_of
from habits import REGIONS
from raw import Raw, Square
from years import read_years

TABLES = ("building", "building_part", "segment", "water", "land_use", "land", "infrastructure")
HERE = Path(__file__).resolve().parent

# In a wide picture, houses with no wider a gap between them than a yard are one solid. A street is wider than that.
CLUSTERS = {"gaps": 8, "up to": 30, "size": 9}
# What the parts are made of that Omnia draws on everything with them, such as the panes of all windows and the stems of all
# trees. Its kit has the list of their names.
PARTS = {
    "pane": "glass",
    "cloth": "cloth",
    "sail": "cloth",
    "skin": "skin",
    "hair": "hair",
    "leather": "leather",
    "tyre": "rubber",
    "hull": "glass-fibre",
    "rim": "stone",
    "unit": "steel",
    "tank": "wood",
    "bark": "wood",
    "timber": "wood",
    "paint": "steel",
    "leaf": "leaf",
    "roadway": "asphalt",
    "stonework": "granite",
    "beam": "steel",
}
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


class Work:
    """The work on one square after another, by whichever hand is free."""

    def __init__(self, raw, years, of, folder):
        self.raw, self.years, self.of, self.folder = raw, years, of, folder
        # These look at the whole place at once.
        self.greenness, self.rolled_on = greenness_of(raw), airfields_of(raw)

    def on(self, square):
        """Writes the recipe of a square, and answers with what the ground itself has to say of it."""
        styles, buildings, counts = buildings_of(square, self.raw.grid("ground"), REGIONS[self.raw.kit], self.years)
        shapes, left_out = layers_of(square, self.greenness, self.rolled_on, self.years)
        if buildings or shapes:
            layers = [{"name": name, "shapes": its} for name, its in shapes.items()]
            more = {"more ground": self.of, "layers": layers, "buildings": buildings}
            (self.folder / f"{square.name}.json").write_text(f"[{ground_written(more)}]\n")
        return styles, set(shapes), dated_in(square, self.years) if self.years else set(), counts, left_out


# What the hands work with. They come out of this program as it stands when they are called, so nothing is sent to them.
WORK = None


def one_square(number):
    return WORK.on(Square(WORK.raw, number))


def in_squares(work, hands, say):
    """Goes over every square, and gathers what they have in common: styles, layers, dated ids and some counts."""
    global WORK
    WORK, raw = work, work.raw
    # Every hand asks for these, so they are read before the hands are called.
    for name in ("ground", *(f"s2_{raw.summer}_{band}" for band in ("B02", "B03", "B04"))):
        raw.grid(name)
    # The squares with the most buildings go first, so that no hand is left with a long one at the end.
    homes = raw.homes["building"]
    many = np.bincount(homes[homes >= 0], minlength=raw.count**2)
    order = sorted((square.number for square in raw.squares()), key=lambda number: -many[number])
    say(f"{len(order)} squares")
    styles, laid, dated, counts, left_out, done = {}, set(), set(), Counter(), Counter(), 0
    with ProcessPoolExecutor(hands, multiprocessing.get_context("fork")) as crew:
        for its_styles, its_layers, its_ids, found, left in crew.map(one_square, order):
            styles |= its_styles
            laid |= its_layers
            dated |= its_ids
            counts.update(found)
            left_out.update(left)
            done += 1
            if done % 50 == 0:
                say(f"{done} squares, {counts['solids']} solids")
    if work.years:
        # A register may be larger than the cut. Make a missed join visible as well.
        counts["dated ids with no outline or part in this cut"] = len(work.years.intervals.keys() - dated)
    return styles, laid, counts, left_out


def main():
    ask = argparse.ArgumentParser(description="Turns open map data of a place into recipes.")
    ask.add_argument("raw", type=Path, help="the folder with place.json and the raw files")
    ask.add_argument("recipes", type=Path, help="the folder for the recipes")
    ask.add_argument("--across", type=float, default=13000, help="how wide the round ground is, in metres")
    ask.add_argument("--since", type=int, help="the year from which the town is shown; without it, that of the light")
    ask.add_argument("--apart", type=float, default=15, help="how far one height lies from the next, in metres")
    ask.add_argument("--square", type=float, default=2000, help="how wide a square is that one file tells, in metres")
    ask.add_argument("--hands", type=int, default=os.cpu_count(), help="how many squares are worked on at once")
    ask.add_argument("--without", choices=["crowds"], help="leave this out")
    ask.add_argument("--only", choices=["crowds"], help="renew only this in the recipes that are there already")
    given = ask.parse_args()
    began = time.time()

    def say(*words):
        print(f"[{time.time() - began:5.1f} s]", *words, flush=True)

    place = json.loads((given.raw / "place.json").read_text())
    today = time.gmtime()
    since = given.since if given.since is not None else int(place["summer"][:4])
    # The release ends at midnight UTC. Day 184 is the first midnight at or after midyear.
    years = read_years(given.raw, since, today.tm_year - (today.tm_yday < 184))
    if not given.only:
        whole_place(given, place, since, years, today, say)
    if not given.without:
        crowds_alone(given, place, since, years, say)
    files = [given.recipes / "ground.json", *(given.recipes / "ground").glob("*.json")]
    size = sum(path.stat().st_size for path in files)
    say(f"{size / 1e6:.1f} MB in {len(files)} files of {given.recipes}")


def whole_place(given, place, since, years, today, say):
    """Writes the recipes of a place, all but its crowds."""
    slug = re.sub(r"[^a-z0-9]+", "-", place["name"].lower()).strip("-")
    of = f"block:{slug}/town"
    folder = given.recipes / "ground"
    folder.mkdir(parents=True, exist_ok=True)
    # The squares of an earlier run can have been others.
    for path in folder.glob("*.json"):
        path.unlink()
    with tempfile.TemporaryDirectory() as scratch:
        raw = Raw(given.raw, place, given.across, Path(scratch), given.square)
        raw.open(*TABLES)
        say(", ".join(f"{len(raw.tables[name])} {name}" for name in TABLES))
        if years:
            with_ids(raw)
        rows = heights_of(raw.grid("ground"), given.across, given.apart)
        say("heights", rows.shape)
        work = Work(raw, years, of, folder)
        styles, laid, counts, left_out = in_squares(work, given.hands, say)
    for what, count in counts.items():
        say(f"{count} {what}")
    say("left out:", ", ".join(f"{count} {what}" for what, count in left_out.items()))
    ground = {
        "part": "ground",
        "of": of,
        "across": given.across,
        "detail": 1,
        "heights": {"apart": given.apart, "rows": rows.tolist()},
        "layers": [
            {"name": name, "look": look, "material": material}
            | ({"shapes": [floor_of(raw.circle())]} if name == "floor" else {})
            for name, (look, material) in LAYERS.items()
            if name in laid or name == "floor"
        ],
        "styles": [styles[name] for name in sorted(styles)],
        "parts": [{"name": name, "material": material} for name, material in PARTS.items()],
        "clusters": CLUSTERS,
        "evidence": [
            {"source": f"block:{slug}/heights", "sure": "worked out"},
            {"source": f"block:{slug}/map", "sure": "worked out", "facts": ["layers", "buildings"]},
            {"source": f"block:{slug}/light", "sure": "worked out", "facts": ["layers", "buildings"]},
        ],
    }
    if years:
        ground["evidence"].append({"source": f"block:{slug}/years", "sure": "worked out", "facts": ["buildings"]})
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
            for what, source in sources.items():
                record = {"source": f"block:{slug}/{what}", **source}
                words += "\n---\n" + json.dumps(record, ensure_ascii=False) + "\n"
        (given.recipes / f"{name}.yaml").write_text(words)
    say(f"{len(styles)} styles")


def source_of_crowns(folder, slug):
    """The source of the grid of crowns as a record of a recipe, or nothing where there is no such grid."""
    if not (folder / "chm.npz").exists():
        return None
    path = folder / "crowns.json"
    source = json.loads(path.read_text()) if path.exists() else {**UNNAMED, "title": "Heights of the crowns of trees"}
    return {"source": f"block:{slug}/crowns", **source}


def crowds_alone(given, place, since, years, say):
    """
    Puts the crowds of the raw data beside a ground that is there already, and their source into its release. All else
    stays as it is.
    """
    path = given.recipes / "ground.json"
    if not path.exists():
        raise SystemExit(f"There is no {path} yet. Leave out --only to gather the whole place first.")
    [ground] = json.loads(path.read_text())
    its_crowds = given.recipes / "ground" / "crowds.json"
    more = [json.loads(one.read_text())[0] for one in sorted(its_crowds.parent.glob("*.json")) if one != its_crowds]
    shapes = {layer["name"]: [*layer.get("shapes", [])] for layer in ground["layers"]}
    for recipe in more:
        for layer in recipe["layers"]:
            shapes[layer["name"]] += layer["shapes"]
    buildings = [building for recipe in [ground, *more] for building in recipe.get("buildings", [])]
    # The streets are the streets of today. A vanished house does not keep a tree from its place.
    standing = [building for building in buildings if "end" not in building.get("life", {})]
    layers = [{"name": name, "shapes": its} for name, its in shapes.items()]
    with tempfile.TemporaryDirectory() as scratch:
        raw = Raw(given.raw, place, ground["across"], Path(scratch), given.square)
        raw.open(*TABLES)
        crowds = told(crowds_of(raw, standing, layers, years, since, REGIONS[place["kit"]]), say)
    evidence = ground.pop("evidence")
    ground.pop("crowds", None)
    if crowds:
        groups = [{"name": crowd["name"], "groups": crowd["groups"]} for crowd in crowds]
        its_crowds.parent.mkdir(exist_ok=True)
        its_crowds.write_text(f"[{ground_written({'more ground': ground['of'], 'crowds': groups})}]\n")
        ground["crowds"] = [{key: value for key, value in crowd.items() if key != "groups"} for crowd in crowds]
        for line in evidence:
            if {"layers", "buildings"} <= set(line.get("facts", [])) and "crowds" not in line["facts"]:
                line["facts"].append("crowds")
        crowns = source_of_crowns(given.raw, ground["of"].removeprefix("block:").split("/")[0])
        if crowns:
            speaks = {"source": crowns["source"], "sure": "worked out", "facts": ["crowds"]}
            evidence += [speaks] if speaks not in evidence else []
            release = given.recipes / "release.yaml"
            if release.exists() and f'"{crowns["source"]}"' not in release.read_text():
                with release.open("a") as words:
                    words.write("\n---\n" + json.dumps(crowns, ensure_ascii=False) + "\n")
    else:
        its_crowds.unlink(missing_ok=True)
    path.write_text(f"[{ground_written({**ground, 'evidence': evidence})}]\n")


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
        elif name == "crowds" and all("groups" in crowd for crowd in value):
            fields.append('"crowds":[\n' + ",\n".join(crowd_written(crowd) for crowd in value) + "\n]")
        elif name in ("styles", "buildings", "parts", "evidence"):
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
