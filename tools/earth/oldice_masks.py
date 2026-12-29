"""Lays the old ice of the mountains (GLACIMONTIS), and what the face holds today, on the pixels of the ground PNG of level 4.

oldice_masks.py <face> ...   writes <work>/oldice/face-N.npz"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2, shapefile, warnings
warnings.filterwarnings('ignore'); sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(1)
from globe import FACES, MADE, N, M, S
H = S // 2; F = 4; B = (WORK + 'oldice/')
def on_face(face, lon, lat):
    """Pixels of the ground PNG (from the middle of the first one), and how far a place stands before the face."""
    middle, right, up = (np.array(a, np.float64) for a in FACES[face]); lo, la = np.radians(lon), np.radians(lat)
    d = np.stack([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)], -1); z = d @ middle
    u, v = np.arctan2(d @ right, z) / (np.pi / 2) + .5, .5 - np.arctan2(d @ up, z) / (np.pi / 2)
    return (u * N + M) / 2 - .5, (v * N + M) / 2 - .5, z
if __name__ == '__main__':
    r = shapefile.Reader(B + 'glacimontis/FilteredReconstructedPaleoglaciers'); s = r.shape(0); p = np.array(s.points, np.float64); parts = list(s.parts) + [len(p)]
    R = 6378137.0; lon, lat = np.degrees(p[:, 0] / R), np.degrees(2 * np.arctan(np.exp(p[:, 1] / R)) - np.pi / 2); print('rings', len(parts) - 1, 'lat', lat.min(), lat.max())
    for face in map(int, sys.argv[1:]):
        t = time.time(); x, y, z = on_face(face, lon, lat); fine = np.zeros((H * F, H * F), np.uint8); rings = []
        for a, b in zip(parts[:-1], parts[1:]):
            if z[a:b].min() < .3: continue
            c, w = x[a:b], y[a:b]
            if c.max() < -1 or w.max() < -1 or c.min() > H or w.min() > H: continue
            rings.append(np.stack([np.round(((c + .5) * F - .5) * 16), np.round(((w + .5) * F - .5) * 16)], -1).astype(np.int32))
        if rings: cv2.fillPoly(fine, rings, 255, lineType=cv2.LINE_8, shift=4)
        old = cv2.resize(fine, (H, H), interpolation=cv2.INTER_AREA); del fine
        q = np.load(f'{MADE}planes-{face}.npz'); half = lambda n: cv2.resize(q[n].astype(np.float32), (H, H), interpolation=cv2.INTER_AREA)
        np.savez(f'{B}face-{face}.npz', old=old, ice=half('ice'), high=half('high'), deep=half('deep'), shore=half('shore') / 2)
        print(face, len(rings), 'rings', 'old ice', (old > 127).mean().round(4), 'today', (half('ice') > .5).mean().round(4), round(time.time() - t, 1), 's', flush=True)
