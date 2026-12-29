"""One even colour for the land of the whole Earth: the clearer date at each place, haze taken off, gaps and ice filled in."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import S, ways, places
cv2.setNumThreads(1)
MADE = (WORK + 'maps/made/')
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def spread(a, w, s):
    """The mean of a round each place, where w counts."""
    b = blur(w, s); return blur(a * (w if a.ndim == 2 else w[..., None]), s) / np.maximum(b if a.ndim == 2 else b[..., None], 1e-5), b
def clear(rgb, known, land):
    """Takes haze off. Haze adds blue to dark ground, so the least blue of what lies round a place tells how much there is."""
    q = 4; k = cv2.resize((known & land).astype(np.float32), None, fx=1 / q, fy=1 / q, interpolation=cv2.INTER_AREA)
    s = cv2.resize(rgb * (known & land)[..., None], None, fx=1 / q, fy=1 / q, interpolation=cv2.INTER_AREA) / np.maximum(k, 1e-4)[..., None]
    r, g, b = s[..., 0], s[..., 1], s[..., 2]
    haze = (b - 0.5 * g - 0.006) / 0.575; bright = g > 0.3
    haze = np.where((k > 0.5) & ~bright, haze, 1.0).astype(np.float32)
    least = cv2.erode(blur(haze, 1.0), np.ones((9, 9), np.uint8)); there = (least < 0.9).astype(np.float32)
    smooth, w = spread(np.clip(least, 0, 0.09), there, 6.0)
    h = cv2.resize(np.where(w > 1e-3, smooth, 0).astype(np.float32), (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_LINEAR)[..., None]
    return np.clip((rgb - h * np.array([0.62, 0.82, 1.0], np.float32)) / (1 - h), 0.004, 1.2), h[..., 0]
if __name__ == '__main__':
    for face in map(int, sys.argv[1:]):
        t = time.time(); d = np.load(f'{MADE}face-{face}.npz'); get = lambda n: d[n].astype(np.float32)
        shore, ice, high = get('shore'), get('ice'), get('high'); land = shore > -1.5
        looks, weights, blues = [], [], []
        for date in ('summer', 'winter'):
            a = get(date); known = a[..., 3] > 0.5; c, h = clear(a[..., :3], known, land)
            # What is still white where no ice is known is a cloud, or snow that goes. The other date may know better.
            looks.append(c); blues.append(np.where(known, blur(c[..., 2], 1.5) + 0.6 * h, 9)); weights.append(known)
        least = np.minimum(*blues); w = [np.where(k, np.exp(-np.clip(b - least, 0, 1) / 0.012), 0).astype(np.float32) for k, b in zip(weights, blues)]
        # The second date ends at 24 degrees north, so it goes out softly before that.
        at = np.arange(S) + 0.5; lat = places(ways(face, at, at))[1]; w[1] = w[1] * np.clip((22 - lat) / 9, 0, 1).astype(np.float32)
        w = [blur(q, 1.2) * k for q, k in zip(w, weights)]
        both = w[0] + w[1]; rgb = (looks[0] * w[0][..., None] + looks[1] * w[1][..., None]) / np.maximum(both, 1e-5)[..., None]
        known = both > 1e-4
        np.savez(f'{MADE}land-{face}.npz', rgb=rgb.astype(np.float16), known=known)
        print(face, 'known land', known[shore > 0].mean().round(4), 'blue', least[known & (shore > 1)].mean().round(4), round(time.time() - t, 1), 's', flush=True)
