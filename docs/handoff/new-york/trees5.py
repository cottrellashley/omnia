"""The trees of a whole gathered city, block by block, side by side. usage: trees5.py <raw> <recipes> <crowns> <out.npy> <workers>"""
import glob, json, multiprocessing, os, sys, tempfile, time
from pathlib import Path
import numpy as np, shapely
from scipy import ndimage
sys.path.insert(0, '/home/user/wt/pack/tools/gather')
import crowds as C
from raw import Raw, outlines
from plane import Grid
raw_folder, recipes, crowns, out, workers = sys.argv[1:]
began = time.time()
say = lambda *w: print(f'[{time.time() - began:6.1f} s]', *w, flush=True)
place = json.loads(Path(raw_folder, 'place.json').read_text())
[ground] = json.loads(Path(recipes, 'ground.json').read_text())
held, roofs = {}, []
for l in ground['layers']: held[l['name']] = [*l.get('shapes', [])]
for f in sorted(glob.glob(recipes + '/ground/*-*.json')):
    if 'crowds' in f: continue
    r = json.loads(Path(f).read_text())[0]
    for l in r['layers']:
        if l['name'] in ('carriageways', 'bridges', 'water', 'pools', 'piers'): held.setdefault(l['name'], []).extend(s for s in l['shapes'] if 'end' not in s.get('life', {}))
    b = [b for b in r['buildings'] if 'end' not in b.get('life', {})]
    its = outlines(b)
    for at, one in enumerate(b):
        if one.get('yards'): its[at] = shapely.Polygon(one['outline'], one['yards'])
    roofs.append(its)
roofs = np.concatenate(roofs)
roads = C.covered(held['carriageways'] + [s for s in held.get('bridges', []) if s.get('width', 0) > 6])
wets, piers = C.covered(held['water'] + held.get('pools', [])), C.covered(held.get('piers', []))
roof_tree, road_tree, wet_tree, pier_tree = map(shapely.STRtree, (roofs, roads, wets, piers))
say(len(roofs), 'roofs', len(roads), 'roads', len(wets), 'waters', len(piers), 'piers')
with tempfile.TemporaryDirectory(dir='/tmp/ny') as scratch:
    raw = Raw(Path(raw_folder), place, ground['across'], Path(scratch), 2000)
    raw.open('land')
    known, its = raw.table('land', 'class')
known = shapely.get_coordinates(known[(C.words(its['class']) == 'tree') & (shapely.get_dimensions(known) == 0)])
say(len(known), 'trees on the map')
def block(f):
    r, c = (int(x) for x in os.path.basename(f)[:-4].split('-'))
    w, s = -30000 + 4000 * c, -30000 + 4000 * r
    box = shapely.box(w - 40, s - 40, w + 4040, s + 4040)
    near = lambda tree: shapely.union_all(shapely.clip_by_rect(tree.geometries[tree.query(box)], *box.bounds))
    values = np.load(f)
    grid = Grid(values, 1, w - 16, s + 4016)
    its_roofs = roofs[roof_tree.query(box)]
    wet, its_roads = shapely.difference(near(wet_tree), near(pier_tree)), near(road_tree)
    shapely.prepare([wet, its_roads])
    places, high = np.zeros((0, 2)), np.zeros(0)
    if values.any():
        bare = ndimage.binary_dilation(C.under(grid, its_roofs) if len(its_roofs) else np.zeros(values.shape, bool))
        if not wet.is_empty: bare |= C.under(grid, [wet])
        places, high = C.tops(grid, bare)
        who = C.marks(places)
        places = places + 0.8 * (np.stack([C.chance(who, 2), C.chance(who, 3)], 1) - 0.5)
    of_map = known[(np.abs(known[:, 0] - w - 2000) < 2016) & (np.abs(known[:, 1] - s - 2000) < 2016)]
    its_high = 5 + 4 * C.chance(C.marks(of_map), 1)
    is_new = C.nearest(places, of_map) > C.SAME_TREE
    places, high = np.concatenate([places, of_map[is_new]]), np.concatenate([high, its_high[is_new]])
    if len(places):
        places, stays = C.beside(its_roads, np.round(places, 1))
        stays &= (np.hypot(*places.T) < raw.reach) & ~shapely.contains_xy(wet, places)
        if len(its_roofs): stays[shapely.STRtree(its_roofs).query(shapely.points(places), predicate='intersects')[0]] = False
        places, high = places[stays], high[stays]
    if not len(places): return f, np.zeros((0, 4))
    wide, high = C.widths(places, high)
    mine = (places[:, 0] >= w) & (places[:, 0] < w + 4000) & (places[:, 1] >= s) & (places[:, 1] < s + 4000)
    return f, np.column_stack([places, high, wide])[mine]
stands = []
with multiprocessing.get_context('fork').Pool(int(workers)) as pool:
    for at, (f, its) in enumerate(pool.imap_unordered(block, sorted(glob.glob(crowns + '/*.npy')))):
        stands.append((f, its))
        if at % 20 == 0: say(at, os.path.basename(f), len(its))
stands = np.concatenate([its for _, its in sorted(stands, key=lambda one: one[0])])
np.save(out, np.round(stands, 1))
say(len(stands), 'trees')
