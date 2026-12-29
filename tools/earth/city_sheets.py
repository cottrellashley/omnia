"""Writes the sheets of levels 8 to 12 round New York: the painted city, and round it the summer laid flat as a brush would.

city_sheets.py <out> <level> ...    needs city.npy of city_paint.py, and what finer.py laid"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, json, time, hashlib, numpy as np, cv2, concurrent.futures as cf
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
import city
from finer_sheets import runs_on, brush, png, srgb, THEIRS, LAID, SHEETS
from city_paint import step, blur, G
cv2.setNumThreads(2)
CITY = (WORK + 'newyork/city/'); M = 4
# Where the outlines are: they end at a line, and the painted city goes over into its surroundings along it.
EDGE = (-74.3355, 40.4998, -73.6787, 40.9219)
def coded(a):
    """As a screen codes them, in steps of 3: nobody sees such a step in a pattern of roofs, and the tile is a third lighter."""
    b = 255 * srgb(a); return np.clip(np.round(b / 3) * 3, 0, 255).astype(np.uint8)
def one(job):
    out, s = job; t = time.time(); L = s['level']; name = f"{L}-{s['face']}"; d = np.load(f'{LAID}{name}.npz'); rgb = d['rgb'].astype(np.float32); known = d['known']
    first = cv2.imread(THEIRS + s['colour'], -1); ground = cv2.imread(THEIRS + s['ground'], -1); h, w = rgb.shape[:2]
    shore = first[..., 3].astype(np.float32); land = (shore > 134) & known; sure = cv2.erode(land.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    lone = land & (cv2.dilate(sure.astype(np.uint8), np.ones((7, 7), np.uint8)) == 0); full = runs_on(np.clip(rgb, .003, .8), sure | lone)
    # Woods and fields are laid with a brush. Elsewhere the brush would make blots of a town.
    leaf = blur(step(.98, 1.15, full[..., 1] / np.maximum(full[..., 0], 1e-3)), 3); k = (.3 + .7 * leaf)[..., None]; rgb = (1 - k) * full + k * brush(brush(full, 4), 3)
    # The painted city, as many times smaller as this level is coarser.
    many = 2 ** (12 - L); a = np.load(CITY + 'city.npy', mmap_mode='r'); S, n = city.S, 256
    x0, y0 = S['x'] * n // many - s['x'] * n + M, (s['y'] + s['up']) * n - (S['y'] + S['up']) * n // many + M      # where its corner lies in the sheet
    cw, ch = city.W // many, city.H // many; X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(w, x0 + cw), min(h, y0 + ch)
    part = np.array(a[(Y0 - y0) * many:(Y1 - y0) * many, (X0 - x0) * many:(X1 - x0) * many]).astype(np.float32)
    if many > 1: part = np.dstack([cv2.resize(part[..., :3], (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA), cv2.resize(part[..., 3], (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)])
    if os.environ.get('SHARP', '1') == '1' and many > 1: q = part[..., :3]; part[..., :3] = np.clip(q + .5 * (q - cv2.GaussianBlur(q, (0, 0), .9)), .003, .9)      # what halving took from its edges
    cols, rows = (np.arange(X0, X1) - x0 + .5) * many, (np.arange(Y0, Y1) - y0 + .5) * many; c0, r1 = city.pixels(EDGE[0], EDGE[1]); c1, r0 = city.pixels(EDGE[2], EDGE[3])
    corner = [city.pixels(lo, la) for lo in (EDGE[0], EDGE[2]) for la in (EDGE[1], EDGE[3])]; poly = np.array([corner[0], corner[2], corner[3], corner[1]]); mask = np.zeros((Y1 - Y0, X1 - X0), np.uint8)
    cv2.fillPoly(mask, [np.round((poly / many + (x0 - X0, y0 - Y0)) * 16).astype(np.int32)], 1, cv2.LINE_8, 4); far = cv2.distanceTransform(cv2.copyMakeBorder(mask, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=1 if L == 12 else 0), cv2.DIST_L2, 5)[1:-1, 1:-1] * many * city.METRE
    inside = step(100, 1800, far) if L < 12 else np.ones_like(far)
    to = (slice(Y0, Y1), slice(X0, X1)); painted = runs_on(part[..., :3], (sure | lone)[to]); rgb[to] += (painted - rgb[to]) * inside[..., None]
    rgb = runs_on(rgb, sure | lone); a8 = np.dstack([coded(rgb), first[..., 3]])
    # A tower is no hill: where houses stand close, the heights that a satellite measured are those of their roofs.
    built = np.zeros((h, w), np.float32); built[to] = part[..., 3]; built = cv2.resize(cv2.GaussianBlur(built, (0, 0), 3), (ground.shape[1], ground.shape[0]), interpolation=cv2.INTER_AREA)
    calm = np.sqrt(1 - .9 * step(.25, .8, built)) if L >= 9 else 1; g = ground.astype(np.float32); g[..., 2] = 128 + (g[..., 2] - 128) * calm; g[..., 1] = 128 + (g[..., 1] - 128) * calm; ground = np.round(g).astype(np.uint8)
    one_, two = f'pictures/{name}-colour.png', f'pictures/{name}-ground.png'; h1 = png(f'{out}/{one_}', a8); cv2.imwrite(f'{out}/{two}', ground, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    h2 = hashlib.sha256(open(f'{out}/{two}', 'rb').read()).hexdigest()[:32]
    json.dump({**{k: s[k] for k in ('face', 'level', 'x', 'y', 'across', 'up')}, 'colour': one_, 'ground': two, 'colour hash': h1, 'ground hash': h2}, open(f'{out}/pictures/{name}.json', 'w'))
    return f'{name} {round(time.time() - t, 1)} s, mean of the land {np.round(rgb[land].mean(0), 4)}, steps where leaning {np.abs(ground[..., 1:3].astype(int) - 128).mean().round(2)}'
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out + '/pictures', exist_ok=True); levels = [int(a) for a in sys.argv[2:]]
    with cf.ProcessPoolExecutor(2) as pool:
        for line in pool.map(one, [(out, s) for s in SHEETS if s['level'] in levels]): print(line, flush=True)
