"""How far each spot is from the middle of a large river, in pixels of level 4, for each face."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2, shapefile
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES, N, M, S, MADE, shrunk
X = (WORK + 'maps/natural-earth/x/ne_10m_rivers_lake_centerlines/ne_10m_rivers_lake_centerlines.shp')
r = shapefile.Reader(X, encoding='utf-8', encodingErrors='replace'); names = [f[0].lower() for f in r.fields[1:]]
# Smaller perennial rivers are kept separately. Only the finest global sheet uses them.
tributaries = '--tributaries' in sys.argv
if tributaries: sys.argv.remove('--tributaries')
lines = []
for s in r.iterShapeRecords():
    q = dict(zip(names, s.record))
    if s.shape.shapeType == 0 or 'Lake' in str(q['featurecla']): continue
    if tributaries:
        if q['scalerank'] <= 6 or q['featurecla'] != 'River': continue
    elif q['scalerank'] > 6: continue
    p = np.array(s.shape.points); parts = list(s.shape.parts) + [len(p)]
    for a, b in zip(parts, parts[1:]):
        if b - a > 1: lines.append((q['scalerank'], np.radians(p[a:b])))
print(len(lines), 'pieces of rivers')
for face in map(int, sys.argv[1:]):
    middle, right, up = (np.array(a, float) for a in FACES[face]); im = np.full((2 * S, 2 * S), 255, np.uint8)
    for rank, q in lines:
        d = np.stack([np.cos(q[:, 1]) * np.cos(q[:, 0]), np.cos(q[:, 1]) * np.sin(q[:, 0]), np.sin(q[:, 1])], 1); w = d @ middle
        if (w > 0.35).sum() < 2: continue
        u, v = np.arctan2(d @ right, w) / (np.pi / 2) + .5, .5 - np.arctan2(d @ up, w) / (np.pi / 2)
        xy = np.stack([u * N + M, v * N + M], 1) * 2 - 0.5; ok = (w > 0.35) & (np.abs(xy - S) < 1.3 * S).all(1)
        for a, b, k in zip(xy[:-1], xy[1:], ok[:-1] & ok[1:]):
            if k and np.abs(a - b).max() < 400: cv2.line(im, tuple(np.round(a * 16).astype(int)), tuple(np.round(b * 16).astype(int)), 0, 1, cv2.LINE_8, 4)
    far = shrunk(cv2.distanceTransform(im, cv2.DIST_L2, 5)) / 2
    if tributaries:
        # Keep two extra distance samples round the face, as sheets.py does.
        ground = shrunk(far[M-4:M+N+4, M-4:M+N+4])
        np.clip(np.rint(32 * ground), 0, 255).astype(np.uint8).tofile(f'{MADE}tributaries-{face}.bin')
    else:
        np.save(f'{MADE}river-{face}.npy', np.minimum(far, 60).astype(np.float16))
    print(face, (far < 1).mean().round(4), flush=True)
