"""How much later or earlier snow lies than ERA5 has it, out of the white of both quarters: climate/offset.npz, an offset of c for each degree.

Between the two there is a height of the lamp under which snow has lain when the satellite looked, about -0.28. Where the
white covers less land than c has over that, c goes down until both cover as much."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, ways, places
import snow_ice
from snow_ice import H, half, snow_and_ice
LINE = -.28; total = np.zeros((180, 360)); shift = np.zeros((180, 360)); heights = np.zeros((180, 360))
snow_ice.OFFSET = None
for face in range(6):
    d = np.load(f'{MADE}planes-{face}.npz'); f = np.load(f'{MADE}face-{face}.npz'); shore, high, lake, ice = (half(q) for q in (np.clip(d['shore'].astype(np.float32), -40, 40), d['high'], f['lake'], d['ice']))
    c, _ = snow_and_ice(face, shore, high, lake); at = (np.arange(H) + .5) * 2; lon, lat = places(ways(face, at, at)); white, open_ = np.zeros((H, H), np.float32), np.zeros((H, H), bool)
    z = {q: np.load(f'{MADE}2025.{q}-{face}.npz') for q in ('Q3', 'Q1')}; rgb = {q: cv2.resize(v['rgb'].astype(np.float32), (H, H), interpolation=cv2.INTER_AREA) for q, v in z.items()}; known = {q: half(v['known']) > .5 for q, v in z.items()}
    for north, w, s in ((True, 'Q1', 'Q3'), (False, 'Q3', 'Q1')):
        k = ((lat > 0) == north) & known[w] & known[s] & (shore > 1); share = np.clip((rgb[w][..., 2] - rgb[s][..., 2]) / np.maximum(.75 - rgb[s][..., 2], .1), 0, 1); grey = rgb[s] @ np.array([.3, .55, .15], np.float32)
        own = k & (grey > .045) & (ice < .1) & (rgb[s][..., 2] < .3) & (np.abs(lat) > 20); white = np.where(own, share, white); open_ |= own
    r, q = np.clip((90 - lat).astype(int), 0, 179), np.clip((lon + 180).astype(int), 0, 359); cell = r * 360 + q; order = np.argsort(cell[open_], kind='stable'); cells, cs, ws, hs = (v[open_][order] for v in (cell, c, white, high)); starts = np.flatnonzero(np.r_[True, cells[1:] != cells[:-1]]); ends = np.r_[starts[1:], len(cells)]
    for a, b in zip(starts, ends):
        if b - a < 60: continue
        x, own = np.sort(cs[a:b]), (ws[a:b] > .35).mean(); said = (x > LINE).mean(); n = b - a
        if said > own + .02: move = LINE - x[min(int((1 - own) * n), n - 1)]
        elif said < own - .02: move = LINE - x[max(int((1 - own) * n) - 1, 0)]
        else: move = 0.
        i, j = divmod(cells[a], 360); total[i, j] += n; shift[i, j] += n * np.clip(move, -.6, .15); heights[i, j] += n * hs[a:b].mean()
mean = shift / np.maximum(total, 1); high = heights / np.maximum(total, 1)
w = np.minimum(total, 400) / 400
wrap = lambda a: np.concatenate([a[:, -30:], a, a[:, :30]], 1).astype(np.float32); out, rest = np.zeros((180, 420), np.float32), np.ones((180, 420), np.float32)
for s in (2.0, 5.0, 12.0): k = cv2.GaussianBlur(wrap(w), (0, 0), s); part = rest * np.clip(k * 3, 0, 1); out += part * cv2.GaussianBlur(wrap(mean * w), (0, 0), s) / np.maximum(k, 1e-4); rest -= part
out = out[:, 30:-30]; np.savez((WORK + 'climate/offset.npz'), offset=out)
for name, la, lo in (('tibet', 32, 88), ('pamir', 38, 73), ('qilian', 38, 99), ('sierra', 38, -119), ('rockies', 40, -107), ('alps', 46, 9), ('new england', 43, -73), ('prairies', 50, -105), ('russia', 55, 45), ('norway', 61, 9), ('andes', -34, -70), ('patagonia', -48, -72), ('mongolia', 47, 105), ('anatolia', 40, 42)): print(name, out[int(90 - la), int(lo + 180)].round(3))
