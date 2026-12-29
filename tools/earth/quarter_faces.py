"""Lays a quarterly cloudless mosaic, held at 953 m a pixel, on the six faces of level 4 as the mean of all its pixels.

quarter_faces.py <quarter> <face> ...    writes <made>/<quarter>-<face>.npz: shares of the light, and how much is known"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, numpy as np, pyproj, pyarrow.parquet as pq
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES, MADE, N, M, S
QUARTER = sys.argv[1]; HELD = f'{WORK}maps/world/{QUARTER}/'
T = pq.read_table(f'{WORK}maps/quarterly-readme/items-{QUARTER}.parquet', columns=['id', 'proj:code', 'proj:bbox', 'bbox']).to_pydict()
jobs = {}
for n, c, b, g in zip(T['id'], T['proj:code'], T['proj:bbox'], T['bbox']):
    tile = n.split('_Q')[1][2:]
    if os.path.exists(f'{HELD}{tile}.npy'): jobs[tile] = (c, b, g)
to = {}
def degrees(code): return to.setdefault(code, pyproj.Transformer.from_crs(code, 4326, always_xy=True))
at = (np.arange(105) + .5) / 105; few = np.linspace(0, 1, 12)
# A place inside a square of 12 by 12 known ones is the mean of the four round it.
k = np.clip(np.floor(at * 11).astype(int), 0, 10); w = at * 11 - k; W = np.zeros((105, 12)); W[np.arange(105), k] = 1 - w; W[np.arange(105), k + 1] = w
for face in map(int, sys.argv[2:]):
    t = time.time(); middle, right, up = (np.array(a, np.float64) for a in FACES[face]); total, weight = np.zeros((S * S, 3)), np.zeros(S * S); held = []; used = 0
    def lay():
        global held
        if not held: return
        x, y, a, v = (np.concatenate([h[i] for h in held]) for i in range(4)); held = []
        c, r = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); fx, fy = x - c, y - r
        for dc, dr, q in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            cc, rr = c + dc, r + dr; ok = (cc >= 0) & (cc < S) & (rr >= 0) & (rr < S); i = rr[ok] * S + cc[ok]; q = q[ok] * v[ok]
            weight[:] += np.bincount(i, q, S * S)
            for ch in range(3): total[:, ch] += np.bincount(i, q * a[ok, ch], S * S)
    waiting = 0
    for tile, (code, box, g) in jobs.items():
        lon, lat = np.radians((g[0] + g[2]) / 2 if g[2] > g[0] else 180.), np.radians((g[1] + g[3]) / 2)
        if np.array([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)]) @ middle < .52: continue
        X, Y = np.meshgrid(box[0] + few * (box[2] - box[0]), box[3] - few * (box[3] - box[1])); lo, la = (np.radians(q) for q in degrees(code).transform(X, Y))
        d = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1); d = np.einsum('ra,abk,cb->rck', W, d, W)
        z = d @ middle; u, v = np.arctan2(d @ right, z) / (np.pi / 2) + .5, .5 - np.arctan2(d @ up, z) / (np.pi / 2)
        x, y = u * N + M - .5, v * N + M - .5; ok = (z > .3) & (x > -1) & (x < S) & (y > -1) & (y < S)
        if not ok.any(): continue
        a = np.load(f'{HELD}{tile}.npy'); ok &= a[..., 3] > 3000
        if not ok.any(): continue
        held.append((x[ok], y[ok], a[ok][:, :3] / 1e4, a[ok][:, 3] / 1e4)); used += 1; waiting += int(ok.sum())
        if waiting > 4e6: lay(); waiting = 0
    lay(); rgb = (total / np.maximum(weight, 1e-6)[:, None]).reshape(S, S, 3); weight = weight.reshape(S, S)
    np.savez(f'{MADE}{QUARTER}-{face}.npz', rgb=np.clip(rgb, 0, 2).astype(np.float16), known=np.clip(weight / 2, 0, 1).astype(np.float16))
    print(QUARTER, face, used, 'tiles', 'known', (weight > .5).mean().round(3), 'mean', rgb[weight > .5].mean(0).round(4), round(time.time() - t, 1), 's', flush=True)
