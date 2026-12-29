"""The boats of a whole gathered city. usage: boats5.py <raw> <recipes> <out.json>"""
import glob, json, sys, tempfile, time
from pathlib import Path
import numpy as np, shapely
sys.path.insert(0, '/home/user/wt/pack/tools/gather')
import crowds as C
from raw import Raw
raw_folder, recipes, out = sys.argv[1:]
began = time.time()
say = lambda *w: print(f'[{time.time() - began:6.1f} s]', *w, flush=True)
place = json.loads(Path(raw_folder, 'place.json').read_text())
[ground] = json.loads(Path(recipes, 'ground.json').read_text())
held = {l['name']: [*l.get('shapes', [])] for l in ground['layers']}
for f in sorted(glob.glob(recipes + '/ground/*-*.json')):
    if 'crowds' in f: continue
    for l in json.loads(Path(f).read_text())[0]['layers']:
        if l['name'] in ('water', 'piers', 'bridges'): held.setdefault(l['name'], []).extend(s for s in l['shapes'] if 'end' not in s.get('life', {}))
wet = shapely.make_valid(shapely.union_all(C.covered(held['water']), grid_size=0.05))
piers = shapely.union_all(C.covered(held.get('piers', [])))
wet = shapely.difference(wet, piers)
say('water', round(wet.area / 1e6, 1), 'km2', shapely.get_num_geometries(wet))
class Harbour(C.Town):
    def __init__(self, raw): self.raw, self.wet, self.houses = raw, wet, np.array([], dtype=object)
    def open_water(self):
        # Houses on piers stand inside of the piers, which are no water.
        return shapely.buffer(shapely.simplify(shapely.intersection(self.wet, self.raw.circle()), 0.5), -C.SHORE)
with tempfile.TemporaryDirectory(dir='/tmp/ny') as scratch:
    raw = Raw(Path(raw_folder), place, ground['across'], Path(scratch), 2000)
    raw.open('segment', 'infrastructure')
    say('tables')
    found = C.boats(Harbour(raw))
Path(out).write_text(json.dumps(found))
say({c['name']: (len(c['groups']), round(sum(shapely.LineString(g['along']).length for g in c['groups']) / 1000)) for c in found})
