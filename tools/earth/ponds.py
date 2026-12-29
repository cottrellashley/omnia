"""Takes ponds off the shores that no map of water knows: dark shadows between towers, which a machine took for water.

ponds.py <folder with pictures/> <level> ...    changes how far the shore is in <level>-3-colour.png"""
import sys, json, hashlib, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
import city, shapely, pyarrow.parquet as pq
folder = sys.argv[1]; w = pq.read_table(city.O + 'water.parquet', columns=['geometry', 'subtype', 'class']); g = shapely.from_wkb(w['geometry'].to_pylist())
kind = np.array([str(k) for k in w['class'].to_pylist()]); parts, of = shapely.get_parts(g, return_index=True); poly = shapely.get_type_id(parts) == 3; parts = parts[poly]
xy, at = shapely.get_coordinates(shapely.get_exterior_ring(parts), return_index=True); x, y = city.pixels(xy[:, 0], xy[:, 1]); starts = np.searchsorted(at, np.arange(len(parts) + 1)); print(len(parts), 'waters')
water = np.zeros((city.H, city.W), np.uint8)
for i in range(len(parts)): cv2.fillPoly(water, [np.round(np.stack([x, y], -1)[starts[i]:starts[i + 1]] * 16 - 8).astype(np.int32)], 1, cv2.LINE_8, 4)
roof = np.load(city.OUT + 'roof.npy', mmap_mode='r')
for level in (int(a) for a in sys.argv[2:]):
    path = f'{folder}/pictures/{level}-3'; s = json.load(open(path + '.json')); a = cv2.imread(path + '-colour.png', -1); h, wide = a.shape[:2]; many = 2 ** (12 - level); S = city.S
    x0, y0 = S['x'] * 256 // many - s['x'] * 256 + 4, (s['y'] + s['up']) * 256 - (S['y'] + S['up']) * 256 // many + 4; cw, ch = city.W // many, city.H // many; X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(wide, x0 + cw), min(h, y0 + ch)
    cut = (slice((Y0 - y0) * many, (Y1 - y0) * many), slice((X0 - x0) * many, (X1 - x0) * many)); small = lambda q: cv2.resize(np.array(q[cut]).astype(np.float32), (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)
    known, built = small(water), cv2.GaussianBlur(small(roof), (0, 0), max(1, 12 / many)); shore = a[Y0:Y1, X0:X1, 3]; wet = (shore < 128).astype(np.uint8); n, label, stats, _ = cv2.connectedComponentsWithStats(wet, connectivity=8)
    share = np.bincount(label.ravel(), known.ravel(), minlength=n) / np.maximum(stats[:, 4], 1); town = np.bincount(label.ravel(), built.ravel(), minlength=n) / np.maximum(stats[:, 4], 1)
    drop = (stats[:, 4] < 6000 / many ** 2) & (share < .15) & (town > .12); drop[0] = False
    keep = wet * (1 - drop[label].astype(np.uint8)); far = cv2.distanceTransform(1 - keep, cv2.DIST_L2, 5); was = cv2.distanceTransform(1 - wet, cv2.DIST_L2, 5); new = np.clip(np.round(127.5 + 8 * (far - .5)), 128, 255).astype(np.uint8)
    change = (far > was + .01); shore = np.where(change, np.maximum(new, shore), shore); a[Y0:Y1, X0:X1, 3] = shore; cv2.imwrite(path + '-colour.png', a, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    s['colour hash'] = hashlib.sha256(open(path + '-colour.png', 'rb').read()).hexdigest()[:32]; json.dump(s, open(path + '.json', 'w')); print(level, 'taken off', int(drop.sum()), 'of', n - 1, 'pixels changed', int(change.sum()))
