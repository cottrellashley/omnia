"""The streets round New York, as thin lines in the pixels of the ground of level 11 (38 m), out of Overture's segments.

One canvas for each sort of street: how many metres of it lie in a pixel. It covers the sheet of level 8 and a little more.
lamps_roads.py <so many at a time> <level of the pixels> <level of the sheet that it covers> <out>
reads the pieces that times/segments.json names. The last sort is every larger street that crosses on a bridge."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, json, time, numpy as np, cv2, shapely
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
import pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from globe import FACES
from lamps_where import SHEETS
cv2.setNumThreads(1); FACE = 3; LEVEL, COVERS = (int(a) for a in sys.argv[2:4]) if len(sys.argv) > 4 else (10, 8); s8 = next(s for s in SHEETS if s['level'] == COVERS); k = 2 ** (LEVEL - COVERS)
X0, Y0, W, H = s8['x'] * k * 128, s8['y'] * k * 128, s8['across'] * k * 128, s8['up'] * k * 128; ROUND = 64
SORTS = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 1, 'tertiary': 2, 'residential': 3, 'unclassified': 4, 'living_street': 3, 'service': 5}
def pixels(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat); c = np.cos(lat); d = np.stack([c * np.cos(lon), c * np.sin(lon), np.sin(lat)], -1); m, r, u = (np.array(a, np.float64) for a in FACES[FACE]); z = d @ m; n = 128 * 2 ** LEVEL
    return (.5 + np.arctan(d @ r / z) / (np.pi / 2)) * n - X0 + ROUND, (Y0 + H) - (.5 + np.arctan(d @ u / z) / (np.pi / 2)) * n + ROUND
SHAPE = (7, H + 2 * ROUND, W + 2 * ROUND)
if __name__ == '__main__':
    t = time.time(); s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None); jobs = [j for j in json.load(open((WORK + 'times/segments.json'))) if COVERS == 8 or (j[4] < -73.4 and j[6] > -74.6 and j[5] < 41.2 and j[7] > 40.2)]; total = np.zeros(SHAPE, np.float32); METRE = np.pi / 2 * 6.371e6 / (128 * 2 ** LEVEL)
    print(SHAPE, len(jobs), 'pieces', flush=True); bridges = []
    def read(j):
        for again in range(4):
            try: return pq.ParquetFile(s3.open_input_file(j[0])).read_row_group(j[1], columns=['geometry', 'class', 'subtype', 'road_flags'])
            except Exception as e:
                if again == 3: print(j[0][-24:], j[1], e, flush=True); return None
                time.sleep(1 + again)
    done = rows = 0
    with ThreadPoolExecutor(int(sys.argv[1])) as pool:
        for a in range(0, len(jobs), 24):
            for tab in pool.map(read, jobs[a:a + 24]):
                if tab is None: continue
                tab = tab.filter(pc.and_(pc.equal(tab['subtype'], 'road'), pc.is_in(tab['class'], value_set=__import__('pyarrow').array(list(SORTS)))))
                if tab.num_rows == 0: continue
                sort = np.array([SORTS[c] for c in tab['class'].to_pylist()]);  flags = np.array([str(f) if f else '' for f in tab['road_flags'].to_pylist()]); under = np.char.find(flags, 'tunnel') >= 0; over = np.char.find(flags, 'bridge') >= 0; sort = np.where(over & (sort <= 1), 6, sort)
                xy, at = shapely.get_coordinates(shapely.from_wkb(tab['geometry'].to_pylist()), return_index=True); x, y = pixels(xy[:, 0], xy[:, 1]); same = at[1:] == at[:-1]
                x0, y0, x1, y1 = x[:-1][same], y[:-1][same], x[1:][same], y[1:][same]; of = at[1:][same]; ok = ~under[of]; x0, y0, x1, y1, of = (q[ok] for q in (x0, y0, x1, y1, of)); long = np.hypot(x1 - x0, y1 - y0)
                # A line is laid as points a third of a pixel apart, and each point gives its metres to the four pixels round it.
                n = np.maximum(1, np.ceil(long * 3)).astype(np.int64); i = np.repeat(np.arange(len(n)), n); f = (np.arange(len(i)) - np.repeat(np.cumsum(n) - n, n) + .5) / n[i]
                px, py, w, so = x0[i] + f * (x1 - x0)[i] - .5, y0[i] + f * (y1 - y0)[i] - .5, (long / n)[i] * METRE, sort[of][i]; c, r = np.floor(px).astype(np.int64), np.floor(py).astype(np.int64); fx, fy = px - c, py - r; inside = (c >= 0) & (c < SHAPE[2] - 1) & (r >= 0) & (r < SHAPE[1] - 1)
                c, r, fx, fy, w, so = (q[inside] for q in (c, r, fx, fy, w, so))
                if len(c):
                    lo, hi = r.min(), r.max() + 2; flat = total[:, lo:hi].reshape(-1) if False else None; size = 7 * (hi - lo) * SHAPE[2]; part = np.zeros(size, np.float32)
                    for dc, dr, q in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): np.add.at(part, (so * (hi - lo) + r - lo + dr) * SHAPE[2] + c + dc, (w * q).astype(np.float32))
                    total[:, lo:hi] += part.reshape(7, hi - lo, SHAPE[2])
                rows += tab.num_rows
            done += 24; print(min(done, len(jobs)), 'pieces', round(rows / 1e6, 2), 'million streets', round(time.time() - t), 's', flush=True)
    np.save(sys.argv[4], total.astype(np.float16)); print('metres of each sort', total.sum((1, 2)).round(), round(time.time() - t), 's', flush=True)
