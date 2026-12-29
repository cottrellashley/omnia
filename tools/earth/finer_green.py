"""How green each pixel round New York is in summer beside winter, for levels 5 to 12.

finer_green.py lay <level> ...     lays the winter on the sheets (finer.py with QUARTER=2025.Q1 does it) and
finer_green.py green <level> ...   writes times/green/<level>-<face>.npy: g on half the pixels, more than 0 where the summer is green"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, json, numpy as np, cv2, concurrent.futures as cf
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from greenest import withers, withered, ratio, veiled, step, GREY
from colour import blur
cv2.setNumThreads(1)
SUMMER, WINTER = (WORK + 'newyork/laid/2025.Q3/'), (WORK + 'newyork/laid/2025.Q1/')
OUT = (WORK + 'times/green/'); os.makedirs(OUT, exist_ok=True)
SHEETS = [s for s in json.load(open((WORK + 'newyork/recipe/from-above.json')))[0]['picture']['sheets'] if s['level'] >= 5]
def half(a): return cv2.resize(a.astype(np.float32), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
def green(s):
    t = time.time(); name = f"{s['level']}-{s['face']}"; a, b = np.load(f'{SUMMER}{name}.npz'), np.load(f'{WINTER}{name}.npz')
    shore = cv2.imread((WORK + 'newyork/recipe/') + s['colour'], -1)[..., 3].astype(np.float32); land = ((shore > 134) & a['known'] & b['known']).astype(np.float32)
    w = half(land); base, dry = (half(np.clip(v['rgb'].astype(np.float32), .003, .9) * land[..., None]) / np.maximum(w, 1e-3)[..., None] for v in (a, b))
    leaf = np.minimum(ratio(base), ratio(dry)); g = withers(base, dry)
    g = g * (1 - .95 * step(leaf, 1.12, 1.35)) * step(ratio(base), .80, .96); g = np.clip(g, 0, .88); g *= w > .3
    veil = np.clip(veiled(dry), 0, 3) - np.clip(veiled(base), 0, 3); np.savez(f'{OUT}{name}.npz', g=g.astype(np.float16), land=w.astype(np.float16), veil=np.clip(veil, 0, 3).astype(np.float16))
    ok = w > .7; print(name, g.shape, 'g', np.percentile(g[ok], [5, 25, 50, 75, 95]).round(2), 'mean', g[ok].mean().round(3), 'veiled', (veil[ok] > .6).mean().round(3), round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__':
    levels = [int(a) for a in sys.argv[2:]]
    with cf.ProcessPoolExecutor(3) as pool: list(pool.map(green, [s for s in SHEETS if s['level'] in levels]))
