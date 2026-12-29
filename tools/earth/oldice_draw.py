"""Draws the ice ages out of the finished files: from over the pole, or any piece of the globe.

oldice_draw.py <out> <size> <km a pixel> <lon> <lat of the middle> <years ago> ..."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(2)
from globe import FACES, MADE, N, M
OUT, n, KM, LON, LAT = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), *(np.radians(float(a)) for a in sys.argv[4:6]); T = (WORK + 'times/'); R = 6371.
d = json.load(open(T + 'ice-by-date.json')); ice = np.array(d['share of the ice']['last 800000 years'], float); sea = np.array(d['level of the sea in metres, as old shores have it']['last 800000 years'], float)
y, x = np.mgrid[0:n, 0:n].astype(np.float32); u, v = (x - n / 2 + .5) * KM / (2 * R), (n / 2 - y - .5) * KM / (2 * R); r2 = u * u + v * v; X, Y, Z = 2 * u / (1 + r2), 2 * v / (1 + r2), (1 - r2) / (1 + r2)
e, no, up = np.array([-np.sin(LON), np.cos(LON), 0]), np.array([-np.sin(LAT) * np.cos(LON), -np.sin(LAT) * np.sin(LON), np.cos(LAT)]), np.array([np.cos(LAT) * np.cos(LON), np.cos(LAT) * np.sin(LON), np.sin(LAT)])
D = (X[..., None] * e + Y[..., None] * no + Z[..., None] * up).astype(np.float32); lat = np.degrees(np.arcsin(np.clip(D[..., 2], -1, 1)))
best = np.stack([D @ np.array(f[0], np.float32) for f in FACES], -1).argmax(-1); got = {k: np.zeros((n, n) + ((3,) if k == 'colour' else ()), np.float32) for k in ('colour', 'high', 'deep', 'shore', 'v')}
for k, (middle, right, top) in enumerate(FACES):
    here = best == k
    if not here.any(): continue
    z = D @ np.array(middle, np.float32); a = (np.arctan2(D @ np.array(right, np.float32), z) / (np.pi / 2) + .5) * N + M; b = (.5 - np.arctan2(D @ np.array(top, np.float32), z) / (np.pi / 2)) * N + M
    q = np.load(f'{WORK}oldice/face-{k}.npz'); p = np.load(f'{MADE}planes-{k}.npz')
    for name in got:
        s = p['colour'].astype(np.float32) if name == 'colour' else (1 - np.round(255 * np.clip(1 - np.load(f'{T}ice-{k}.npy').astype(np.float32), 0, 1)) / 255) if name == 'v' else q[name]; f = 1 if name == 'colour' else 2
        g = cv2.remap(s, (a / f - .5).astype(np.float32), (b / f - .5).astype(np.float32), cv2.INTER_AREA if KM > 6 else cv2.INTER_LINEAR); got[name][here] = g[here]
bed = np.where(got['shore'] > 0, np.maximum(got['high'], 1), -np.maximum(got['deep'], 1)); gx, gy = cv2.Sobel(bed, cv2.CV_32F, 1, 0, scale=1 / 8) / (KM * 1000), cv2.Sobel(bed, cv2.CV_32F, 0, 1, scale=1 / 8) / (KM * 1000)
light = np.clip(1 + (gx + gy) * -(14 if KM > 6 else 9), .45, 1.5); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055); step = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
# Fine unevenness, laid over the number: it hides the steps of 8 bits, and gives the edge a natural line.
rng = np.random.default_rng(3); noise = np.zeros((n, n), np.float32)
for km, much in ((40, 1), (20, .7), (10, .5), (5, .35), (2.5, .25)):
    if km / KM < 1.5: continue
    k = int(np.ceil(n * KM / km)) + 3; m = cv2.resize(rng.normal(size=(k, k)).astype(np.float32), None, fx=km / KM, fy=km / KM, interpolation=cv2.INTER_CUBIC)[:n, :n]; noise += much * m
noise /= noise.std(); STRONG = float(__import__('os').environ.get('STRONG', '0.006')); got['v'] = got['v'] + noise * STRONG
for years in map(float, sys.argv[6:]):
    V, s = np.interp(1950 - years, ice[:, 0], ice[:, 1]), np.interp(1950 - years, sea[:, 0], sea[:, 1])
    dry = step(bed - s, 0, 6); bare = np.stack([.13 - .02 * step(lat, 40, 60), .125 - .02 * step(lat, 40, 60), .085 - .01 * step(lat, 40, 60)], -1); land = np.where((got['shore'] > 0)[..., None], got['colour'], bare) * light[..., None]
    k = np.exp(-np.maximum(s - bed, 0)[..., None] * np.array([.05, .012, .008])); water = np.array([.006, .02, .045]) + k * np.array([.02, .06, .07]); im = dry[..., None] * land + (1 - dry[..., None]) * water
    edge = step(V - got['v'], 0, .004) if V > 0 else np.zeros_like(bed); inside = step(V - got['v'], 0, .1); white = np.stack([.62 + .2 * inside, .70 + .15 * inside, .78 + .1 * inside], -1) * (1 + (light - 1) * (.35 - .3 * inside))[..., None]; im = edge[..., None] * white + (1 - edge[..., None]) * im
    a = (np.clip(srgb(im * 1.5), 0, 1) * 255).astype(np.uint8)[..., ::-1].copy(); cv2.putText(a, f'{years:,.0f} years ago   ice {V:.2f}   sea {s:.0f} m', (16, n - 18), 0, .8, (255, 255, 255), 2, cv2.LINE_AA); cv2.imwrite(f'{OUT}-{int(years)}.jpg', a, [cv2.IMWRITE_JPEG_QUALITY, 90])
