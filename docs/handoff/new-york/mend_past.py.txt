"""
Mends the past of New York in its finished recipe: mend_past.py <folder with ground/> <folder to write what changed into>

1. No house has a sort that was built only long after. The rule gave some plots the sort of a later house, so that office
   towers of ten floors stood in 1770. Such a house gets a sort of its own time on the same plot. If it lives on well into
   the time of its sort, the later house follows on the earlier one.
2. No house begins on ground that is still water. It begins once that is dry, or not at all.
3. No tree stands in water, and none in a house. The trees come from a map of today. Some of today's ground was river until
   lately, and where a tree stands today there often was a house. Such a tree begins once its place is free.
4. Two large houses of today, whose years cannot be right, get the middle of the years of their neighbours.

It writes only the files in which something changed, in the same compact form, and tells how much that was.
"""
import collections, glob, json, math, os, sys
from multiprocessing import Pool
import numpy as np
import shapely
from shapely.geometry import LineString, Polygon

SOURCE, TARGET = sys.argv[1], sys.argv[2]
NEVER = 1e9

def year(value, otherwise):
    if value is None: return otherwise
    if isinstance(value, dict): return year(value.get('best', value.get('from')), otherwise)
    text = str(value)
    return float(text) if text[0] == '-' or '-' not in text else float(text.split('-')[0]) + (float(text.split('-')[1]) - 1) / 12

def years(thing):
    life = thing.get('life') or {}
    return year(life.get('start'), -NEVER), year(life.get('end'), NEVER)

def by_chance(x, y, sort):
    """A number from 0 to 1 that a place has by chance, always the same."""
    mixed = (int(round(x * 32)) * 73856093) ^ (int(round(y * 32)) * 19349663) ^ (sort * 83492791)
    mixed = (mixed ^ (mixed >> 13)) * 1274126177 & 0xffffffff
    return ((mixed ^ (mixed >> 16)) & 0xffffff) / 0x1000000

# The sorts of houses that the rule knows, each with the years in which it was built, as its kit has them.
BUILT = {
    'wooden house - gable to the street': (0, 1690), 'brick house - stepped gable': (1630, 1720),
    'colonial town house': (1690, 1790), 'small wooden house': (1690, 1866), 'row house with a sloping roof': (1785, 1845),
    'row house with a flat roof': (1838, 1905), 'tenement': (1855, 1916),
    'store and loft - iron or stone front': (1830, 1905), 'office house with a lift': (1876, 1930), 'brick flats': (1905, 1950),
}
# How each is drawn: its style, its floors and how high one is, how deep it goes at most, its walls and its roofs.
DRAWN = {
    'wooden house - gable to the street': ('wooden house - gable to the street - shingles', (1, 2), 2.7, 12, ('#8d7a60', '#a08a6c', '#7b6a55', '#b09a78', '#94806a'), ('#8f8060', '#7d7058', '#978866', '#86785c')),
    'brick house - stepped gable': ('brick house - stepped gable - tiles', (2, 3), 2.9, 14, ('#a5614a', '#b87a55', '#c09a62'), ('#9a5a42', '#a56a4c', '#6a6058')),
    'colonial town house': ('colonial town house - shingles', (2, 3), 2.9, 12, ('#a5614a', '#b9a88c', '#c8bda5', '#9c6650', '#8f8472'), ('#6d6357', '#5f574e', '#776c5e')),
    'small wooden house': ('small wooden house - shingles', (2, 2), 2.7, 11, ('#d9d4c9', '#c7bba6', '#b8a58d', '#a8b0ae', '#e2ddd2'), ('#6d6357', '#5a5048', '#776c5e')),
    'row house with a sloping roof': ('row house with a sloping roof - shingles', (3, 4), 3.0, 13.5, ('#a4533c', '#9c5a45', '#8a5443', '#b36a50'), ('#565a5e', '#4e4a47', '#5f5c58')),
    'row house with a flat roof': ('row house with a flat roof - gravel rim alone', (4, 5), 3.3, 20, ('#8a5443', '#74544a', '#9c6650', '#7c4a3b', '#8d7263', '#6e4336'), ('#76726c', '#64625f', '#8b8880', '#7f7b74')),
    'store and loft - iron or stone front': ('store and loft - iron or stone front - gravel rim alone', (4, 6), 3.8, 46, ('#cfc4ae', '#d8cfbd', '#b9ad97', '#a4705a', '#c4b9a8', '#93614c'), ('#76726c', '#8b8880', '#64625f')),
    'tenement': ('tenement - gravel no machines', (5, 6), 3.05, 30, ('#9c6650', '#a97a60', '#8a5443', '#b9967c', '#7c4a3b'), ('#76726c', '#64625f', '#8b8880', '#9f968a')),
}
SLOPES = {'colonial town house', 'small wooden house', 'row house with a sloping roof', 'wooden house - gable to the street', 'brick house - stepped gable'}
GABLES_TO_THE_STREET = {'wooden house - gable to the street', 'brick house - stepped gable'}
PITCH = 0.84
"""How high a roof rises for each metre of half its depth, as the rule has it everywhere."""
GRACE = 8
"""So many years before its time a sort may begin. The years of the rule are not more exact than that."""

def sort_of(style):
    return next((name for name in BUILT if (style or '').startswith(name)), None)

def built_in(when, was, chance):
    """The sort of house that was built in a year on a plot that has this sort later."""
    trades = was in ('store and loft - iron or stone front', 'office house with a lift')
    if when < 1690: return 'brick house - stepped gable' if when >= 1640 and chance < 0.45 else 'wooden house - gable to the street'
    if when < 1787: return 'colonial town house'
    if when < 1832: return 'row house with a sloping roof'
    if trades: return 'store and loft - iron or stone front'
    if when < 1851: return 'row house with a flat roof'
    return 'tenement'

def rebuilt(house, sort, start, end):
    """A house of another sort on the same plot, for these years. Its front stays where it is."""
    style, floors, floor, deepest, walls, roofs = DRAWN[sort]
    outline = [list(point) for point in house['outline']]
    x, y = outline[0]
    pick = lambda values, at: values[min(int(by_chance(x, y, at) * len(values)), len(values) - 1)]
    many = floors[0] + min(int(by_chance(x, y, 3) * (floors[1] - floors[0] + 1)), floors[1] - floors[0])
    front = math.dist(outline[0], outline[1])
    deep = math.dist(outline[1], outline[2])
    if len(outline) == 4 and deep > deepest:
        deep = deepest * (0.85 + 0.15 * by_chance(x, y, 4))
        for back, before in ((2, 1), (3, 0)):
            share = min(1, deep / max(math.dist(outline[before], outline[back]), 0.01))
            outline[back] = [round(outline[before][k] + share * (outline[back][k] - outline[before][k]), 5) for k in (0, 1)]
    one = {'style': style, 'outline': outline, 'height': round(many * floor + 0.6, 2), 'wall colour': pick(walls, 5), 'roof colour': pick(roofs, 6)}
    if sort in SLOPES:
        # A ridge goes along the street, but for the old houses that turn their gable to it, and for a plot far deeper than wide.
        across = sort in GABLES_TO_THE_STREET and front <= 9 or front < 0.6 * deep
        toward = (outline[2], outline[1]) if across else (outline[1], outline[0])
        one['roof height'] = round(PITCH * (front if across else deep) / 2, 2)
        one['along'] = float(round(math.degrees(math.atan2(toward[0][0] - toward[1][0], toward[0][1] - toward[1][1])) % 360))
    one['life'] = {'start': told(start), **({'end': end} if end is not None else {})}
    one['sure'] = house.get('sure', 'example')
    return one

def told(best):
    best = int(round(best))
    return {'from': best - 10, 'to': best + 10, 'best': best}

def shapes_in(path):
    water, piers = [], []
    for part in json.load(open(path)):
        for layer in part.get('layers', []):
            if layer['name'] not in ('water', 'piers', 'bridges'): continue
            for shape in layer['shapes']:
                area = Polygon(shape['outline']).buffer(0) if 'outline' in shape else LineString(shape['along']).buffer(shape['width'] / 2)
                (water if layer['name'] == 'water' else piers).append((area.wkb, *years(shape)))
    return water, piers

class Areas:
    def __init__(self, rows):
        self.shapes = shapely.from_wkb([row[0] for row in rows])
        self.starts = np.array([row[1] for row in rows]); self.ends = np.array([row[2] for row in rows])
        self.tree = shapely.STRtree(self.shapes)

    def over(self, area):
        """The years of each of them that hides more than a seventh of this area."""
        found = self.tree.query(area, predicate='intersects')
        size = max(area.area, 0.01)
        return [(self.starts[at], self.ends[at]) for at in found if shapely.intersection(self.shapes[at], area).area > size / 7]

WATER = PIERS = None
def begin(water, piers):
    global WATER, PIERS
    WATER, PIERS = Areas(water), Areas(piers)

def dry_from(area, start):
    """The first year from this one on in which no water lies there."""
    waters = WATER.over(area)
    if not waters: return start
    if any(a <= start < b for a, b in PIERS.over(area)): return start
    while True:
        ends = [b for a, b in waters if a <= start < b]
        if not ends: return start
        start = max(ends)

WRONG_YEARS = [(-73.82281, 40.68741), (-73.82128, 40.75644)]
"""A block of 20 m from 1783 in Queens, and one of 1,080 square metres from 1661 in Flushing."""
MIDDLE = (-73.998576, 40.6842463)
def at(lon, lat):
    return (lon - MIDDLE[0]) * math.cos(math.radians(MIDDLE[1])) * 111320, (lat - MIDDLE[1]) * 111050

def right_years(parts):
    """Gives those two houses the years of the houses round them."""
    mended = 0
    for x, y in (at(*place) for place in WRONG_YEARS):
        for part in parts:
            houses = part.get('buildings', [])
            for k, house in enumerate(houses):
                if math.dist(house['outline'][0], (x, y)) > 4 or years(house)[0] > 1800: continue
                near = sorted(years(other)[0] for other in houses if 'end' not in (other.get('life') or {}) and math.dist(other['outline'][0], (x, y)) < 250 and years(other)[0] > 1800)
                best = int(near[len(near) // 2]) if near else 1930
                houses[k] = {**house, 'life': {'start': {'from': best - 20, 'to': best + 20, 'best': best}}}; mended += 1
    return mended

def mend_houses(path):
    count = collections.Counter(); parts = json.load(open(path)); changed = False
    if many := right_years(parts): count['large house with the years of its neighbours'] = many; changed = True
    for part in parts:
        if 'buildings' not in part: continue
        houses = []
        for house in part['buildings']:
            outline = house.get('outline'); style = house.get('style') or ''
            if not outline or len(outline) < 3 or style == 'pier shed' or 'landmark' in style or 'fort' in style or style == 'rampart':
                houses.append(house); continue
            start, end = years(house); sort = sort_of(style); by_rule = house.get('sure') == 'example'
            ends = house['life'].get('end') if house.get('life') else None
            x, y = outline[0]; moved = False
            if start > -NEVER and start < 2026:
                dry = dry_from(Polygon(outline).buffer(0), start)
                if dry > start:
                    if dry >= NEVER / 2:
                        if by_rule: count['in water for good, gone'] += 1; changed = True; continue
                    else:
                        begins = dry + 1 + 8 * by_chance(x, y, 1)
                        if by_rule and end - begins < 6: count['gone before its ground was dry'] += 1; changed = True; continue
                        if end - begins >= 6:
                            count['waits for dry ground'] += 1; changed = moved = True; start = begins
                            house = {**house, 'life': {**house['life'], 'start': told(begins)}}
            if by_rule and sort:
                first, last = BUILT[sort]
                early = start < first - GRACE and not (sort == 'brick flats' and start >= 1880)
                late = moved and start > last + GRACE
                if early or late:
                    fits = built_in(start, sort, by_chance(x, y, 2))
                    if early and end - first > 25 and fits != sort:
                        turns = first + 10 * by_chance(x, y, 7)
                        houses.append(rebuilt(house, fits, start, told(turns)))
                        houses.append({**house, 'life': {**house['life'], 'start': told(turns)}})
                        count[f'{sort}: an earlier house before it'] += 1; changed = True; continue
                    if fits != sort:
                        houses.append(rebuilt(house, fits, start, ends)); count[f'{sort}: becomes {fits}'] += 1; changed = True; continue
            houses.append(house)
        part['buildings'] = houses
    if changed: write(path, parts)
    gone = [(Polygon(house['outline']).wkb, *years(house)) for part in parts for house in part.get('buildings', []) if 'end' in (house.get('life') or {}) and len(house.get('outline') or ()) >= 3]
    return path, changed, count, gone

def write(path, parts):
    with open(os.path.join(TARGET, 'ground', os.path.basename(path)), 'w') as file:
        json.dump(parts, file, separators=(',', ':'))

GONE = None
def begin_trees(water, gone):
    global WATER, GONE
    WATER, GONE = Areas(water), Areas(gone)

def mend_trees(path):
    parts = json.load(open(path)); count = collections.Counter()
    for part in parts:
        for crowd in part.get('crowds', []):
            groups = []
            for group in crowd['groups']:
                if 'stand' not in group: groups.append(group); continue
                start = year((group.get('life') or {}).get('start'), 1624.5)
                places = np.array([place[:2] for place in group['stand']], float)
                tree, water = WATER.tree.query(shapely.points(places), predicate='within')
                begins = np.full(len(places), start)
                for _ in range(4):
                    wet = (WATER.starts[water] <= begins[tree]) & (begins[tree] < WATER.ends[water]) & (WATER.ends[water] < NEVER / 2)
                    if not wet.any(): break
                    np.maximum.at(begins, tree[wet], WATER.ends[water][wet])
                tree, house = GONE.tree.query(shapely.points(places), predicate='within')
                over = GONE.ends[house] > begins[tree]
                np.maximum.at(begins, tree[over], GONE.ends[house][over])
                stays = [place for place, when in zip(group['stand'], begins) if when == start]
                if len(stays) == len(places): groups.append(group); continue
                if stays: groups.append({**group, 'stand': stays})
                later = collections.defaultdict(list)
                # A tree needs some years on new ground before anybody sees it. All of ten years begin together, as elsewhere.
                for place, when in zip(group['stand'], begins):
                    if when > start: later[int(math.ceil((when + 3) / 10) * 10)].append(place)
                for when, stand in sorted(later.items()):
                    groups.append({**group, 'stand': stand, 'life': {**(group.get('life') or {}), 'start': str(min(when, 2020))}})
                    count[f'trees wait until {when}'] += len(stand)
            crowd['groups'] = groups
    if count: write(path, parts)
    return path, bool(count), count

if __name__ == '__main__':
    os.makedirs(os.path.join(TARGET, 'ground'), exist_ok=True)
    every = sorted(glob.glob(os.path.join(SOURCE, 'ground', '*.json')))
    tiles = [path for path in every if 'ages-' not in path and 'crowds-' not in path]
    crowds = [path for path in every if 'crowds-' in path]
    with Pool(3) as pool: read = pool.map(shapes_in, tiles, chunksize=8)
    water = [one for part in read for one in part[0]]; piers = [one for part in read for one in part[1]]
    print(len(water), 'pieces of water,', len(piers), 'piers and bridges')
    total = collections.Counter(); files = 0; gone = []
    with Pool(3, begin, (water, piers)) as pool:
        for path, changed, count, theirs in pool.imap_unordered(mend_houses, tiles, chunksize=4): total += count; files += changed; gone += theirs
    print(len(gone), 'houses are gone today')
    with Pool(3, begin_trees, (water, gone)) as pool:
        for path, changed, count in pool.imap_unordered(mend_trees, crowds): total += count; files += changed
    for what, many in sorted(total.items(), key=lambda one: -one[1]): print(f'{many:7d}  {what}')
    print(files, 'files changed')
