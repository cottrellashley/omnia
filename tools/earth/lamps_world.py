"""The light that people make at night, all over the world: how much is built on says where, and NASA's night says how much.

lamps_world.py grid          writes times/built.npy (share built on, in 1/75 of a degree) and times/light.npy (the root of the light)
lamps_world.py face <n> ...  writes times/base/whole-<n>.npy, which lamps_globe.py joins with the sheets round New York"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, glob, time, numpy as np, cv2
from PIL import Image
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES, ways, places
cv2.setNumThreads(1); T = (WORK + 'times/'); PER = 75; W, H = 360 * PER, 180 * PER; HALO = 40
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def night():
    im = np.asarray(Image.open((WORK + 'maps/x-globe/package/example/img/earth-night.jpg')).convert('RGB')).astype(np.float32) / 255
    return np.clip(im[..., 0] - .32 * im[..., 2] - .03, 0, None) / .22
def grid():
    t = time.time(); b = np.lib.format.open_memmap(T + 'built.npy', 'w+', np.uint8, (H, W)); b[:] = 0
    for p in glob.glob(T + 'built-world/*.npz'):
        x, y = map(int, os.path.basename(p)[:-4].split('_')); a = np.load(p)['built'].astype(np.float32); b[(90 - y - 3) * PER:(90 - y) * PER, (x + 180) * PER:(x + 183) * PER] = np.round(cv2.resize(a, (3 * PER, 3 * PER), interpolation=cv2.INTER_AREA))
    print('built', round(time.time() - t, 1), 's', flush=True); return b
def rows(b, r0, r1):
    """Some rows of the grid with what lies round them, as shares."""
    r = np.clip(np.arange(r0 - HALO, r1 + HALO), 0, H - 1); a = b[r[0]:r[-1] + 1].astype(np.float32) / 255; a = np.pad(a, ((max(0, HALO - r0), max(0, r1 + HALO - H)), (0, 0)), 'edge') if len(a) < len(r) else a
    return np.concatenate([a[:, -HALO:], a, a[:, :HALO]], 1)
def blur(a, km, lat):
    """Wide the same number of kilometres each way, at the latitude of the middle of these rows."""
    s = km / (111.2 / PER); return cv2.GaussianBlur(a, (0, 0), min(s / max(np.cos(np.radians(lat)), .2), HALO / 2.5), sigmaY=s)
def usual(b, n):
    """How bright NASA's picture is where so much is built on, in North America and Europe."""
    small = cv2.resize(np.asarray(b), (4096, 2048), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; small = cv2.GaussianBlur(small, (0, 0), 1.0); la = 90 - (np.arange(2048) + .5) / 2048 * 180; lo = (np.arange(4096) + .5) / 4096 * 360 - 180
    rich = ((la[:, None] > 30) & (la[:, None] < 56) & (((lo > -125) & (lo < -66)) | ((lo > -9) & (lo < 20)))); edges = np.array([0, .002, .005, .01, .02, .04, .07, .12, .2, .35, .6, 1.01]); m = [np.median(n[rich & (small >= a) & (small < c)]) for a, c in zip(edges[:-1], edges[1:])]
    print('usual', list(zip(edges.round(3), np.round(m, 3))), flush=True); return (edges[:-1] + edges[1:]) / 2, np.maximum.accumulate(np.array(m)), small
MOST, ALL = .5, .5
def light(a, n, lat, usual_):
    """The light of spots out of how much of them is built on. A dense city gives more for each house than a village does."""
    dense = blur(a, 2.0, lat); wide = blur(a, 7.0, lat); mids, m, _ = usual_; own = np.interp(wide, mids, m)
    f = np.clip((n + .02) / (own + .02), .04, 1.35); return MOST * a ** .85 * dense ** .3 * (.40 + 1.05 * wide) * f
if __name__ == '__main__' and sys.argv[1] == 'grid':
    b = grid(); n = cv2.GaussianBlur(night(), (0, 0), .8); u = usual(b, n); out = np.lib.format.open_memmap(T + 'light.npy', 'w+', np.uint16, (H, W)); t = time.time()
    np.savez(T + 'usual.npz', mids=u[0], m=u[1])
    for r0 in range(0, H, 750):
        a = rows(b, r0, r0 + 750); lat = 90 - (r0 + 375) / PER; gx = ((np.arange(a.shape[1]) - HALO + .5) / W * 4096 - .5) % 4096; gy = np.clip((np.arange(a.shape[0]) + r0 - HALO + .5) / H * 2048 - .5, 0, 2047)
        wide_n = np.concatenate([n, n[:, :2]], 1); m = cv2.remap(wide_n, np.broadcast_to(gx[None].astype(np.float32), a.shape).copy(), np.broadcast_to(gy[:, None].astype(np.float32), a.shape).copy(), cv2.INTER_LINEAR)
        l = light(a, m, lat, u)[HALO:-HALO, HALO:-HALO]; out[r0:r0 + 750] = np.round(np.sqrt(np.clip(l, 0, 1)) * 65535)
    print('light', round(time.time() - t, 1), 's', flush=True)
def lay(face, grid_, sub=4, S=2112, M=32, N=2048):
    """The mean of a grid of roots over each pixel of the ground of level 4, as light."""
    out = np.zeros((S, S), np.float32)
    for r in range(0, S, 264):
        at = lambda k, c: (np.arange(k * sub, (k + c) * sub) + .5) / sub * 2      # `ways` counts the pixels of the colour
        lon, lat = places(ways(face, at(r, 264), at(0, S))); y = np.clip(((90 - lat) * PER).astype(np.int64), 0, H - 1); x = ((lon + 180) * PER).astype(np.int64) % W
        v = (grid_[y, x].astype(np.float32) / 65535) ** 2 if grid_.dtype == np.uint16 else grid_[y, x].astype(np.float32) / 255; out[r:r + 264] = cv2.resize(v, (S, 264), interpolation=cv2.INTER_AREA)
    return out
if __name__ == '__main__' and sys.argv[1] == 'face':
    os.makedirs(T + 'base', exist_ok=True); g = np.load(T + 'light.npy', mmap_mode='r'); b = np.load(T + 'built.npy', mmap_mode='r')
    for face in map(int, sys.argv[2:]):
        t = time.time(); l = lay(face, g) * ALL; np.save(f'{T}base/whole-{face}.npy', np.sqrt(l).astype(np.float16)); q = lay(face, b); np.save(f'{T}built-whole-{face}.npy', q.astype(np.float16)); print(face, 'mean', l.mean().round(5), 'most', l.max().round(3), round(time.time() - t, 1), 's', flush=True)
