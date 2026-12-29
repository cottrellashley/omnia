"""Puts each town of the table where it stood.

  python3 -I true_places.py <towns.csv> <cities1000.json> <old-middles.csv> <misplaced.csv> <into.csv>

The lists that the table was made from give many towns the middle of what is built up today, and some a wrong digit or the
middle of their country. This moves each town to the first of these that holds:

  1. a line of old-middles.csv: where the old middle of a great town lay, written down by hand
  2. a line of misplaced.csv: a town that stood far from its place, looked at one by one. Without a place it is left out
  3. the largest place of the open list GeoNames that bears its name within 18 km
  4. the same as far as 130 km, or where one of the two numbers is right, for a town that has nothing as large around it
  5. a place within 6 km that is written almost alike

A town that comes to stand beside itself in this way was in the table twice, and one of the two is left out. OLDER names the
ones whose older years go over to the one that stays.
The table of today has gone through this twice, and a third time changes nothing. So it can run again after a new line in one
of the two lists.

`cities1000.json` is the file of that name in the package geonamescache 3.0.2 (https://pypi.org/project/geonamescache/). Its
places are those of GeoNames (https://www.geonames.org/), which may be used under CC BY 4.0.
"""
import csv, json, math, re, sys, unicodedata
from collections import Counter, defaultdict
from difflib import SequenceMatcher

table, places, middles, wrong, into = sys.argv[1:]
read = lambda path: list(csv.reader(open(path, encoding='utf8')))
YEARS = [-9500, -8000, -7000, -6000, -5000, -4000, -3500, -3000, -2500, -2000, -1500, -1000, -700, -400, -200, 1, 200, 400,
         600, 800, 1000, 1150, 1300, 1400, 1500, 1600, 1700, 1800, 1850, 1900, 1950, 1980, 2000, 2020]

# Rows that stood in a wrong place and knew more of the old years than the one that stays, with the year from which they are
# right. The others that stood twice had their early years by the rule of the land in which they stood by mistake.
OLDER = {'Hamilton': 1850, 'Criciúma': 1900, 'Micurinsk': 1700, 'Qiziliar': 1900, 'Minsk': 1150, 'Minneapolis': 1850,
         'Orekhovo-Zuyevo': 1300, 'Piatra Neamt': 1400, 'David': 1850, 'Maladsetschna': 1300, 'Larisa': -400,
         'Mahanjanga': 1700, 'Jiangling': -200, "L'Aquila": 1300, 'Poole': 1300}
head, *rows = read(table)


def plain(name):
    name = ''.join(c for c in unicodedata.normalize('NFKD', name) if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]', '', name)


def km(a, b, c, d):
    x = abs(a - c)
    return 111.2 * math.hypot(min(x, 360 - x) * math.cos(math.radians((b + d) / 2)), b - d)


cells, named = defaultdict(list), defaultdict(list)
for g in json.load(open(places, encoding='utf8')).values():
    names = {plain(name) for name in [g['name'], *g.get('alternatenames', [])]} - {''}
    one = (g['longitude'], g['latitude'], g['population'], g['name'], names)
    cells[math.floor(g['latitude'] * 4), math.floor(g['longitude'] * 4)].append(one)
    for name in names:
        named[name].append(one)


def near(lon, lat, far):
    a, b = math.floor(lat * 4), math.floor(lon * 4)
    wide = 1 + int(far / (27.8 * max(0.15, math.cos(math.radians(lat)))))
    for i in range(a - 1, a + 2):
        for j in range(b - wide, b + wide + 1):
            for g in cells.get((i, j), ()):
                away = km(g[0], g[1], lon, lat)
                if away < far:
                    yield away, g


# So many people go with a reach of today, give or take 2.3 times. It is worked out from 6,057 towns that lie right.
reach = lambda row: [int(metres) for metres in row[5].split()]
people = lambda row: math.exp(1.33 * math.log(max(reach(row)[-1], 100)) + 1.03)
lies = lambda row: (float(row[1]), float(row[2]))

old = {}
for name, longitude, latitude, *_ in read(middles)[1:]:
    old.setdefault(plain(name), []).append((float(longitude), float(latitude)))
by_hand = {tuple(line[:3]): line[3:5] for line in read(wrong)[1:]}
# So the table can go through this again: whoever was moved by hand stays there.
by_hand.update({(line[0], *(f'{float(x):.3f}' for x in line[3:5])): line[3:5] for line in read(wrong)[1:] if line[3]})

# The great towns first: each line of the list belongs to one row, the largest within 16 km that bears its name.
taken = {}
for name, spots in old.items():
    for spot in spots:
        alike = [i for i, row in enumerate(rows) if plain(row[0]) == name and km(*lies(row), *spot) < 16]
        if not alike:
            print('no row for the old middle of', name, spot)
            continue
        taken[max(alike, key=lambda i: sum(reach(rows[i])))] = spot

out, why, far = [], Counter(), []
for i, row in enumerate(rows):
    lon, lat = lies(row)
    name = plain(row[0])
    if i in taken:
        to, how = taken[i], 'old middle'
    elif tuple(row[:3]) in by_hand:
        to = by_hand[tuple(row[:3])]
        if not to[0]:
            why['left out by hand'] += 1
            continue
        to, how = (float(to[0]), float(to[1])), 'by hand'
    else:
        to, how = None, 'as it was'
        alike = [(away, g) for away, g in near(lon, lat, 18) if name in g[4]]
        if alike:
            _, g = max(alike, key=lambda x: (x[1][2], -x[0]))
            to, how = g[:2], 'by name'
        elif reach(row)[-1] > 0:
            many = people(row)
            around = [(away, g) for away, g in near(lon, lat, 12) if g[2] >= 0.3 * many]
            if not around:
                found = []
                for g in {id(g): g for g in named.get(name, [])}.values():
                    away, east, north = km(lon, lat, *g[:2]), abs(g[0] - lon), abs(g[1] - lat)
                    flipped = (abs(g[0] + lon) < 0.12 and north < 0.12) or (abs(g[1] + lat) < 0.12 and east < 0.12)
                    if 0.1 * many < g[2] < 12 * many and (away < 130 or flipped or east < 0.12 or north < 0.12):
                        found.append((not (away < 130 or flipped), abs(math.log(g[2] / many)), g))
                if found:
                    to, how = min(found, key=lambda x: x[:2])[2][:2], 'far off'
            if to is None:
                like = [(max(SequenceMatcher(None, name, other).ratio() for other in g[4] or {''}), -away, g) for away, g in near(lon, lat, 6) if g[2] >= 0.1 * many]
                best = max(like, key=lambda x: x[:2], default=None)
                if best and best[0] >= 0.7:
                    to, how = best[2][:2], 'almost by name'
    why[how] += 1
    to = to or (lon, lat)
    moved = km(lon, lat, *to)
    out.append([how, moved, [row[0], f'{to[0]:.3f}', f'{to[1]:.3f}', *row[3:]], row])

# Whoever moved far and now stands where a town of about its size stands was in the table twice. So was whoever has almost the
# name of that town, or one of its other names, and stands a little farther off.
grid = defaultdict(list)
for n, (_, _, row, _) in enumerate(out):
    lon, lat = lies(row)
    grid[math.floor(lat), math.floor(lon)].append(n)
away_from = lambda n, m: km(*lies(out[n][2]), *lies(out[m][2]))


def beside(n):
    lon, lat = lies(out[n][2])
    others = [m for a in (-1, 0, 1) for b in (-1, 0, 1) for m in grid[math.floor(lat) + a, math.floor(lon) + b] if m != n]
    return sorted(others, key=lambda m: away_from(n, m))


def one_town(n, m):
    a, b = plain(out[n][2][0]), plain(out[m][2][0])
    if away_from(n, m) < 2.5 or SequenceMatcher(None, a, b).ratio() >= 0.6:
        return True
    return any(a in g[4] and b in g[4] for _, g in near(*lies(out[m][2]), 12))


def joined(stays, goes, since):
    """The row that stays, with the older years of the one that goes. In each year the larger of the two reaches counts."""
    told = [dict(zip(YEARS[YEARS.index(int(row[4])):], reach(row))) for row in (stays, goes)]
    larger = [max(told[0].get(y, 0), told[1].get(y, 0) if y >= since else 0) for y in YEARS]
    first = next(i for i, metres in enumerate(larger) if metres > 0)
    began = stays[3] if stays[3] and int(stays[3]) <= YEARS[first] else ''
    return [*stays[:3], began, str(YEARS[first]), ' '.join(map(str, larger[first:]))]


gone = set()
for n, (how, moved, row, was) in sorted(enumerate(out), key=lambda x: -x[1][1]):
    for m in beside(n):
        if m in gone or n in gone:
            continue
        other = out[m][2]
        away = away_from(n, m)
        if moved > 18 and away < max(8, 0.5 * reach(other)[-1] / 1000) and sum(reach(other)) > 0.4 * sum(reach(row)) and one_town(n, m):
            gone.add(n)
            far.append(f'  twice: {was[0]} {was[1]},{was[2]} beside {other[0]} {other[1]},{other[2]}')
            if was[0] in OLDER:
                out[m][2] = joined(other, was, OLDER[was[0]])
        elif away < 0.4 and moved > 0.05 and sum(reach(other)) >= sum(reach(row)):
            gone.add(n)
            far.append(f'  one place: {was[0]} {was[1]},{was[2]} and {out[m][3][0]} {out[m][3][1]},{out[m][3][2]}')
    if n not in gone and moved > 18:
        far.append(f'  far: {was[0]} {was[1]},{was[2]} to {row[1]},{row[2]}, {how}')
kept = [x for n, x in enumerate(out) if n not in gone]
print('\n'.join(far))
print(dict(why), 'and', len(gone), 'stood there twice.', len(kept), 'towns stay')
steps = sorted(x[1] for x in kept)
print('moved by km, of 100 towns the 10th, 25th, 50th, 75th, 90th and 99th:', [round(steps[int(len(steps) * q)], 2) for q in (0.1, 0.25, 0.5, 0.75, 0.9, 0.99)])
kept.sort(key=lambda x: (-float(x[2][2]), float(x[2][1])))
with open(into, 'w', encoding='utf8') as file:
    file.write(','.join(head) + '\n' + ''.join(','.join(x[2]) + '\n' for x in kept))
