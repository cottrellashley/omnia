"""Writes the lists `ice` and `sea` of the map "today" from 3,300,000 years ago on: many numbers in even steps, and the last cold age by its own dates.

ice_lists.py [recipe to write into]"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, sys, numpy as np
d = json.load(open((WORK + 'times/ice-by-date.json')))
def joined(k):
    old, new = d[k]['last 3600000 years'], d[k]['last 800000 years']; first = new[0][0]
    return np.array([p for p in old if p[0] < first] + new, float)
ice, sea = joined('share of the ice'), joined('level of the sea in metres, as old shores have it')
# The edge of the last ice lies on its own ridge of stones through New York from 24,500 to 22,050 BC, and leaves the city by 21,700 BC.
last_ice = [(-28050, .35), (-24500, .705), (-22050, .703), (-21700, .685), (-16050, .645), (-13550, .571), (-11550, .424), (-10000, .332), (-8050, .217), (-5550, .03), (-2050, 0)]
last_sea = [(-28050, -106), (-27050, -118), (-19550, -126), (-16550, -123), (-14550, -110), (-13550, -99), (-13050, -91), (-12550, -86), (-12050, -71), (-11050, -60), (-10000, -52.3), (-9550, -49), (-9050, -38), (-6050, -5), (-4550, 0)]
runs = [(-3300000, -800000, 5000), (-800000, -130000, 2000), (-130000, -29000, 1000)]
def series(points, last, digits):
    out, whole = [], []
    for k, (a, b, step) in enumerate(runs):
        # Each number is the mean over its own step, so that no short peak is missed or made longer than it was.
        at = np.arange(a, b + (step if k == len(runs) - 1 else 0), step); fine = np.linspace(-.5, .5, 21)[None] * step + at[:, None]
        v = np.round(.5 * np.interp(at, *points.T) + .5 * np.interp(fine, *points.T).mean(1), digits); v[v == 0] = 0
        out.append((a, step, v)); whole += list(zip(at, v))
    return out, np.array(whole + last, float)
def words(v, digits):
    s = f'{v:.{digits}f}'; s = s.rstrip('0').rstrip('.') if digits else s; return '0' if s in ('-0', '') else s
def text(name, field, one, parts, last, digits):
    rows = [f'  {name}:']
    for a, step, v in parts:
        rows.append(f'    - date: {a}\n      every: {step} years\n      {field}:'); line = '        ['
        for i, x in enumerate(v):
            word = words(x, digits) + (', ' if i < len(v) - 1 else ']')
            if len(line) + len(word) > 108: rows.append(line.rstrip()); line = '         '
            line += word
        rows.append(line)
    return '\n'.join(rows + [f'    - {{ date: {a}, {one}: {words(v, 3)} }}' for a, v in last]) + '\n'
(si, wi), (ss, ws) = series(ice, last_ice, 2), series(sea, last_sea, 0)
grid = np.arange(-3300000, 0, 250)
for name, points, whole in (('ice', ice, wi), ('sea', sea, ws)):
    off = np.interp(grid, *whole.T) - np.interp(grid, *points.T); old = grid < -28050
    print(name, 'numbers', len(whole), 'off by', round(float(np.abs(off[old]).mean()), 3), 'at most', round(float(np.abs(off[old]).max()), 3), 'at', grid[old][np.abs(off[old]).argmax()])
new = text('ice', 'shares', 'share', si, last_ice, 2) + text('sea', 'heights', 'metres', ss, last_sea, 0); print(len(new), 'bytes'); print(new[:900]); print(new[-1200:])
if len(sys.argv) > 1:
    t = open(sys.argv[1]).read(); a = t.index('  # How much of the northern ice of its furthest reach was there, over what lies there today.\n'); b = t.index('evidence:\n', a)
    told = '''  # How much of the northern ice of its furthest reach was there, over what lies there today. Its edge lay on the ridge of stones
  # through New York from 24,500 to 22,050 BC.
'''
    i = new.index('  sea:\n'); t = t[:a] + told + new[:i] + '''  # How high the sea stood. The most ice held 126 m of it.
''' + new[i:] + t[b:]; open(sys.argv[1], 'w').write(t)
