"""One number for each place of the north: the share of the most ice at which the ice leaves it. From how the last ice melted
(ICE-NADI-1 with ICE-7G, each 500 years) and from 18 outlines of other dates (Batchelor and others).

Works on a map of the north seen from over the pole, 5 km a pixel at the pole. Writes <work>/oldice/north.npz"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(2)
from globe import FACES, N, M, S
B = (WORK + 'oldice/'); n, KM, R = 2944, 5.0, 6371.0
def flat(lon, lat, sign=1, size=n):
    r = 2 * R * np.tan(np.radians(90 - sign * lat) / 2) / KM; lo = np.radians(lon); return size / 2 - .5 + r * np.sin(lo), size / 2 - .5 + r * np.cos(lo) * sign
def round_(size=n, sign=1):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32); u, v = (x - size / 2 + .5) * KM, (y - size / 2 + .5) * KM; r = np.hypot(u, v)
    return np.degrees(np.arctan2(u, sign * v)).astype(np.float32), (sign * (90 - 2 * np.degrees(np.arctan(r / 2 / R)))).astype(np.float32), ((1 / (1 + (r / 2 / R) ** 2)) ** 2 * KM * KM / 1e6).astype(np.float32)
def signed(share):
    """How many kilometres inside the edge, less than 0 outside. The edge runs where half of a pixel is covered."""
    i = (share > .5).astype(np.uint8); a = cv2.distanceTransform(i, cv2.DIST_L2, 5) - .5; b = cv2.distanceTransform(1 - i, cv2.DIST_L2, 5) - .5
    return (np.where(i > 0, a, -b) * KM).astype(np.float32)
def from_faces(name, lon, lat, where=B + 'face-{}.npz'):
    d = np.stack([np.cos(np.radians(lat)) * np.cos(np.radians(lon)), np.cos(np.radians(lat)) * np.sin(np.radians(lon)), np.sin(np.radians(lat))], -1); out = np.zeros(lon.shape, np.float32)
    best = np.stack([d @ np.array(f[0], np.float32) for f in FACES], -1).argmax(-1)
    for k, (middle, right, up) in enumerate(FACES):
        here = best == k
        if not here.any(): continue
        z = d @ np.array(middle, np.float32); u = np.arctan2(d @ np.array(right, np.float32), z) / (np.pi / 2) + .5; v = .5 - np.arctan2(d @ np.array(up, np.float32), z) / (np.pi / 2)
        a = np.load(where.format(k))[name].astype(np.float32); got = cv2.remap(a, ((u * N + M) / 2 - .5).astype(np.float32), ((v * N + M) / 2 - .5).astype(np.float32), cv2.INTER_LINEAR); out[here] = got[here]
    return out
if __name__ == '__main__':
    t0 = time.time(); lon, lat, area = round_(); d = np.load(B + 'nadi.npz'); T, h, la = d['t'], d['h'], d['lat'][:, 0]
    row = np.interp(-lat, -la, np.arange(512)).astype(np.float32); col = ((lon % 360) / 360 * 1024).astype(np.float32)
    def melt(i):
        a = (h[i] > 10).astype(np.float32)
        # The two maps that are joined there leave a crack along the first meridian.
        a[:, 0] = np.maximum(a[:, 0], np.minimum(a[:, 1], a[:, -1])); a = np.concatenate([a, a[:, :1]], 1); return cv2.GaussianBlur(cv2.remap(a, col, row, cv2.INTER_LINEAR), (0, 0), 2.2)
    today = from_faces('ice', lon, lat); now = signed(today); A0 = float(area[(today > .5) & (lat > 36)].sum()); print('today', round(A0, 2), 'Mkm2', round(time.time() - t0, 1), 's')
    outs = {}
    for f in json.load(open((WORK + 'given/northern-ice-18-times.geojson')))['features']:
        a = np.zeros((2 * n, 2 * n), np.uint8)
        for poly in f['geometry']['coordinates']:
            rings = []
            for ring in poly:
                p = np.array(ring); x, y = flat(p[:, 0], p[:, 1]); rings.append(np.stack([np.round(((x + .5) * 2 - .5) * 16), np.round(((y + .5) * 2 - .5) * 16)], -1).astype(np.int32))
            own = np.zeros_like(a) if len(rings) > 1 else a; cv2.fillPoly(own, rings, 255, shift=4)
            if len(rings) > 1: a |= own
        a = cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA) / 255.; outs[f['properties']['key']] = (signed(np.maximum(a, today)), float(area[(np.maximum(a, today) > .5) & (lat > 36)].sum()), f['properties']['area_km2'] / 1e6)
    most = outs['max'][1]; V = lambda a: (a - A0) / (most - A0)
    for k, (s, a, said) in outs.items(): print(f'{k:7s} {a:6.2f} said {said:6.2f} share {V(a):.3f}')
    melts = []
    for i in range(51):
        s = signed(np.maximum(melt(i), today)); a = float(area[(s > 0) & (lat > 36)].sum()); melts.append((T[i], V(a), s if T[i] >= 5.5 else None))
    print('melting', [(float(t), round(v, 3)) for t, v, _ in melts][::2], round(time.time() - t0, 1), 's')
    np.savez(B + 'north-raw.npz', now=now.astype(np.float16), A0=A0, most=most, **{'o_' + k: v[0].astype(np.float16) for k, v in outs.items()}, **{f'm_{int(t * 10)}': s.astype(np.float16) for t, v, s in melts if s is not None})
    json.dump({'outlines': {k: V(v[1]) for k, v in outs.items()}, 'melting': [[float(t), v] for t, v, _ in melts], 'today': A0, 'most': most}, open(B + 'north.json', 'w')); print('written', round(time.time() - t0, 1), 's')
