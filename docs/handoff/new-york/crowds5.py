"""The crowds of today for a whole gathered city, one sort after another. usage: crowds5.py <raw> <recipes> <crowns or -> <out.json> <sorts…>"""
import glob, json, sys, tempfile, time
from pathlib import Path
import numpy as np, shapely
sys.path.insert(0, '/home/user/wt/pack/tools/gather')
import crowds as C
from raw import Raw
from plane import Grid
from gather import TABLES
raw_folder, recipes, crowns, out, *sorts = sys.argv[1:]
began = time.time()
say = lambda *w: print(f'[{time.time() - began:6.1f} s]', *w, flush=True)
place = json.loads(Path(raw_folder, 'place.json').read_text())
[ground] = json.loads(Path(recipes, 'ground.json').read_text())
shapes = {l['name']: [*l.get('shapes', [])] for l in ground['layers']}
buildings = []
KEEP = {'pavements', 'carriageways', 'bridges', 'water', 'pools', 'piers'}
for f in sorted(glob.glob(recipes + '/ground/*-*.json')):
    r = json.loads(Path(f).read_text())[0]
    for l in r['layers']:
        if l['name'] in KEEP: shapes.setdefault(l['name'], []).extend(l['shapes'])
    buildings += [{'outline': b['outline'], 'height': b['height'], **({'yards': b['yards']} if b.get('yards') else {}), **({'from': b['from']} if b.get('from') else {})} for b in r['buildings'] if 'end' not in b.get('life', {})]
layers = [{'name': n, 'shapes': s} for n, s in shapes.items()]
say(len(buildings), 'buildings', {n: len(s) for n, s in shapes.items()})
with tempfile.TemporaryDirectory(dir='/tmp/ny') as scratch:
    raw = Raw(Path(raw_folder), place, ground['across'], Path(scratch), 2000)
    raw.open(*TABLES)
    say('tables')
    town = C.Town(raw, buildings, layers)
    say('town')
    found = []
    if 'boats' in sorts:
        found += C.boats(town); say('boats')
    if 'streets' in sorts:
        traffic = C.Traffic(town, None); say('traffic', len(traffic.streets), len(traffic.lines))
        for make in (C.cars, C.parked_cars, C.lamps):
            found.append(make(traffic)); say(found[-1]['name'], len(found[-1]['groups']))
        found.append(C.people(town, traffic)); say('people', len(found[-1]['groups']))
    if 'trees' in sorts:
        import os
        class Block:
            """What the trees of one block see of the city."""
            def __init__(self, path, north, east):
                self.folder = Path(path); self.reach = raw.reach; self.at = (north, east)
        known, held = raw.table('land', 'class')
        known = shapely.get_coordinates(known[(C.words(held['class']) == 'tree') & (shapely.get_dimensions(known) == 0)])
        say(len(known), 'trees on the map')
        roofs, wet = town.roofs, town.wet
        tree = shapely.STRtree(roofs); road_parts = shapely.get_parts(town.roads); road_tree = shapely.STRtree(road_parts)
        wet_parts = C.polygons([wet])[0]; wet_tree = shapely.STRtree(wet_parts)
        stands = []
        for f in sorted(glob.glob(crowns + '/*.npy')):
            r, c = (int(x) for x in os.path.basename(f)[:-4].split('-'))
            w, s = -30000 + 4000 * c, -30000 + 4000 * r
            box = shapely.box(w - 16, s - 16, w + 4016, s + 4016)
            values = np.load(f)
            grid = Grid(values, 1, w - 16, s + 4016)
            its_roofs = roofs[tree.query(box)]
            its_wet = shapely.intersection(wet_parts[wet_tree.query(box, predicate='intersects')], box)
            its_roads = shapely.union_all(road_parts[road_tree.query(shapely.box(w - 40, s - 40, w + 4040, s + 4040))]); shapely.prepare(its_roads)
            wet_here = shapely.union_all(its_wet); shapely.prepare(wet_here)
            from scipy import ndimage
            places, high = np.zeros((0, 2)), np.zeros(0)
            if values.any():
                bare = ndimage.binary_dilation(C.under(grid, its_roofs) if len(its_roofs) else np.zeros(values.shape, bool))
                if len(its_wet): bare |= C.under(grid, its_wet)
                places, high = C.tops(grid, bare)
                who = C.marks(places)
                places = places + 0.8 * (np.stack([C.chance(who, 2), C.chance(who, 3)], 1) - 0.5)
            near = known[(np.abs(known[:, 0] - w - 2000) < 2016) & (np.abs(known[:, 1] - s - 2000) < 2016)]
            its_high = 5 + 4 * C.chance(C.marks(near), 1)
            is_new = C.nearest(places, near) > C.SAME_TREE
            places, high = np.concatenate([places, near[is_new]]), np.concatenate([high, its_high[is_new]])
            if not len(places): continue
            places, stays = C.beside(its_roads, np.round(places, 1))
            stays &= (np.hypot(*places.T) < raw.reach) & ~shapely.contains_xy(wet_here, places)
            if len(its_roofs): stays[shapely.STRtree(its_roofs).query(shapely.points(places), predicate='intersects')[0]] = False
            places, high = places[stays], high[stays]
            if not len(places): continue
            wide, high = C.widths(places, high)
            mine = (places[:, 0] >= w) & (places[:, 0] < w + 4000) & (places[:, 1] >= s) & (places[:, 1] < s + 4000)
            stands.append(np.column_stack([places, high, wide])[mine])
            say(f, len(stands[-1]), int(mine.sum()))
        all_of_them = np.concatenate(stands)
        say(len(all_of_them), 'trees')
        np.save(out + '.trees.npy', np.round(all_of_them, 1))
    if found: Path(out).write_text(json.dumps(found))
say('done')
