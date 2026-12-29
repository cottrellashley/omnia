"""Writes the sheets round New York, levels 5 to 12: the colour of the summer, laid flat as a brush would close by.

finer_sheets.py <out> <level> ...    The shores, the slopes, the rivers and the roads are those of the first sheets."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, json, hashlib, math, concurrent.futures as cf
import numpy as np, cv2
cv2.setNumThreads(1)
THEIRS = (WORK + 'newyork/recipe/'); LAID = (WORK + 'newyork/laid/2025.Q3/')
SHEETS = [s for s in json.load(open(THEIRS + 'from-above.json'))[0]['picture']['sheets'] if s['level'] >= 5]
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
def runs_on(rgb, land):
    """The colour of the land goes on under the water, so that no edge of a wash turns blue."""
    w = land.astype(np.float32); out = np.zeros_like(rgb); held = np.zeros_like(w)
    for s in (1.2, 3, 8, 24, 80):
        q = 1 if s < 10 else 8
        a, b = (rgb * w[..., None], w) if q == 1 else (cv2.resize(x, None, fx=1 / q, fy=1 / q, interpolation=cv2.INTER_AREA) for x in (rgb * w[..., None], w))
        k, v = cv2.GaussianBlur(b, (0, 0), s / q), cv2.GaussianBlur(a, (0, 0), s / q)
        if q > 1: k, v = (cv2.resize(x, (w.shape[1], w.shape[0]), interpolation=cv2.INTER_LINEAR) for x in (k, v))
        t = np.clip(1 - held, 0, 1) * np.clip(k * 5, 0, 1); out += t[..., None] * v / np.maximum(k, 1e-5)[..., None]; held += t
    mean = (rgb * w[..., None]).sum((0, 1)) / max(w.sum(), 1); out += np.clip(1 - held, 0, 1)[..., None] * mean
    return np.where(land[..., None], rgb, out)
def brush(a, r):
    """Each spot takes the calmest of eight neighbours round it. What is even stays, and what is speckled comes together in patches."""
    q = np.sqrt(np.maximum(a, 0)); l = q @ np.array([.3, .55, .15], np.float32); s = r * .55; h, w = l.shape
    M = cv2.GaussianBlur(q, (0, 0), s); V = np.maximum(cv2.GaussianBlur(l * l, (0, 0), s) - cv2.GaussianBlur(l, (0, 0), s) ** 2, 0) + 2e-5
    o, W = np.zeros_like(q), np.zeros_like(l)
    for i in range(8):
        dx, dy = round(math.cos(i * math.pi / 4) * r), round(math.sin(i * math.pi / 4) * r); T = np.array([[1, 0, -dx], [0, 1, -dy]], np.float32)
        sh = lambda z: cv2.warpAffine(z, T, (w, h), flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE); k = 1 / sh(V) ** 4; o += sh(M) * k[..., None]; W += k
    return (o / W[..., None]) ** 2
PAINTED = {5: 0, 6: .35, 7: .7}      # how much of the brush there is at a level. From 8 on it is all of it
def png(path, a): cv2.imwrite(path, a[..., [2, 1, 0, 3]], [cv2.IMWRITE_PNG_COMPRESSION, 3]); return hashlib.sha256(open(path, 'rb').read()).hexdigest()[:32]
def one(job):
    out, s = job; t = time.time(); name = f"{s['level']}-{s['face']}"; d = np.load(f'{LAID}{name}.npz'); rgb = d['rgb'].astype(np.float32); known = d['known']
    first = cv2.imread(THEIRS + s['colour'], -1); ground = cv2.imread(THEIRS + s['ground'], -1)
    assert first.shape[:2] == rgb.shape[:2], (name, first.shape, rgb.shape)
    shore = first[..., 3].astype(np.float32); land = (shore > 134) & known; sure = cv2.erode(land.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    # A narrow island has no sure pixel. There what is there counts.
    lone = land & (cv2.dilate(sure.astype(np.uint8), np.ones((7, 7), np.uint8)) == 0); rgb = runs_on(np.clip(rgb, .003, .8), sure | lone)
    k = PAINTED.get(s['level'], 1)
    if k > 0: rgb = (1 - k) * rgb + k * brush(brush(rgb, 4), 3)
    a = np.dstack([np.clip(np.round(255 * srgb(rgb)), 0, 255).astype(np.uint8), first[..., 3]])
    one_, two = f'pictures/{name}-colour.png', f'pictures/{name}-ground.png'; h1 = png(f'{out}/{one_}', a); cv2.imwrite(f'{out}/{two}', ground, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    h2 = hashlib.sha256(open(f'{out}/{two}', 'rb').read()).hexdigest()[:32]
    json.dump({**{k: s[k] for k in ('face', 'level', 'x', 'y', 'across', 'up')}, 'colour': one_, 'ground': two, 'colour hash': h1, 'ground hash': h2}, open(f'{out}/pictures/{name}.json', 'w'))
    return f'{name} {round(time.time() - t, 1)} s, mean of the land {np.round(rgb[land].mean(0), 4)}'
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out + '/pictures', exist_ok=True); levels = [int(a) for a in sys.argv[2:]]
    with cf.ProcessPoolExecutor(3) as pool:
        for line in pool.map(one, [(out, s) for s in SHEETS if s['level'] in levels]): print(line, flush=True)
