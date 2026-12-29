"""The share of the most ice at which the ice leaves each place, on the six faces, in the pixels of the ground PNG of level 4.

oldice_faces.py <face> ...   writes <work>/times/ice-N.npy (0 today's ice, up to 1.3 outside the furthest edge)"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); cv2.setNumThreads(1)
from globe import N, M, S, ways, places
from oldice_sheets import B, flat, n
from scipy import ndimage
H = S // 2; AT_LAST = .66; PX = 4.89
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def near(a, k, how): return how(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)))
for face in map(int, sys.argv[1:]):
    t = time.time(); at = np.arange(H) * 2 + 1.0; lon, lat = places(ways(face, at, at)); lon, lat = lon.astype(np.float32), lat.astype(np.float32); q = np.load(f'{B}face-{face}.npz')
    old, ice, high, deep, shore = q['old'].astype(np.float32) / 255, q['ice'], q['high'], q['deep'], q['shore']; bed = np.where((shore < 0) & (deep > 0), -deep, high).astype(np.float32); v = np.full((H, H), 1.3, np.float32)
    # The great sheets of the north.
    if (lat > 34).any():
        field = np.load(B + 'north-field.npy'); x, y = flat(lon, np.maximum(lat, 20)); s = cv2.remap(field, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=1.3); s = np.where(lat > 34, s, 1.3).astype(np.float32); del field
        # Near an edge the ice is thin. So it lies longer in a valley than on the hills beside it, and it breaks up first over deep water.
        gx, gy = cv2.Sobel(s, cv2.CV_32F, 1, 0, scale=1 / 8), cv2.Sobel(s, cv2.CV_32F, 0, 1, scale=1 / 8); slope = np.minimum(blur(np.hypot(gx, gy), 1.5), .012)
        rise = bed - blur(bed, 7); on_land = step(shore, -1.5, 1.5); shift = np.clip(on_land * .045 * rise - (1 - on_land) * .035 * rise, -38, 38) / PX
        s = np.where(s < 1.25, s + slope * shift, s); v = np.minimum(v, s)
    # The ice of the mountains at its greatest, and today. Between the two it leaves the low valleys first.
    if (old > .02).any():
        c = blur(old, .7) - .36; mask = (old > .3).astype(np.float32); k = 11
        hi = blur(near(np.where(mask > 0, high, -9e3).astype(np.float32), k, cv2.dilate), 5); lo = blur(near(np.where(mask > 0, high, 9e3).astype(np.float32), k, cv2.erode), 5); good = (hi > -5e3) & (lo < 8e3)
        w = np.where(good, np.clip((high - lo) / np.maximum(hi - lo, 250), 0, 1), 0); inside = AT_LAST * np.sqrt(1 - .97 * w)
        m = np.where(c > 0, AT_LAST + (inside - AT_LAST) * np.clip(c / .35, 0, 1), AT_LAST - c / .36 * .34); v = np.minimum(v, np.where(c > -.35, m, 1.3))
    # Patagonia had a sheet of its own. It shrank to the two fields of ice that are there today.
    if face in (3, 5): v = np.minimum(v, np.load(f'{B}patagonia-{face}.npy').astype(np.float32))
    # Round Antarctica the ice stood out to where the shelf breaks off into the deep.
    if face == 5:
        now = (ice > .5) | (lat < -84); sea = ~now & (lat < -60); shelf = ((deep < 950) & sea) | now | ((shore > 0) & (lat < -60)); shelf = ndimage.binary_opening(ndimage.binary_closing(shelf, iterations=3), iterations=2) | now
        parts, _ = ndimage.label(shelf); shelf = parts == parts[H // 2, H // 2]; d0 = cv2.distanceTransform((~now).astype(np.uint8), cv2.DIST_L2, 5); shelf &= d0 < 560 / PX; shelf = ndimage.binary_fill_holes(ndimage.binary_closing(shelf, iterations=4)) | now
        d1 = cv2.distanceTransform(shelf.astype(np.uint8), cv2.DIST_L2, 5); d2 = cv2.distanceTransform((~shelf).astype(np.uint8), cv2.DIST_L2, 5)
        a = np.where(now, 0, np.where(shelf, AT_LAST * d0 / np.maximum(d0 + d1, 1e-3), np.minimum(1.3, AT_LAST + .03 * d2))).astype(np.float32); a = blur(a, 1.5); v = np.where(lat < -58, np.minimum(v, a), v)
        A = (np.cos(np.radians(90 + lat)) * 0 + 1); print('  shelf that was covered', round(float((shelf & ~now).sum() * 23.9e-6 * .82), 2), 'Mkm2 or so')
    # Where ice lies today it has not left.
    v = np.where(ice > .02, np.minimum(v, .12 * (1 - step(ice, .1, .6)) + (v - 0) * (1 - step(ice, .05, .5))), v); v = np.clip(blur(np.clip(v, -.02, 1.3), .5), 0, 1.3)
    np.save(f'{WORK}times/ice-{face}.npy', v.astype(np.float16)); print(face, 'under ice at 0.66', (v <= .66).mean().round(4), 'at 0.3', (v <= .3).mean().round(4), 'at 0', (v <= .005).mean().round(4), round(time.time() - t, 1), 's', flush=True)
