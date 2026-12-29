"""Writes the sheets of the whole globe, levels 0 to 4, as `contract/pictures.ts` lays them out."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, os, numpy as np, cv2, json, hashlib
from PIL import Image
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N
cv2.setNumThreads(1); R = 6.371e6
OUT = sys.argv[1]; THEIRS = (WORK + 'earth/recipe/pictures/')
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
def mean(a, k):
    if k == 1: return a
    h, w = a.shape[0] // k, a.shape[1] // k; return cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
def inner(a, half): return a
def cut(a, k, round_):
    """The mean over k by k pixels, for a whole face with so many of the new pixels round it."""
    lies = M - round_ * k; b = a[lies:S - lies, lies:S - lies]; return mean(b, k)
def slope_number(s): return np.clip(np.round(128 + 127 * np.sign(s) * np.sqrt(np.minimum(np.abs(s), 1))), 0, 255)
def slopes(high, level):
    """How many metres the ground rises for each metre to the right on the face, and up."""
    n = N >> (4 - level); n2 = n // 2; a = (np.arange(n2 + 4 + 2) - 3 + 0.5) / n2 * np.pi / 2 - np.pi / 4
    u, v = np.tan(a)[None, :], np.tan(-a)[:, None]; k = np.pi / 2 / n2; q = 1 + u * u + v * v
    along, over = R * k * (1 + u * u) * np.sqrt(1 + v * v) / q, R * k * (1 + v * v) * np.sqrt(1 + u * u) / q
    f = 2 << (4 - level); lies = M - 3 * f
    if lies < 0: high = np.pad(high, -lies, 'edge'); lies = 0
    h = mean(high[lies:high.shape[0] - lies, lies:high.shape[1] - lies], f)
    right = (h[1:-1, 2:] - h[1:-1, :-2]) / (2 * along[1:-1, 1:-1]); up = (h[:-2, 1:-1] - h[2:, 1:-1]) / (2 * over[1:-1, 1:-1]); return right, up
def png(path, a):
    cv2.imwrite(path, a[..., [2, 1, 0, 3]], [cv2.IMWRITE_PNG_COMPRESSION, 3]); return hashlib.sha256(open(path, 'rb').read()).hexdigest()[:32]
if __name__ == '__main__':
    os.makedirs(OUT + '/pictures', exist_ok=True)
    for face in map(int, sys.argv[2:]):
        t = time.time(); d = np.load(f'{MADE}planes-{face}.npz'); get = lambda n: d[n].astype(np.float32)
        colour, shore, high, ice = get('colour'), np.clip(get('shore'), -400, 400), get('high'), get('ice'); river = np.load(f'{MADE}river-{face}.npy').astype(np.float32)
        # Round New York the shores and rivers of the finer sheets go on in this one.
        for x, y, ac, up in {3: [(7, 12, 8, 4)], 4: [(0, 2, 3, 7)]}.get(face, []):
            im, gr = (np.asarray(Image.open(f'{THEIRS}4-{face}-{w}.png')).astype(np.float32) for w in ('colour', 'ground'))
            r0, c0 = N - (y + up) * 256 - 4 + M, x * 256 - 4 + M; h, w = im.shape[:2]; sub = (slice(r0, r0 + h), slice(c0, c0 + w))
            edge = lambda n, lo, hi: np.minimum(np.where(lo, 1e3, np.arange(n)), np.where(hi, 1e3, np.arange(n)[::-1]))
            k = np.clip(np.minimum(edge(h, r0 < M, r0 + h > S - M)[:, None], edge(w, c0 < M, c0 + w > S - M)[None]) / 40 - .1, 0, 1)
            their = (im[..., 3] - 127.5) / 8; far = np.abs(their) > 15.5; own = shore[sub]; their = np.where(far, np.where(np.sign(own) == np.sign(their), np.sign(their) * np.maximum(np.abs(own), 15.5), their), their)
            shore[sub] = k * their + (1 - k) * own
            tr = cv2.resize(gr[..., 2], (w, h), interpolation=cv2.INTER_LINEAR) / 32; river[sub] = k * np.where(tr > 7.9, np.maximum(river[sub], 8), tr) + (1 - k) * river[sub]
        # No survey reaches the pole itself, and what the maps have there runs together in a star. So the ice is even there.
        a = (np.arange(S) - M + 0.5) / N * np.pi / 2 - np.pi / 4; u = np.tan(a)
        far = np.degrees(np.arctan(np.hypot(u[None, :], u[:, None]))) if face == 5 else np.full((1, 1), 90.)
        pole = np.clip((9 - far) / 3, 0, 1).astype(np.float32); pole = pole * pole * (3 - 2 * pole)
        if face == 5:
            ring = (far > 6) & (far < 11); even = np.array([np.median(colour[..., q][ring]) for q in range(3)], np.float32)
            colour = colour * (1 - pole[..., None]) + even * pole[..., None]; ice = np.maximum(ice, 1.25 * pole)
        for level in range(4, -1, -1):
            k = 1 << (4 - level); c, sh = cut(colour, k, 4), cut(shore, k, 4) / k
            a = np.dstack([np.clip(np.round(255 * srgb(c)), 0, 255), np.clip(np.round(127.5 + 8 * sh), 0, 255)]).astype(np.uint8)
            right, up = slopes(high, level); water = cut(shore, 2 * k, 2) / k < -1
            # A sheet of ice is smooth. What the heights show there is mostly noise of the measuring.
            calm = 1 - np.clip(0.8 * cut(ice, 2 * k, 2), 0, 1); right, up = right * calm, up * calm
            rv = cut(river, 2 * k, 2) / k; g = np.dstack([slope_number(np.where(water, 0, right)), slope_number(np.where(water, 0, up)), np.clip(np.round(32 * rv), 0, 255), np.full(rv.shape, 255)]).astype(np.uint8)
            one, two = f'pictures/{level}-{face}-colour.png', f'pictures/{level}-{face}-ground.png'; h1, h2 = png(f'{OUT}/{one}', a), png(f'{OUT}/{two}', g); n = 1 << level
            json.dump({'face': face, 'level': level, 'x': 0, 'y': 0, 'across': n, 'up': n, 'colour': one, 'ground': two, 'colour hash': h1, 'ground hash': h2}, open(f'{OUT}/pictures/{level}-{face}.json', 'w'))
        print(face, a.shape, g.shape, round(time.time() - t, 1), 's', flush=True)
