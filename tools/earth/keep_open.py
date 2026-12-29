"""keep_open.py <name> ... : keeps the Harlem River open on the shores that shores.py has written, from the Hudson to Hell Gate.

A river that is told as narrow as it is gets lost where it bends, and under a bridge as wide as a street of houses. So the way with the least land on it is looked for, and water at least 2.2 pixels wide laid along it. Where the river is wider than that nothing changes."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, json, numpy as np, cv2
NAMES = sys.argv[1:]
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from way import spot, way
from see_source import sheet
NEW = (WORK + 'waters/new/'); HALF = 1.1
# Along the river, from its mouth on the Hudson to Hell Gate.
RIVER = [(-73.9245, 40.8782), (-73.9107, 40.8734), (-73.9205, 40.8590), (-73.9285, 40.8455), (-73.9340, 40.8300), (-73.9318, 40.8130), (-73.9290, 40.8020)]
def kept_open(name):
    s = sheet(name)[0]; shore = np.load(f'{NEW}{name}.npz')['shore'].astype(np.float32); n = 256 << s['level']; h, w = shore.shape
    at = lambda lon, lat: (lambda p: (int(p[1] * n - (n - (s['y'] + s['up']) * 256) + 4), int(p[0] * n - s['x'] * 256 + 4)))(spot(lon, lat))
    points = [at(*p) for p in RIVER]; pad = 12; y0, y1 = min(p[0] for p in points) - pad, max(p[0] for p in points) + pad; x0, x1 = min(p[1] for p in points) - pad, max(p[1] for p in points) + pad
    if y0 < 0 or x0 < 0 or y1 > h or x1 > w: return print(name, 'does not hold the river')
    c = shore[y0:y1, x0:x1]; cost = np.maximum(c + 1.5, 0) ** 2 + .05; on = np.ones(c.shape, np.uint8)
    for a, b in zip(points, points[1:]):
        for y, x in way(cost, (a[0] - y0, a[1] - x0), (b[0] - y0, b[1] - x0), True): on[y, x] = 0
    # Under a bridge as wide as a few pixels all is told as land, and folding would close a channel of the usual width there.
    new = c
    for line, half in ((on, HALF), (np.where(c > .2, on, 1).astype(np.uint8), HALF + .6)):
        if line.all(): continue
        far = cv2.distanceTransform(line, cv2.DIST_L2, 5); far[line == 0] = 0; new = np.minimum(new, np.where(far < 3, far - half, 99))
    changed = int((new < c - .05).sum())
    shore[y0:y1, x0:x1] = new; np.savez(f'{NEW}{name}.npz', shore=shore.astype(np.float16)); print(name, 'pixels lowered', changed)
if __name__ == '__main__':
    for name in NAMES: kept_open(name)
