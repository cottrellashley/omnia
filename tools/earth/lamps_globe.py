"""Puts the mean of the sheets round New York into level 4 of the globe, and writes the light and what is built for levels 0 to 4.

lamps_globe.py light | built"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, json, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
T = (WORK + 'times/'); what = sys.argv[1]; NET = (WORK + 'built-world/')
def halved(a, k): return a if k == 1 else cv2.resize(a, (a.shape[1] // k, a.shape[0] // k), interpolation=cv2.INTER_AREA)
def level(a, l): k = 2 ** (4 - l); r = 32 - 2 * k; return halved(a[r:a.shape[0] - r, r:a.shape[1] - r] if r else a, k)
if what == 'light':
    fine = np.load(T + 'level5.npz')
    for f, name, x, top in ((3, 'three', 14 * 64, 0), (4, 'four', 0, (32 - 18) * 64)):
        a = np.load(f'{T}base/whole-{f}.npy').astype(np.float32) ** 2; b = halved(fine[name][64:-64, 64:-64], 2); was = a[32 + top:32 + top + b.shape[0], 32 + x:32 + x + b.shape[1]]
        edge = lambda q: np.concatenate([q[-3:].ravel(), q[:, :3].ravel(), q[:, -3:].ravel()]); print(f, b.shape, 'mean before', was.mean().round(6), 'now', b.mean().round(6), '| along the edge before', edge(was).mean().round(6), 'now', edge(b).mean().round(6), 'far off', np.abs(edge(was) - edge(b)).max().round(4))
        a[32 + top:32 + top + b.shape[0], 32 + x:32 + x + b.shape[1]] = b; np.save(f'{T}lit/whole-{f}.npy', np.sqrt(a).astype(np.float16))
    for f in (0, 1, 2, 5): np.save(f'{T}lit/whole-{f}.npy', np.load(f'{T}base/whole-{f}.npy'))
    for f in range(6):
        a = np.load(f'{T}lit/whole-{f}.npy').astype(np.float32) ** 2
        for l in range(5): q = np.sqrt(level(a, l)); assert q.shape == (128 * 2 ** l + 4,) * 2; np.save(f'{T}lit/globe-{l}-{f}.npy', q.astype(np.float16))
        print(f, 'light', a.mean().round(5), 'most by level', [float(np.sqrt(level(a, l)).max().round(2)) for l in range(5)])
else:
    os.makedirs(NET, exist_ok=True)
    for f in range(6):
        a = np.load(f'{T}built-whole-{f}.npy').astype(np.float32)
        for l in range(5):
            q = level(a, l); assert q.shape == (128 * 2 ** l + 4,) * 2; ok, data = cv2.imencode('.png', np.round(np.clip(q, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 6]); open(f'{NET}built-{l}-{f}.png', 'wb').write(data.tobytes())
        print(f, 'built on', a.mean().round(5), 'most', a.max().round(3), flush=True)
