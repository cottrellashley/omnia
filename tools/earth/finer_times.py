"""Writes `times` of the sheets round New York (levels 5 to 12), as SPEC.md has it.

finer_times.py <earth.yaml> <folder with their colour and ground PNGs>

Snow, green, depth and old ice come from the planes of level 4, for nothing finer is known of them. Which side of a shore a
pixel lies on, and how bright its lamps are, is told by the finer sheet itself."""
import re, sys, json, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from times import planes_of, deep_or_lit, runs_on, png, OUT, HELD
MUDDY = np.cbrt(34 / 600)
text = open(sys.argv[1]).read(); pictures = sys.argv[2]
sheets = []
for body in re.findall(r'    - \{\s*face: \d+,.*?\}\n', text, flags=re.S):
    s = {k: int(re.search(rf'\b{k}: (\d+)', body).group(1)) for k in ('face', 'level', 'x', 'y', 'across', 'up')}
    if s['level'] > 4 and s not in sheets: sheets.append(s)
for face in sorted({s['face'] for s in sheets}):
    t = time.time(); q = planes_of(face); there = (q['wet'] > .2).astype(np.float32)
    deep = runs_on((q['down'] / np.maximum(q['wet'], 1e-3)).astype(np.float32), there); near = runs_on(np.ones_like(there), there)
    q = {'land': q['land'], 'water': q['water'], 'green': q['green'], 'old': q['old'], 'deep': deep + (1 - np.clip(near, 0, 1)) * MUDDY, 'wet': q['wet']}
    print(face, 'planes', round(time.time() - t, 1), 's', flush=True)
    for s in (s for s in sheets if s['face'] == face):
        level, n = s['level'], 128 << s['level']; name = f"{level}-{face}"
        shore = (cv2.imread(f'{pictures}/{name}-colour.png', -1)[..., 3].astype(np.float32) - 128) / 8
        wet = cv2.resize(np.clip(.5 - shore, 0, 1), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); h, w = wet.shape
        lit = np.load(f'{HELD}lit/{name}.npy').astype(np.float32); assert lit.shape == (h, w), (lit.shape, h, w)
        cols = (s['x'] * 128 + np.arange(w) - 2 + .5) / n * 2048 + 31.5; rows = (n - (s['y'] + s['up']) * 128 + np.arange(h) - 2 + .5) / n * 2048 + 31.5
        at = [a.astype(np.float32) for a in np.meshgrid(cols, rows)]
        q4 = {k: cv2.remap(v.astype(np.float32), *at, cv2.INTER_LINEAR if k in ('wet', 'old') else cv2.INTER_CUBIC) for k, v in q.items()}
        fits = np.corrcoef(q4['wet'][::4, ::4].ravel(), wet[::4, ::4].ravel())[0, 1]
        b = deep_or_lit(wet, np.clip(q4['deep'], 0, 1), lit)
        if level >= 8: b = np.where((wet > .98) & (lit > .03), lit, b)
        # Water that never freezes is told as close to the land beside it as it may be. A tall step at a shore would ring when a heavy tile
        # is folded lightly, and snow would lie in spots along every coast.
        share = np.clip((.5 - wet) * 2 + .5, 0, 1); c = q4['land'] * share + np.maximum(q4['water'], np.minimum(q4['land'], -.56)) * (1 - share)
        a = np.clip(np.round(np.dstack([255 * (c + 1) / 2, 128 + 127 * q4['green'], 128 + 127 * np.clip(b, -1, 1), 255 * (1 - q4['old'])])), 0, 255).astype(np.uint8)
        told = {**s, 'times': f'pictures/{name}-times.png'}; told['times hash'] = png(f'{OUT}{name}-times.png', a); json.dump(told, open(f'{OUT}{name}.json', 'w'))
        print(name, a.shape, 'shores fit', round(float(fits), 3), 'means', a.reshape(-1, 4).mean(0).round(1), 'lamps', round(float((a[..., 2] > 130).mean()), 3), flush=True)
