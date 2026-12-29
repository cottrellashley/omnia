"""Holds the finished files against the 18 dated outlines and against how the last ice melted. Of the ice at each date: how much is drawn that was not there, and how much is missing."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(2)
from globe import FACES, N, M
from oldice_sheets import B, n, round_, from_faces
T = (WORK + 'times/'); lon, lat, area = round_(); q = np.load(B + 'north-raw.npz'); j = json.load(open(B + 'north.json')); d = json.load(open(T + 'ice-by-date.json')); curve = np.array(d['share of the ice']['last 800000 years'], float); long = np.array(d['share of the ice']['last 3600000 years'], float)
D = np.stack([np.cos(np.radians(lat)) * np.cos(np.radians(lon)), np.cos(np.radians(lat)) * np.sin(np.radians(lon)), np.sin(np.radians(lat))], -1); best = np.stack([D @ np.array(f[0], np.float32) for f in FACES], -1).argmax(-1); v = np.full((n, n), 1.3, np.float32)
eight = np.full((n, n), 1.3, np.float32)
for k, (m, r, u) in enumerate(FACES):
    here = best == k
    if not here.any(): continue
    z = D @ np.array(m, np.float32); a = (np.arctan2(D @ np.array(r, np.float32), z) / (np.pi / 2) + .5) * N + M; b = (.5 - np.arctan2(D @ np.array(u, np.float32), z) / (np.pi / 2)) * N + M; f = np.load(f'{T}ice-{k}.npy').astype(np.float32); g = lambda s: cv2.remap(s, (a / 2 - .5).astype(np.float32), (b / 2 - .5).astype(np.float32), cv2.INTER_LINEAR)
    v[here] = g(f)[here]; A = np.round(255 * np.clip(1 - f, 0, 1)); eight[here] = (1 - g(A.astype(np.float32)) / 255)[here]
ok = lat > 36; hills = from_faces('old', lon, lat) / 255 > .02; print('mountains with old ice of their own', round(float(area[hills & ok].sum()), 2), 'Mkm2')
def check(name, s, mask, date=None):
    b = (mask | (from_now > .5)) & ok & ~hills; A = float(area[b].sum()); out = []
    for w in ([s] if date is None else [s, np.interp(1950 - date, *(curve if date < 8e5 else long).T)]):
        a = (v <= w) & ok & ~hills; e = (eight <= w + .5 / 255) & ok & ~hills; out.append((w, float(area[a & ~b].sum()), float(area[b & ~a].sum()), float(area[(a ^ e)].sum())))
    print(f'{name:10s} ice {A:6.2f} Mkm2 | ' + ' | '.join(f'share {w:.3f}: too much {x:5.2f} missing {y:5.2f}, {100 * (x + y) / A:3.0f}% (8 bits move {z:.2f})' for w, x, y, z in out), flush=True)
from_now = from_faces('ice', lon, lat); when = {'mis5d': 106e3, 'mis5c': 97e3, 'mis5b': 87e3, 'mis5a': 80e3, 'mis4': 62e3, 'ka45': 45e3, 'ka40': 40e3, 'ka35': 35e3, 'ka30': 30e3, 'lgm': 26e3, 'mis6': 140e3, 'mis12': 430e3, 'mis16': 630e3}
print('first at the share that the outline itself has, then at the share that the list gives for its date')
for k, s in j['outlines'].items(): check(k, s, q['o_' + k] > 0, when.get(k))
for t, s in j['melting']:
    if t >= 6 and t == int(t): check(f'{t:.0f} ka', s, q[f'm_{int(t * 10)}'] > 0, t * 1000)
