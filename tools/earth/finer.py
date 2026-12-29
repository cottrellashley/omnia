"""The colour of the ground round New York for levels 5 to 12, out of the quarterly cloudless pictures of Sentinel-2.

finer.py fetch <level> ...   brings what those levels need (tiles of 100 km, in the copy that is as fine as the level)
finer.py lay <level> ...     lays it on the sheets, as shares of the light: <out>/<level>-<face>.npz"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, json, math, concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES',
                  GDAL_HTTP_MAX_RETRY='6', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='FALSE', GDAL_CACHEMAX='256', GDAL_HTTP_TIMEOUT='90')
import numpy as np, cv2, pyproj, pyarrow.parquet as pq
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES
cv2.setNumThreads(1)
QUARTER = os.environ.get('QUARTER', '2025.Q3'); YEAR, Q = QUARTER.split('.')
BASE = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/tge-labs/sentinel-2-quarterly-cloudless-mosaics/'
HELD = f'{WORK}maps/quarterly/{QUARTER}/'; OUT = f'{WORK}newyork/laid/{QUARTER}/'
os.makedirs(HELD, exist_ok=True); os.makedirs(OUT, exist_ok=True)
SHEETS = [s for s in json.load(open((WORK + 'newyork/recipe/from-above.json')))[0]['picture']['sheets'] if s['level'] >= 5]
COPY = {12: 0, 11: 1, 10: 2, 9: 3, 8: 4, 7: 5, 6: 5, 5: 5}   # how often the picture that is read was halved
def lonlat(s, cols, rows):
    """Longitude and latitude of places in a sheet, told in pixels from its left and its top with the four round it."""
    n = 256 * 2 ** s['level']; middle, right, up = (np.array(a, np.float64) for a in FACES[s['face']])
    u = np.tan(((s['x'] * 256 - 4 + cols) / n - .5) * np.pi / 2); v = np.tan((.5 - (n - (s['y'] + s['up']) * 256 - 4 + rows) / n) * np.pi / 2)
    d = middle + u[None, :, None] * right + v[:, None, None] * up; d /= np.linalg.norm(d, axis=-1, keepdims=True)
    return np.degrees(np.arctan2(d[..., 1], d[..., 0])), np.degrees(np.arcsin(np.clip(d[..., 2], -1, 1)))
def size(s): return s['across'] * 256 + 8, s['up'] * 256 + 8
T = pq.read_table(f'{WORK}maps/quarterly-readme/items-{QUARTER}.parquet', columns=['id', 'proj:code', 'proj:bbox', 'bbox']).to_pydict()
def tiles_of(s):
    w, h = size(s); lon, lat = lonlat(s, np.linspace(0, w, 65), np.linspace(0, h, 65)); got = []
    for name, code, box, (w0, s0, e0, n0) in zip(T['id'], T['proj:code'], T['proj:bbox'], T['bbox']):
        if e0 < w0 or not ((lon > w0 - .4) & (lon < e0 + .4) & (lat > s0 - .4) & (lat < n0 + .4)).any(): continue
        to = pyproj.Transformer.from_crs(4326, code, always_xy=True); e, n = to.transform(lon, lat)
        near = (e > box[0] - 3e4) & (e < box[2] + 3e4) & (n > box[1] - 3e4) & (n < box[3] + 3e4)
        if near.any(): got.append((name.split('_Q')[1][2:], code, box))
    return got
def fetch(job):
    import rasterio
    from rasterio.windows import Window
    tile, copy, window = job; to = f'{HELD}{tile}-{copy}.npz'
    if os.path.exists(to): return 0
    for wait in (1, 3, 8, 20, 0):
        try:
            bands = []
            for band in ('B04', 'B03', 'B02'):
                with rasterio.open(f'/vsicurl/{BASE}{YEAR}/{Q}/{tile}/{band}.tif', **({'overview_level': copy - 1} if copy else {})) as d:
                    win = None
                    if window:
                        c0, r0, c1, r1 = window; f = d.transform
                        x0, y0 = max(0, int((c0 - f[2]) / f[0]) - 8), max(0, int((r1 - f[5]) / f[4]) - 8); x1, y1 = min(d.width, int((c1 - f[2]) / f[0]) + 9), min(d.height, int((r0 - f[5]) / f[4]) + 9)
                        if x1 <= x0 or y1 <= y0: return 0
                        win = Window(x0, y0, x1 - x0, y1 - y0)
                    bands.append(d.read(1, window=win)); t = d.window_transform(win) if win else d.transform
            np.savez(to, seen=np.stack(bands), transform=np.array(t)[:6]); return os.path.getsize(to)
        except Exception as e:
            why = e; time.sleep(wait)
    print('failed', tile, str(why)[:120], flush=True); return 0
def fetch_all(levels):
    jobs = {}
    for s in SHEETS:
        if s['level'] not in levels: continue
        copy = COPY[s['level']]; w, h = size(s); lon, lat = lonlat(s, np.linspace(0, w, 33), np.linspace(0, h, 33))
        for tile, code, box in tiles_of(s):
            window = None
            if copy <= 2:
                to = pyproj.Transformer.from_crs(4326, code, always_xy=True); e, n = to.transform(lon, lat); window = (e.min(), n.min(), e.max(), n.max())
            jobs[tile, copy] = (tile, copy, window)
    t = time.time(); total = 0; print(len(jobs), 'pictures', flush=True)
    with cf.ThreadPoolExecutor(24) as pool:
        for i, n in enumerate(pool.map(fetch, jobs.values())):
            total += n
            if i % 100 == 99: print(i + 1, round(total / 1e6), 'MB', round(time.time() - t), 's', flush=True)
    print('done', round(total / 1e6), 'MB', round(time.time() - t), 's', flush=True)
STEP = 16
def lay(s):
    t0 = time.time(); copy = COPY[s['level']]; w, h = size(s)
    fine = {6: 2, 5: 4}.get(s['level'], 1); W, H = w * fine, h * fine       # the coarser levels are the mean of finer places
    cols, rows = np.arange(0, W // STEP + 2) * STEP / fine, np.arange(0, H // STEP + 2) * STEP / fine; lon, lat = lonlat(s, cols, rows)
    total, weight = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
    for tile, code, box in tiles_of(s):
        path = f'{HELD}{tile}-{copy}.npz'
        if not os.path.exists(path): continue
        e, n = pyproj.Transformer.from_crs(4326, code, always_xy=True).transform(lon, lat)
        inside = np.minimum(np.minimum(e - box[0], box[2] - e), np.minimum(n - box[1], box[3] - n)); near = inside > -2e4
        if not (inside > 0).any() and not near.any(): continue
        r, c = np.nonzero(near); r0, r1 = max(r.min() - 1, 0), min(r.max() + 1, len(rows) - 1); c0, c1 = max(c.min() - 1, 0), min(c.max() + 1, len(cols) - 1)
        if r1 <= r0 or c1 <= c0: continue
        held = np.load(path); a, f = held['seen'], held['transform']; known = (a.min(0) > -3000)
        sub = (slice(r0, r1 + 1), slice(c0, c1 + 1)); hh, ww = min((r1 - r0) * STEP, H - r0 * STEP), min((c1 - c0) * STEP, W - c0 * STEP)
        if hh <= 0 or ww <= 0: continue
        gx, gy = np.meshgrid((np.arange(ww, dtype=np.float32) + .5) / STEP, (np.arange(hh, dtype=np.float32) + .5) / STEP)
        up = lambda q: cv2.remap(q.astype(np.float32), gx, gy, cv2.INTER_LINEAR)
        X, Y, own = up((e[sub] - f[2]) / f[0] - .5), up((n[sub] - f[5]) / f[4] - .5), up(inside[sub])
        rgb = cv2.remap(np.where(known, a, 0).transpose(1, 2, 0).astype(np.float32) / 1e4, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        k = cv2.remap(known.astype(np.float32), X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT); k = np.where(k > .98, np.clip(own / 5000, .002, 1), 0)
        out = (slice(r0 * STEP, r0 * STEP + hh), slice(c0 * STEP, c0 * STEP + ww)); total[out] += rgb * k[..., None]; weight[out] += k
    rgb = total / np.maximum(weight, 1e-6)[..., None]; known = (weight > 0).astype(np.float32)
    if fine > 1:
        k = cv2.resize(known, (w, h), interpolation=cv2.INTER_AREA); rgb = cv2.resize(rgb * known[..., None], (w, h), interpolation=cv2.INTER_AREA) / np.maximum(k, 1e-6)[..., None]; known = k
    np.savez(f"{OUT}{s['level']}-{s['face']}.npz", rgb=np.clip(rgb, 0, 2).astype(np.float16), known=(known > .5))
    print(s['level'], s['face'], rgb.shape, 'known', (known > .5).mean().round(3), round(time.time() - t0, 1), 's', flush=True)
if __name__ == '__main__':
    levels = [int(a) for a in sys.argv[2:]]
    if sys.argv[1] == 'fetch': fetch_all(levels)
    else:
        with cf.ProcessPoolExecutor(3) as pool: list(pool.map(lay, [s for s in SHEETS if s['level'] in levels]))
