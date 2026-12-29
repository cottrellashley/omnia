"""New York as it is seen from above, out of the outlines of its buildings and streets, in the colours that a satellite saw.

city.py colours      fetches and lays the 10 m colours over the canvas
city.py outlines     lays the outlines: how much of each pixel is roof, street or pavement, and how high the roofs are
The canvas is a sheet of level 12 (9.5 m a pixel) that covers all outlines."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, math, json, concurrent.futures as cf
import numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES
cv2.setNumThreads(1)
O = (WORK + 'newyork/outlines/'); OUT = (WORK + 'newyork/city/'); os.makedirs(OUT, exist_ok=True)
FACE, LEVEL = 3, 12; BOX = (-74.345, 40.49, -73.67, 40.93)
def shares(lon, lat):
    """How far places are to the right and up on the face, as shares of it."""
    lon, lat = np.radians(np.asarray(lon, np.float64)), np.radians(np.asarray(lat, np.float64)); c = np.cos(lat)
    d = np.stack([c * np.cos(lon), c * np.sin(lon), np.sin(lat)], -1); m, r, u = (np.array(a, np.float64) for a in FACES[FACE])
    depth = d @ m; return .5 + np.arctan(d @ r / depth) / (np.pi / 2), .5 + np.arctan(d @ u / depth) / (np.pi / 2)
def canvas():
    lon, lat = np.meshgrid(np.linspace(BOX[0], BOX[2], 60), np.linspace(BOX[1], BOX[3], 60)); a, b = shares(lon, lat); n = 2 ** LEVEL
    # Its corners lie on tiles of level 9, so that it can be halved three times.
    k = 8; x0, x1 = int(a.min() * n) // k * k, -(-int(a.max() * n + 1) // k) * k; y0, y1 = int(b.min() * n) // k * k, -(-int(b.max() * n + 1) // k) * k
    return dict(face=FACE, level=LEVEL, x=x0, y=y0, across=x1 - x0, up=y1 - y0)
S = canvas(); W, H = S['across'] * 256, S['up'] * 256
def pixels(lon, lat):
    """Columns and rows of the canvas, from its left and its top."""
    a, b = shares(lon, lat); n = 256 * 2 ** LEVEL; return a * n - S['x'] * 256, (S['y'] + S['up']) * 256 - b * n
FINE = 4                               # each pixel is worked out in 4 by 4
WIDE = dict(motorway=26, trunk=22, primary=17, secondary=14, tertiary=11, residential=8.5, unclassified=8, living_street=6, service=4.5, pedestrian=6, unknown=6)
METRE = (np.pi / 2 * 6371000) / (256 * 2 ** LEVEL)            # metres in a pixel of the canvas, in the middle of the face
def rings(table):
    """The outer rings of all outlines in pixels, one after another, with where each begins."""
    import shapely
    g = shapely.from_wkb(table['geometry'].to_pylist()); parts, of = shapely.get_parts(g, return_index=True)
    outer = shapely.get_exterior_ring(parts); xy, at = shapely.get_coordinates(outer, return_index=True); x, y = pixels(xy[:, 0], xy[:, 1])
    starts = np.searchsorted(at, np.arange(len(outer) + 1)); inner = shapely.get_num_interior_rings(parts)
    return np.stack([x, y], -1), starts, of, parts, inner
def lines(table):
    import shapely
    g = shapely.from_wkb(table['geometry'].to_pylist()); parts, of = shapely.get_parts(g, return_index=True)
    xy, at = shapely.get_coordinates(parts, return_index=True); x, y = pixels(xy[:, 0], xy[:, 1]); return np.stack([x, y], -1), np.searchsorted(at, np.arange(len(parts) + 1)), of
SHIFT = 4; ONE = FINE * (1 << SHIFT)
BLOCK = 1024                           # so many pixels of the canvas are worked out at a time, each way
def halved(a): return cv2.resize(a, (BLOCK, BLOCK), interpolation=cv2.INTER_AREA)
def block(job):
    bx, by = job; x0, y0 = bx * BLOCK, by * BLOCK; d = np.load(OUT + 'rings.npz', mmap_mode=None) if False else DATA
    P, starts, box, height, holes, hstarts = d['P'], d['starts'], d['box'], d['height'], d['HP'], d['hstarts']
    m = 8; near = np.nonzero((box[:, 0] < x0 + BLOCK + m) & (box[:, 2] > x0 - m) & (box[:, 1] < y0 + BLOCK + m) & (box[:, 3] > y0 - m))[0]
    side = BLOCK * FINE; roof = np.zeros((side, side), np.uint8); high = np.zeros((side, side), np.float32); which = np.zeros((side, side), np.int32)
    order = near[np.argsort(height[near], kind='stable')]
    for i in order:
        p = np.round((P[starts[i]:starts[i + 1]] - (x0, y0)) * ONE - (1 << SHIFT) / 2).astype(np.int32)[None]
        cv2.fillPoly(roof, p, 1, cv2.LINE_8, SHIFT); cv2.fillPoly(high, p, float(height[i]), cv2.LINE_8, SHIFT); cv2.fillPoly(which, p, int(i) + 1, cv2.LINE_8, SHIFT)
    hb = d['hbox']; nh = np.nonzero((hb[:, 0] < x0 + BLOCK) & (hb[:, 2] > x0) & (hb[:, 1] < y0 + BLOCK) & (hb[:, 3] > y0))[0]
    for i in nh:
        p = np.round((holes[hstarts[i]:hstarts[i + 1]] - (x0, y0)) * ONE - (1 << SHIFT) / 2).astype(np.int32)[None]
        cv2.fillPoly(roof, p, 0, cv2.LINE_8, SHIFT); cv2.fillPoly(high, p, 0., cv2.LINE_8, SHIFT); cv2.fillPoly(which, p, 0, cv2.LINE_8, SHIFT)
    street = np.zeros((side, side), np.uint8); LP, ls, lb, lw = d['LP'], d['ls'], d['lbox'], d['lwide']
    nl = np.nonzero((lb[:, 0] < x0 + BLOCK + m) & (lb[:, 2] > x0 - m) & (lb[:, 1] < y0 + BLOCK + m) & (lb[:, 3] > y0 - m))[0]
    for i in nl:
        p = np.round((LP[ls[i]:ls[i + 1]] - (x0, y0)) * ONE - (1 << SHIFT) / 2).astype(np.int32)[None]
        cv2.polylines(street, p, False, 1, max(1, int(round(lw[i] / METRE * FINE))), cv2.LINE_8, SHIFT)
    street = street * (1 - roof)
    return bx, by, halved(roof.astype(np.float32)), halved(street.astype(np.float32)), halved(high * roof), which[FINE // 2::FINE, FINE // 2::FINE]
DATA = {}
def outlines():
    import pyarrow.parquet as pq
    t = time.time(); b = pq.read_table(O + 'building.parquet', columns=['geometry', 'height', 'num_floors'])
    import shapely
    P, starts, of, parts, inner = rings(b); h = np.array([v if v is not None else np.nan for v in b['height'].to_pylist()], np.float32); f = np.array([v if v is not None else np.nan for v in b['num_floors'].to_pylist()], np.float32)
    h = np.where(np.isfinite(h), h, np.where(np.isfinite(f), 3.2 * f, 6.5))[of]; print(len(parts), 'outlines', round(time.time() - t, 1), 's', flush=True)
    lo, hi = np.minimum.reduceat(P, starts[:-1]), np.maximum.reduceat(P, starts[:-1])
    with_holes = parts[inner > 0]; hr = shapely.get_rings(with_holes, return_index=True) if len(with_holes) else (np.array([]), np.array([]))
    first = np.r_[True, hr[1][1:] != hr[1][:-1]]; hr = hr[0][~first]; xy, at = shapely.get_coordinates(hr, return_index=True); hx, hy = pixels(xy[:, 0], xy[:, 1]); HP = np.stack([hx, hy], -1); hs = np.searchsorted(at, np.arange(len(hr) + 1))
    s = pq.read_table(O + 'segment_flags.parquet', columns=['geometry', 'class', 'subtype', 'road_flags']); kind = np.array([k or '' for k in s['class'].to_pylist()]); under = np.array([('is_tunnel' in str(k)) for k in s['road_flags'].to_pylist()])
    keep = np.isin(kind, list(WIDE)) & (np.array(s['subtype'].to_pylist()) == 'road') & ~under; s = s.filter(keep); kind = kind[keep]; print(keep.sum(), 'streets, in tunnels', under.sum())
    LP, ls, lof = lines(s); wide = np.array([WIDE[k] for k in kind], np.float32)[lof]
    DATA.update(P=P, starts=starts, box=np.concatenate([lo, hi], -1), height=h, HP=HP, hstarts=hs, hbox=np.concatenate([np.minimum.reduceat(HP, hs[:-1]), np.maximum.reduceat(HP, hs[:-1])], -1),
                LP=LP, ls=ls, lbox=np.concatenate([np.minimum.reduceat(LP, ls[:-1]), np.maximum.reduceat(LP, ls[:-1])], -1), lwide=wide)
    print('read', round(time.time() - t, 1), 's', flush=True)
    roof, street, high, which = (np.zeros((H, W), k) for k in (np.float32, np.float32, np.float32, np.int32))
    jobs = [(x, y) for y in range(-(-H // BLOCK)) for x in range(-(-W // BLOCK))]
    with cf.ProcessPoolExecutor(4) as pool:
        for bx, by, r, s_, hh, wh in pool.map(block, jobs):
            to = (slice(by * BLOCK, min(H, (by + 1) * BLOCK)), slice(bx * BLOCK, min(W, (bx + 1) * BLOCK))); k = (to[0].stop - to[0].start, to[1].stop - to[1].start)
            for a, v in ((roof, r), (street, s_), (high, hh), (which, wh)): a[to] = v[:k[0], :k[1]]
    np.savez(OUT + 'outlines.npz', roof=roof.astype(np.float16), street=street.astype(np.float16), high=high.astype(np.float16), which=which); print('laid', roof.shape, 'roofs', roof.mean().round(3), 'streets', street.mean().round(3), round(time.time() - t, 1), 's')
if __name__ == '__main__':
    print(S, W, H, 'a pixel is', round(METRE, 2), 'm')
    if sys.argv[1] == 'outlines': outlines()
    if sys.argv[1] == 'colours':
        import finer
        finer.HELD = (WORK + 'maps/quarterly/city/'); os.makedirs(finer.HELD, exist_ok=True); finer.OUT = OUT; finer.SHEETS = [S]
        finer.fetch_all([LEVEL]); finer.lay(S)
