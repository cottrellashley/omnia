"""Gives every group of the crowds the year in which it begins, and writes them as files of "more ground".
usage: crowds_lives.py <recipe folder> <when-town.npz> <the ground's first year> <crowds.json…> <trees.npy>"""
import glob, json, sys
from pathlib import Path
import numpy as np, shapely
recipes, when, first, *found = sys.argv[1:]
recipes, first = Path(recipes), int(first)
grid = np.load(when)
SINCE = {'trees': 1870, 'ferries': 1840, 'great ferries': 1905, 'tugs': 1850, 'barges': 1850, 'yachts': 1950, 'sails': first, 'cars': 1912, 'parked cars': 1920, 'lamps': 1830, 'people': first}
AFLOAT = {'ferries', 'great ferries', 'tugs', 'barges', 'yachts', 'sails'}
SQUARE, STEP, MOST = 128, 10, 30_000_000
def years_at(places):
    """When each place became town, and 0 where it never did."""
    town, side = grid['town'], int(grid['town_metres'])
    c = ((places[:, 0] - int(grid['west'])) // side).astype(int); r = ((places[:, 1] - int(grid['south'])) // side).astype(int)
    inside = (r >= 0) & (c >= 0) & (r < town.shape[0]) & (c < town.shape[1])
    years = np.zeros(len(places), int); years[inside] = town[r[inside], c[inside]]
    years[years == 9999] = 0
    return years
def later(since, year): return max(since, first, int(year))
def lasting(year): return {} if year <= first else {'life': {'start': str(year)}}
crowds = []
for f in found:
    if not f.endswith('.json'): continue
    for crowd in json.loads(Path(f).read_text()):
        since, groups = SINCE[crowd['name']], crowd['groups']
        if crowd['name'] in AFLOAT: years = np.zeros(len(groups), int)
        else:
            lines = [shapely.LineString(g['along']) for g in groups]
            # A street came when half of the places along it were town.
            at = np.stack([years_at(shapely.get_coordinates(shapely.line_interpolate_point(lines, share, normalized=True))) for share in (0.1, 0.3, 0.5, 0.7, 0.9)])
            years = np.median(at, 0)
        for group, year in zip(groups, years): group.update(lasting(later(since, year)))
        crowds.append(crowd)
[tree_file] = [f for f in found if f.endswith('.npy')]
trees = np.load(tree_file)
woods = []
for f in glob.glob(str(recipes / 'ground' / '*.json')):
    if 'crowds' in f: continue
    for layer in json.loads(Path(f).read_text())[0].get('layers', []):
        if layer['name'] == 'wood': woods += [shapely.Polygon(s['outline']) for s in layer['shapes'] if 'outline' in s and 'end' not in s.get('life', {})]
square = np.floor(trees[:, :2] / SQUARE).astype(int)
which, whose = np.unique(square, axis=0, return_inverse=True); whose = whose.ravel()
town = years_at(trees[:, :2])
in_wood = np.zeros(len(trees), bool)
if woods: in_wood[shapely.STRtree(shapely.make_valid(np.array(woods, dtype=object))).query(shapely.points(trees[:, :2]), predicate='intersects')[0]] = True
order = np.argsort(whose, kind='stable'); starts = np.flatnonzero(np.r_[True, np.diff(whose[order]) != 0]); ends = np.r_[starts[1:], len(order)]
stands = {}
for s, e in zip(starts, ends):
    its = order[s:e]
    # All trees of one square come together, or the pages would hold crumbs. Those of a wood that never became town were always there.
    is_wild = (town[its] == 0).mean() > 0.5 and in_wood[its].mean() > 0.5
    known = town[its][town[its] > 0]
    year = first if is_wild else later(SINCE['trees'], np.ceil(np.median(known) / STEP) * STEP if len(known) else 0)
    stands.setdefault(year, []).append(its)
groups = []
for year, sets in sorted(stands.items()):
    its = np.concatenate(sets)
    # In lines of no more than 5,000, squares by squares.
    pieces = [its[i:i + 5000] for i in range(0, len(its), 5000)]
    for one in pieces: groups.append({'stand': (np.round(trees[one], 1) + 0.0).tolist(), **lasting(year)})
crowds.insert(0, {'name': 'trees', 'look': 'broadleaf', 'material': 'wood', 'groups': groups})
MATERIAL = {'trees': 'wood', 'ferries': 'steel', 'great ferries': 'steel', 'tugs': 'steel', 'barges': 'steel', 'cars': 'steel', 'parked cars': 'steel', 'lamps': 'steel'}
[ground] = json.loads((recipes / 'ground.json').read_text())
for old in glob.glob(str(recipes / 'ground' / 'crowds*.json')): Path(old).unlink()
ground['crowds'] = [{'name': c['name'], 'look': c['look'], **({'material': MATERIAL[c['name']]} if c['name'] in MATERIAL else {})} for c in crowds]
files, room = [{}], MOST
for crowd in crowds:
    for group in crowd['groups']:
        text = json.dumps(group, separators=(',', ':'))
        if len(text) > room: files.append({}); room = MOST
        files[-1].setdefault(crowd['name'], []).append(text); room -= len(text)
for at, held in enumerate(files):
    told = ',\n'.join('{"name":"%s","groups":[\n%s\n]}' % (name, ',\n'.join(groups)) for name, groups in held.items())
    (recipes / 'ground' / f'crowds-{at + 1:02d}.json').write_text('[{"more ground":"%s","crowds":[\n%s\n]}]\n' % (ground['of'], told))
for line in ground.get('evidence', []):
    if {'layers', 'buildings'} <= set(line.get('facts', [])) and 'crowds' not in line['facts']: line['facts'].append('crowds')
ground['evidence'] = [*[l for l in ground.get('evidence', []) if l.get('source') != 'block:new-york/crowns'], {'source': 'block:new-york/crowns', 'sure': 'worked out', 'facts': ['crowds']}]
(recipes / 'ground.json').write_text(json.dumps([ground], separators=(',', ':')) + '\n')
print(len(files), 'files', {c['name']: len(c['groups']) for c in crowds}, len(trees), 'trees', {y: sum(len(i) for i in s) for y, s in sorted(stands.items())})
