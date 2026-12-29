"""How deep the sea is and how much of its floor shows through, on the half pixels of level 4, for each face.

planes.py <face> ...     -> sea/planes-N.npz: `deep` (the number of the depth: .16 at the shore, 1 at 160 m and in a basin that keeps its water, 0 for a lake or a river), `gives` (above 0 the root of the light of the floor, below 0 that of mud), `wet` (the share of water)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N, ways, places
from snow_ice import half
from colour import blur
from times import runs_on
cv2.setNumThreads(1); OUT = (WORK + 'times/sea/'); DEEPEST = 160
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def number_of(metres): return .16 + .84 * np.clip(metres / DEEPEST, 0, 1)
def mercator(grid, lon, lat):
    n = grid.shape[0]; la = np.radians(np.clip(lat, -84.9, 84.9)); x, y = (lon + 180) / 360 * n - .5, (1 - np.arcsinh(np.tan(la)) / np.pi) / 2 * n - .5
    return cv2.remap(grid, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def seen_in(face, shore, depth, lat):
    """What the water of a place gives back to a satellite, beside the blue of deep water: the light of its floor, against white sand at
    no depth, and that of mud, against the thickest. Clear water over a floor loses its red first and keeps its blue. Mud gives back more
    green and red than blue. No floor is seen under 40 m. Haze lifts all three alike, so only differences between them count."""
    wet = shore < -1.6; known = np.zeros((S, S), bool); clear_, mud_, times_ = (np.zeros((S, S), np.float32) for _ in range(3))
    for q in ('Q3', 'Q1'):
        z = np.load(f'{MADE}2025.{q}-{face}.npz'); rgb, k = z['rgb'].astype(np.float32), z['known'] > .5; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        green = np.maximum(g, 1e-3); thick = step(r / green, .4, .6) * (1 - step(b / green, .84, .95)); here = k & wet
        clear_ = np.maximum(clear_, np.where(here, (g - r - .008) * (1 - thick), 0))
        mud_ += np.where(here, np.clip((g - b - .004) / .036, 0, 1) * step(g, .03, .08), 0); times_ += here; known |= k
    # A pixel that a shore runs through has the green of the land in it, so the open water beside it tells.
    w = blur(wet.astype(np.float32), 1.2); over = lambda a: blur(a * wet, 1.2) / np.maximum(w, .02) * (w > .02)
    told, mud = over(clear_), over(mud_ / np.maximum(times_, 1)); trust = np.clip(blur(known.astype(np.float32), 3) * 2 - .8, 0, 1)
    shows = np.clip(step(told, .004, .012) * told / .30, 0, 1) * (1 - step(depth, 25, 40)) * (1 - mud)
    # Where no picture is, warm seas are clear and cold ones are not.
    guess = (1 - step(np.abs(lat), 24, 32)) * np.exp(-.14 * depth)
    return shows * trust + (1 - trust) * guess, mud * trust * (1 - step(depth, 60, 120))
if __name__ == '__main__':
    stays = np.load(OUT + 'stays.npy').astype(np.float32)
    for face in map(int, sys.argv[1:]):
        t = time.time(); d, f = np.load(f'{MADE}planes-{face}.npz'), np.load(f'{MADE}face-{face}.npz'); shore, high, lake = d['shore'].astype(np.float32), d['high'].astype(np.float32), f['lake'].astype(np.float32)
        at = np.arange(S) + .5; lon, lat = (a.astype(np.float32) for a in places(ways(face, at, at)))
        depth = np.maximum(-high, 1); basin = mercator(stays, lon, lat) > .5
        # A river or a lake that the shores of the sea take in: no floor of the sea lies within 12 km of it.
        far = cv2.erode(np.maximum(high, -50), np.ones((11, 11), np.uint8)) > -1.5
        fixed = basin | (lake > .3) | far; number = np.where((lake > .3) | (far & ~basin), 0, np.where(basin, 1, number_of(depth))).astype(np.float32)
        shows, mud = (v.astype(np.float32) for v in seen_in(face, shore, depth, lat)); share = np.clip(.5 - shore, 0, 1)
        # One number tells both: the root of the floor's light above 0, and that of the mud below.
        gives = np.sqrt(np.clip(shows, 0, 1)) - np.sqrt(np.clip(mud, 0, 1))
        wet = half(share); a = {n: half(share * v) / np.maximum(wet, 1e-3) for n, v in (('deep', number), ('gives', gives))}
        there = (wet > .2).astype(np.float32); near = np.clip(runs_on(np.ones_like(there), there), 0, 1)
        # Beyond the reach of the water that is known here, a finer sheet may still have a pond or a river.
        out = {'deep': np.clip(runs_on(a['deep'], there), 0, 1), 'gives': np.clip(runs_on(a['gives'], there), -1, 1)}
        np.savez(f'{OUT}planes-{face}.npz', wet=wet.astype(np.float16), **{n: v.astype(np.float16) for n, v in out.items()})
        print(face, 'fixed', round(float((fixed & (shore < 0)).mean()), 4), 'floor shows', round(float((shows > .02).mean()), 4), 'most', shows.max().round(3), 'mud', round(float((mud > .02).mean()), 4), round(time.time() - t, 1), 's', flush=True)
