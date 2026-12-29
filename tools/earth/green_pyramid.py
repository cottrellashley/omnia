"""One number of green for all levels round New York, so that no level says another thing than the next.

A finer sheet knows best. A coarser one is the mean of it, and at its rim a sheet goes over into the one below it. Where the winter
of the finer pictures lies under snow, the globe's own number stays, for snow hides whether a field is green.
Writes times/green/told-<level>-<face>.npy on half the pixels, and times/green/globe-<face>.npy for level 4 (faces 3 and 4)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, json, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, ways, places, S
from times import usual, half
from colour import blur
from greenest import step
G = (WORK + 'times/green/'); H = S // 2
SHEETS = {(s['level'], s['face']): s for s in json.load(open((WORK + 'newyork/recipe/from-above.json')))[0]['picture']['sheets'] if s['level'] >= 5}
def shape(s): return s['up'] * 128 + 4, s['across'] * 128 + 4
def corner(s): n = 128 << s['level']; return s['x'] * 128 - 2, n - (s['y'] + s['up']) * 128 - 2      # of its first pixel, in half pixels of the whole face
def rim(s, wide):
    """1 well inside a sheet, 0 at its edge. At the edge of a face it stays 1, for there the next face goes on."""
    h, w = shape(s); n = 128 << s['level']; x0, y0 = corner(s); xs, ys = np.arange(w) + .5, np.arange(h) + .5
    l = np.where(x0 <= 0, 1e9, xs); r = np.where(x0 + w >= n, 1e9, w - xs); t = np.where(y0 <= 0, 1e9, ys); b = np.where(y0 + h >= n, 1e9, h - ys)
    return step(np.minimum(np.minimum(l, r)[None, :], np.minimum(t, b)[:, None]), wide * .1, wide).astype(np.float32)
def up_from(lower, low, s):
    """The sheet (or the face) one level or more below, read at the pixels of `s`."""
    h, w = shape(s); x0, y0 = corner(s)
    if low == 'globe': k = 2.0 ** (4 - s['level']); ox = oy = 32
    else: k = 2.0 ** (low['level'] - s['level']); a, b = corner(low); ox, oy = -a, -b
    cols, rows = (x0 + np.arange(w) + .5) * k + ox - .5, (y0 + np.arange(h) + .5) * k + oy - .5
    return cv2.remap(lower.astype(np.float32), *[a.astype(np.float32) for a in np.meshgrid(cols, rows)], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def down_into(upper, s, lower, low):
    """Puts the mean of a finer sheet in the place of what the coarser one says, but for the rim."""
    x0, y0 = corner(s)
    if low == 'globe': q = 1 << (s['level'] - 4); ox = oy = 32
    else: q = 1 << (s['level'] - low['level']); a, b = corner(low); ox, oy = -a, -b
    m = 2; inner = upper[m:-m, m:-m]; ih, iw = inner.shape; small = cv2.resize(inner, (iw // q, ih // q), interpolation=cv2.INTER_AREA)
    r = cv2.resize(rim(s, 128)[m:-m, m:-m], (iw // q, ih // q), interpolation=cv2.INTER_AREA); c, d = (x0 + m) // q + ox, (y0 + m) // q + oy
    to = (slice(d, d + ih // q), slice(c, c + iw // q)); part = lower[to]; lower[to] = part + (small[:part.shape[0], :part.shape[1]] - part) * r[:part.shape[0], :part.shape[1]]
def trusted(s, face, coarse):
    """What the sheet knows by itself, and the globe's number where snow lay over its winter."""
    L = s['level']; name = f'{L}-{face}'; d = np.load(f'{G}{name}.npz'); g, w, v = (d[k].astype(np.float32) for k in ('g', 'land', 'veil')); f = 8
    small = lambda a: cv2.resize(a, (a.shape[1] // f, a.shape[0] // f), interpolation=cv2.INTER_AREA); far = max(1.5, 1.5 * 2.0 ** (L - 5))
    k = blur(small(w), far); lies = blur(small((v > .6) * w), far) / np.maximum(k, .02); sure = cv2.resize(1 - step(lies, .10, .30).astype(np.float32), (g.shape[1], g.shape[0]), interpolation=cv2.INTER_LINEAR)
    # Over the shore the number of the land goes on.
    out, rest = g * w, 1 - w
    for sc in (1, 3, 10): m = blur(w, sc); part = rest * np.clip(m * 5, 0, 1); out = out + part * blur(g * w, sc) / np.maximum(m, 1e-3); rest = rest - part
    own = up_from(coarse, 'globe', s); sure = sure * np.clip(1 - rest, 0, 1); print(name, 'sure', sure[w > .5].mean().round(3), flush=True)
    return out * sure + own * (1 - sure)
if __name__ == '__main__':
    for face in (3, 4):
        t = time.time(); coarse = np.load(f'{MADE}green-{face}.npz')['green'].astype(np.float32); lat = places(ways(face, np.arange(S) + .5, np.arange(S) + .5))[1].astype(np.float32)
        coarse = usual(coarse, half(lat)).astype(np.float32); levels = sorted(l for l, f in SHEETS if f == face); g = {l: trusted(SHEETS[l, face], face, coarse) for l in levels}
        for l in reversed(levels):
            low = l - 1; down_into(g[l], SHEETS[l, face], coarse if low == 4 else g[low], 'globe' if low == 4 else SHEETS[low, face])
        for l in levels:
            low = l - 1; own = up_from(coarse if low == 4 else g[low], 'globe' if low == 4 else SHEETS[low, face], SHEETS[l, face]); r = rim(SHEETS[l, face], 96); g[l] = own + (g[l] - own) * r
            np.save(f'{G}told-{l}-{face}.npy', np.clip(g[l], -1, 1).astype(np.float16))
        np.save(f'{G}globe-{face}.npy', coarse.astype(np.float16)); print(face, 'done', round(time.time() - t, 1), 's', {l: float(np.abs(g[l]).mean().round(3)) for l in levels}, flush=True)
