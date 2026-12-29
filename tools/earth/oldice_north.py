"""Joins the melting and the other dates into one field for the north, and says how far it is off at each of them."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(2)
from oldice_sheets import B, n, KM, round_
t0 = time.time(); lon, lat, area = round_(); q = np.load(B + 'north-raw.npz'); j = json.load(open(B + 'north.json')); A0, most = j['today'], j['most']; now = q['now'].astype(np.float32)
SOFT = 220.; soft = lambda s: SOFT * np.tanh(s / SOFT)
o = lambda k: soft(q['o_' + k].astype(np.float32))
groups = [(0.0, [('now', 1)]), (.142, [('mis5a', .5), ('mis5c', .5), ('ka45', 1)]), (.249, [('ka40', 1), ('lgauss', .3)]), (.306, [('mis5d', .7), ('mis5b', .7), ('ka35', 1)]), (.350, [('ka30', 1)]),
          (.595, [('mis4', 1), ('mis8', .6), ('mis10', .6), ('mis20', .4), ('emat', .3)]), (.690, [('lgm', 1)]), (.880, [('mis16', .6), ('mis12', .8), ('mis6', 1)]), (1.0, [('max', 1)])]
grow = []
for v, ks in groups:
    a = sum(w * (soft(now) if k == 'now' else o(k)) for k, w in ks) / sum(w for _, w in ks); grow.append((v, a))
melt = [(0.0, soft(now))]; last = 0.
for t, v in sorted(j['melting'], key=lambda x: x[1]):
    if t < 6 or t > 22 or v < last + .012: continue
    melt.append((v, soft(q[f'm_{int(t * 10)}'].astype(np.float32)))); last = v
print('melt steps', [round(v, 3) for v, _ in melt])
def at(steps, v):
    for (a, x), (b, y) in zip(steps[:-1], steps[1:]):
        if v <= b: return x + (y - x) * (v - a) / (b - a)
    return steps[-1][1]
# In Europe and Asia the outlines are drawn far more finely than the melting is, and in America it is the other way round.
east = np.clip((np.where(lon < -100, lon + 360, lon) + 18) / 12, 0, 1); own = .62 - .32 * east
# The mountains along the Pacific hold small glaciers today, and near those the outlines of the growing ice count for too much.
west = np.clip((-112 - lon) / 8, 0, 1) * np.clip((lon + 175) / 8, 0, 1); own = own + (.86 - own) * west
K = np.array([0, .02, .04, .07, .1, .14, .18, .22, .26, .3, .35, .4, .45, .5, .55, .6, .65, .69, .74, .8, .85, .9, .95, 1.])
field = np.full((n, n), np.nan, np.float32); before = None; held = None
for v in K:
    w = own * np.clip((.70 - v) / .08, 0, 1); s = w * at(melt, min(v, melt[-1][0])) + (1 - w) * at(grow, v)
    s = cv2.GaussianBlur(s, (0, 0), 1.6); s = s if before is None else np.maximum(s, before + 1e-3)
    if before is None: field[s >= 0] = np.minimum(0, -s[s >= 0] / 4000)
    else: here = np.isnan(field) & (s >= 0); f = -before[here] / (s[here] - before[here]); field[here] = held + np.clip(f, 0, 1) * (v - held)
    before, held = s, v
# Beyond the furthest edge the field goes on, so that the edge itself is clean.
out = np.isnan(field); field[out] = np.minimum(1.3, 1 - before[out] / 900)
field = cv2.GaussianBlur(field, (0, 0), 1.2)
# So much of the most ice lies inside each contour as its number says.
ok = lat > 36; g = np.linspace(-.1, 1.3, 1401); sums = np.cumsum(np.histogram(field[ok], bins=np.append(g, 9), weights=area[ok])[0]); true = (np.interp(np.arange(0, 1.0001, .01), g + .001, sums) - A0) / (most - A0)
print('share inside contours before', [(round(float(a), 2), round(float(b), 3)) for a, b in zip(np.arange(0, 1.01, .1), true[::10])])
x = np.arange(0, 1.0001, .01); true[0] = 0; true = np.maximum.accumulate(true + 1e-6 * np.arange(101)); true[-1] = 1
field = np.where((field > 0) & (field < 1), np.interp(field, x, true), field).astype(np.float32)
np.save(B + 'north-field.npy', field)
def check(name, v, mask):
    a, b = (field <= v) & ok, mask & ok; A = float(area[b].sum()); wrong = float(area[a & ~b].sum()), float(area[b & ~a].sum()); print(f'{name:9s} share {v:.3f} ice {A:6.2f} Mkm2, drawn {float(area[a].sum()):6.2f}, too much {wrong[0]:5.2f}, missing {wrong[1]:5.2f}, both {100 * sum(wrong) / A:4.0f}%')
    return A, sum(wrong)
for k, v in j['outlines'].items(): check(k, v, q['o_' + k] > 0)
for t, v in j['melting']:
    if t >= 7 and t == int(t): check(f'{t:.0f} ka', v, q[f'm_{int(t * 10)}'] > 0)
im = (np.clip(1 - field, 0, 1) * 255).astype(np.uint8); im = cv2.applyColorMap(im, cv2.COLORMAP_VIRIDIS); im[field >= 1] = 30
for v in (.0, .1, .2, .3, .4, .5, .6, .69, .9): im[cv2.morphologyEx((field <= v).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0] = 255
cv2.imwrite((WORK + 'maps/look/oldice-field.jpg'), cv2.resize(im[500:2450, 400:2550], None, fx=.7, fy=.7, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88]); print(round(time.time() - t0, 1), 's')
