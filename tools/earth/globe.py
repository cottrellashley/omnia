"""The whole Earth on the six faces of a globe, 4096 pixels across a face and 64 round it (level 4, 2.4 km a pixel).

Colour from the Sentinel-2 mosaic of 120 m, the clearer of two dates at each place. Coasts, lakes, ice and towns from
Natural Earth. Heights and sea floor from the Terrain Tiles. Gives for each face a file with everything as plain numbers."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import glob, os, sys, time, numpy as np, cv2, pyproj
cv2.setNumThreads(1)
MADE, ZONES = (WORK + 'maps/made/'), (WORK + 'maps/sentinel/')
N, M = 4096, 64; S = N + 2 * M
FACES = [((1,0,0),(0,1,0),(0,0,1)), ((0,1,0),(-1,0,0),(0,0,1)), ((-1,0,0),(0,-1,0),(0,0,1)),
         ((0,-1,0),(1,0,0),(0,0,1)), ((0,0,1),(0,1,0),(-1,0,0)), ((0,0,-1),(0,1,0),(1,0,0))]
def ways(face, rows, cols):
    """Directions of points, told in pixels from the left and the top of the face with what lies round it."""
    middle, right, up = (np.array(a, np.float64) for a in FACES[face])
    u = np.tan(((cols - M) / N - 0.5) * np.pi / 2); v = np.tan((0.5 - (rows - M) / N) * np.pi / 2)
    d = middle + u[None, :, None] * right + v[:, None, None] * up
    return d / np.linalg.norm(d, axis=-1, keepdims=True)
def places(d): return np.degrees(np.arctan2(d[..., 1], d[..., 0])), np.degrees(np.arcsin(np.clip(d[..., 2], -1, 1)))
def box(zone):
    number, letter = int(zone[:-1]), zone[-1]; i = 'CDEFGHJKLMNPQRSTUVWX'.index(letter)
    west, east, south = -186 + 6 * number, -180 + 6 * number, -80 + 8 * i; north = 84 if letter == 'X' else south + 8
    west, east = {'31V': (0, 3), '32V': (3, 12), '31X': (0, 9), '33X': (9, 21), '35X': (21, 33), '37X': (33, 42)}.get(zone, (west, east))
    return west, east, south, north
STEP = 16
def satellite(face, date):
    """Red, green and blue as shares of the light, and how much of each pixel the mosaic knows."""
    at = np.arange(0, S + 1, STEP) + 0.0
    lon, lat = places(ways(face, at, at))                       # at the corners of blocks of 16 pixels
    total, weight = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32)
    for path in sorted(glob.glob(f'{ZONES}{date}-*.npz')):
        zone = os.path.basename(path)[:-4].split('-')[-1]
        try: west, east, south, north = box(zone)
        except ValueError: continue
        middle = (west + east) / 2; off = (lon - middle + 180) % 360 - 180
        inside = np.minimum(np.minimum(lat - south, north - lat), ((east - west) / 2 - np.abs(off)) * np.maximum(np.cos(np.radians(lat)), .02))
        near = inside > -0.4
        if not near.any(): continue
        r, c = np.nonzero(near); r0, r1 = max(r.min() - 1, 0), min(r.max() + 1, len(at) - 1); c0, c1 = max(c.min() - 1, 0), min(c.max() + 1, len(at) - 1)
        if r1 <= r0 or c1 <= c0: continue
        held = np.load(path); a, f = held['seen'], held['transform']
        to = pyproj.Transformer.from_crs(4326, int(held['epsg']), always_xy=True)
        sub = (slice(r0, r1 + 1), slice(c0, c1 + 1))
        e, n = to.transform(middle + np.clip(off[sub], -12, 12), lat[sub])
        px, py = ((e - f[2]) / f[0] - 0.5).astype(np.float32), ((n - f[5]) / f[4] - 0.5).astype(np.float32)
        h, w = (r1 - r0) * STEP, (c1 - c0) * STEP
        gx, gy = np.meshgrid((np.arange(w, dtype=np.float32) + 0.5) / STEP, (np.arange(h, dtype=np.float32) + 0.5) / STEP)
        fine = lambda q: cv2.remap(q.astype(np.float32), gx, gy, cv2.INTER_LINEAR)
        X, Y, own = fine(px), fine(py), fine(inside[sub])
        known = (a.min(0) > 0).astype(np.float32)
        rgb = cv2.remap(a.transpose(1, 2, 0).astype(np.float32) / 1e4, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        k = cv2.remap(known, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        k = np.where(k > 0.98, np.clip(0.5 + own / 0.3, 0.002, 1) * (own > -0.4), 0)
        out = (slice(r0 * STEP, r1 * STEP), slice(c0 * STEP, c1 * STEP))
        total[out] += rgb * k[..., None]; weight[out] += k
    return total / np.maximum(weight, 1e-6)[..., None], weight > 0
def outlines(face):
    """At twice the fineness: land, lakes, ice and towns, as bits."""
    bits = np.load(MADE + 'bits.npy', mmap_mode='r'); H, W = bits.shape; out = np.empty((2 * S, 2 * S), np.uint8)
    for r in range(0, 2 * S, 1056):
        lon, lat = places(ways(face, (np.arange(r, r + 1056) + 0.5) / 2, (np.arange(2 * S) + 0.5) / 2))
        y = np.clip(((90 - lat) * H / 180).astype(np.int64), 0, H - 1); x = ((lon + 180) * W / 360).astype(np.int64) % W
        out[r:r + 1056] = bits[y, x]
    return out
def shrunk(a): return cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2), interpolation=cv2.INTER_AREA)
def signed(inside2):
    """How far the edge is in pixels of level 4, more than 0 inside, from a mask of twice the fineness."""
    i = cv2.distanceTransform(inside2, cv2.DIST_L2, 5); o = cv2.distanceTransform(1 - inside2, cv2.DIST_L2, 5)
    return shrunk(np.where(inside2 > 0, i - 0.5, 0.5 - o).astype(np.float32)) / 2
def heights(face):
    """Metres over the sea, and under it, as the mean of four points of each pixel."""
    a = np.load(MADE + 'heights.npy', mmap_mode='r'); out = np.zeros((S, S), np.float32)
    small = [np.asarray(a)]
    for _ in range(3): small.append(shrunk(small[-1]))
    for r in range(0, S, 528):
        lon, lat = places(ways(face, (np.arange(2 * r, 2 * r + 1056) + 0.5) / 2, (np.arange(2 * S) + 0.5) / 2))
        la = np.radians(np.clip(lat, -85, 85)); x, y = (lon + 180) / 360, (1 - np.arcsinh(np.tan(la)) / np.pi) / 2
        # The tiles grow finer toward the poles, so there a smaller copy is read.
        k = np.clip(np.round(np.log2(1 / np.cos(la))), 0, 3); got = np.zeros(lon.shape, np.float32)
        for level in range(4):
            here = k == level
            if not here.any(): continue
            q = small[level]; n = q.shape[0]
            v = cv2.remap(q, (x * n - 0.5).astype(np.float32), (y * n - 0.5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            got[here] = v[here]
        out[r:r + 528] = shrunk(got)
    return out
if __name__ == '__main__':
    for face in map(int, sys.argv[1:]):
        t = time.time(); say = lambda *q: print(face, *q, round(time.time() - t, 1), 's', flush=True)
        summer, k1 = satellite(face, '2020-8-12'); say('north summer', k1.mean().round(3))
        winter, k2 = satellite(face, '2020-2-11'); say('south summer', k2.mean().round(3))
        two = outlines(face); say('outlines')
        land2 = ((two & 1) > 0) & ((two & 2) == 0)
        shore = signed(land2.astype(np.uint8)); say('shore')
        share = lambda bit: shrunk(((two & bit) > 0).astype(np.float32))
        high = heights(face); say('heights', high.min().round(), high.max().round())
        half = np.float16
        np.savez(f'{MADE}face-{face}.npz', summer=np.dstack([summer, k1]).astype(half), winter=np.dstack([winter, k2]).astype(half),
                 shore=shore.astype(half), lake=share(2).astype(half), ice=share(4).astype(half), town=share(8).astype(half), high=high.astype(np.float32))
        say('written')
