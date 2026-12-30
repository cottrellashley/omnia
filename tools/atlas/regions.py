"""Tie each Atlas region to the existing dated settlement table by identity and location."""

from pathlib import Path
import csv
import json
import math
import re
import unicodedata
import subprocess

root = Path(__file__).resolve().parents[2]
cosmos = root / "content/cosmos"
years = list(map(int, re.findall(r"-?\d+", (cosmos / "known-ground.yaml").read_text().split("  years:")[1].split("]")[0])))
towns = list(csv.reader((cosmos / "known/towns.csv").open()))[1:]
rows = list(csv.DictReader((root / "tools/gather/atlas_cities.tsv").open(), delimiter="\t"))
result = {}

def fold(name):
    return re.sub("[^a-z0-9]", "",unicodedata.normalize("NFD", name.casefold()))

def distance(record):
    return 111200 * math.hypot((float(record[1])-lon)*math.cos(math.radians(lat)),float(record[2])-lat)

for item in rows:
    key = item["id"]
    module = json.loads((cosmos / "places/cities" / key / "centre.module.json").read_text())["parts"][0]["data"]
    lon, lat = module["centre"]
    if item["site_lon"]:
        lon,lat=float(item["site_lon"]),float(item["site_lat"])
    near = sorted([r for r in towns if abs(float(r[2])-lat)<.3 and distance(r)<25000],key=distance)
    names = [fold(key),fold(item['name'].split(' approaches')[0].split(' visitor')[0])]
    record = next((r for r in near if fold(r[0].split(';')[0]) in names),near[0] if near else None)
    entry = {"ground": [lon,lat], "palette":item["palette"],"motor":int(item["motors"])}
    if record:
        name, x, y, first, end, start, series = record
        start=int(start)
        frame=list(zip(years[years.index(start):],map(int,series.split())))
        origin=int(first or start)
        frame=[(year,metres) for year,metres in frame if origin<=year and (not end or year<int(end))]
        if not frame or frame[0][0]>origin:
            frame.insert(0,(origin, min(160,frame[0][1]) if frame else 150))
        if end:
            frame.append((int(end),0))
        entry.update(source=name, ground=[float(x),float(y)],years=frame)
    else:
        entry.update(source="Illustrative growth", years=[[int(item['start']),100],[2026,2800]])
    # The regional point in the town catalogue is 21 km south of the Creek.
    if key == "dubai":
        entry["coverage"] = [entry["ground"]]
        entry["ground"] = module["centre"]
    if key == "yellowknife":
        entry["years"][0] = (1934, 100)
    if key == "pompeii":
        # Preserve the last recorded reach until the eruption year.
        entry["years"][-1:] = [(78, entry["years"][-2][1]), (79, 0)]
    result[key]=entry
    print(key,entry['source'],entry['ground'],entry['years'][0],entry['years'][-1])

(root / "apps/omnia/metro/regions.json").write_text(json.dumps(result,ensure_ascii=False,sort_keys=True))

subprocess.run([root / "node_modules/.bin/biome","format","--write","apps/omnia/metro/regions.json"],cwd=root,check=True)
