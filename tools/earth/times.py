"""Writes levels 0 to 4 of the globe anew: the greenest colours, and the third part, `times`, as <work>/times/SPEC.md has it.

times.py <face> ...    out of made/green-N.npz (greenest.py), snow_ice.py, planes-N.npz, times/lit/globe-L-N.npy and times/ice-N.npy.
The shores, slopes and rivers are those of the sheets before (`FIRST`)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, json, hashlib, shutil, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N, ways, places
from snow_ice import H, half, snow_and_ice
from colour import blur
cv2.setNumThreads(1)
FIRST, OUT, HELD = (WORK + 'earth/new2/pictures/'), (WORK + 'times/new/pictures/'), (WORK + 'times/')
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def shrunk(a, k): return a if k == 1 else cv2.resize(a, (a.shape[1] // k, a.shape[0] // k), interpolation=cv2.INTER_AREA)
def cut(a, k, margin, round_): lies = margin - round_ * k; return shrunk(a[lies:len(a) - lies, lies:len(a) - lies], k)
def runs_on(a, there, scales=(1, 2.5, 6)):
    out, rest, w = a * there, 1 - there, there.astype(np.float32)
    for s in scales: k = blur(w, s); part = rest * np.clip(k * 6, 0, 1); out = out + part * blur((a * w).astype(np.float32), s) / np.maximum(k, 1e-4); rest = rest - part
    return out
DEEPEST = 600
def as_seen(face, shore, high, lake, lat):
    """How deep the water is, as an eye sees it. A pale floor shows through clear water, and it throws back more green than red, for red
    is gone first. So where the satellite looked, its colour tells how deep the floor is that shows. Muddy water and dark lakes show none,
    and count as 34 m at least, whatever the charts say. Both quarters are asked, for the ice of one hides what the other shows."""
    told = np.zeros((S, S), np.float32); known = np.zeros((S, S), bool); wet = shore < -1.6
    for q in ('Q3', 'Q1'):
        z = np.load(f'{MADE}2025.{q}-{face}.npz'); rgb, k = z['rgb'].astype(np.float32), z['known'] > .5; told = np.maximum(told, np.where(k & wet, rgb[..., 1] - rgb[..., 0] - .008, 0)); known |= k
    # A pixel that a shore runs through has the green of the land in it, so the open water beside it tells. A channel with none counts as muddy.
    w = blur(wet.astype(np.float32), 1.2); told = blur(told * wet, 1.2) / np.maximum(w, .02) * (w > .02); seen = np.clip(-np.log(np.clip(told, .0012, .16) / .30) / .14, 4, 40)
    charts = np.where(lake > .3, 34 + np.clip(-shore, 0, 40) * 6, np.maximum(-high, 1)); trust = np.clip(blur(known.astype(np.float32), 3) * 2 - .8, 0, 1)
    shows = step(told, .004, .012); there = np.where(charts > 400, charts, np.where(shows > 0, seen * shows + (1 - shows) * np.maximum(charts, 34), np.maximum(charts, 34)))
    # Where no picture is, warm seas are clear and cold ones are not.
    clear = 1 - step(np.abs(lat), 24, 32); return there * trust + (1 - trust) * (charts * clear + np.maximum(charts, 30) * (1 - clear))
def ringed(a, k): return cv2.dilate(a.astype(np.float32), np.ones((k, k), np.uint8))
def deep_or_lit(wet, down, lit):
    """B as a number from -1 to 1: under water how deep it is, less than 0, and on land the root of the light that people make there.
    `wet`: the share of water in a pixel, `down`: the depth of that water. A pixel that both share, and dark land beside it, tells of
    the water. Otherwise the numbers between would be those of shallows, and a pale rim would run along every coast. So the lamps of
    a town by the sea stand one pixel further in, but for the strong ones on land that is narrower than that."""
    pure = wet < .02; mixed = np.where(pure, 0, lit * (1 - wet)); lamps = np.where(pure, np.maximum(lit, .85 * ringed(mixed, 3)), 0); narrow = (wet < .6) & (lit > .30) & (ringed(np.where(pure, 1, 0), 3) < .5); lamps = np.where(narrow, lit, lamps)
    near = ringed(np.where(wet > .02, 1, 0), 5) > 0; below, _ = down_on(down, wet); return np.where(lamps > .012, lamps, np.where(near, -below, 0))
def down_on(down, wet):
    out = runs_on(down.astype(np.float32), (wet > .2).astype(np.float32)); return out, None
def png(path, a): cv2.imwrite(path, a[..., [2, 1, 0, 3]], [cv2.IMWRITE_PNG_COMPRESSION, 3]); return hashlib.sha256(open(path, 'rb').read()).hexdigest()[:32]
def usual(green, lat):
    """In cool lands no quarter shows how green the spring is. What is brown there after the harvest is not green in the winter's half either."""
    against = green * np.where(lat > 0, 1, -1) < 0; return np.where(against, green * (1 - .7 * step(np.abs(lat), 41, 46)), green)
def planes_of(face):
    """What the sheets are made of, on half pixels: c of land and of water, g, the share of water, how deep it is times that share, and old ice."""
    d = np.load(f'{MADE}planes-{face}.npz'); f = np.load(f'{MADE}face-{face}.npz'); g = np.load(f'{MADE}green-{face}.npz')['green'].astype(np.float32); shore, lake = d['shore'].astype(np.float32), f['lake'].astype(np.float32); land, water = snow_and_ice(face, half(np.clip(shore, -40, 40)), half(d['high']), half(lake), half(d['ice']))
    lat = places(ways(face, np.arange(S) + .5, np.arange(S) + .5))[1].astype(np.float32); deep = as_seen(face, shore, d['high'].astype(np.float32), lake, lat); path = f'{HELD}ice-{face}.npy'; old = np.load(path).astype(np.float32) if os.path.exists(path) else np.ones((H, H), np.float32); old = np.where(np.isfinite(old) & (old <= 1), old, 1)
    share = np.clip(.5 - shore, 0, 1); return dict(land=land, water=water, green=usual(g, half(lat)), wet=half(share), down=half(share * np.cbrt(np.clip(deep, 0, DEEPEST) / DEEPEST)), old=old)
def times_of(face, level, q):
    k = 1 << (4 - level); q = {n: cut(v.astype(np.float32), k, M // 2, 2) for n, v in q.items()}; lit = np.load(f'{HELD}lit/globe-{level}-{face}.npy').astype(np.float32); w = np.clip((.5 - q['wet']) * 2 + .5, 0, 1)
    c = q['land'] * w + q['water'] * (1 - w); b = deep_or_lit(q['wet'], q['down'] / np.maximum(q['wet'], 1e-3), lit)
    return np.clip(np.round(np.dstack([255 * (c + 1) / 2, 128 + 127 * q['green'], 128 + 127 * np.clip(b, -1, 1), 255 * (1 - q['old'])])), 0, 255).astype(np.uint8)
def as_light_as_before(colour, face):
    """Clear air and greener land are darker than the maps before. The look of land from space is tuned to those, so over some 200 km the
    land is lifted half of the way back to them. Round New York it is not, for the finer sheets go on there."""
    d = np.load(f'{MADE}planes-{face}.npz'); old, shore, ice = (d[n].astype(np.float32) for n in ('colour', 'shore', 'ice')); grey = np.array([.3, .55, .15], np.float32); land = ((shore > 1) & (ice < .1)).astype(np.float32)
    f = 8; small = lambda a: cv2.resize(a.astype(np.float32), (S // f, S // f), interpolation=cv2.INTER_AREA); more = np.clip(np.log(np.maximum(old @ grey, .01) / np.maximum(colour @ grey, .01)), -.15, .4); w = small(land)
    broad = blur(small(more * land), 9) / np.maximum(blur(w, 9), .02); lon, lat = places(ways(face, (np.arange(S // f) + .5) * f, (np.arange(S // f) + .5) * f)); near = 1 - step(np.hypot((lat - 41) / 9, (lon + 74) / 12), .8, 1.8) if face in (3, 4) else 0
    lift = np.exp(np.clip(.5 * broad, -.05, .16) * np.clip(blur(w, 9) * 4, 0, 1) * (1 - near)).astype(np.float32); print(face, 'lifted', np.percentile(lift[w > .5], [5, 50, 95]).round(2), end=' '); return colour * cv2.resize(lift, (S, S), interpolation=cv2.INTER_LINEAR)[..., None]
def colour_of(face):
    colour = as_light_as_before(np.load(f'{MADE}green-{face}.npz')['colour'].astype(np.float32), face)
    if face != 5: return colour
    # No survey reaches the pole itself, and what the maps have there runs together in a star. So the ice is even there.
    u = np.tan((np.arange(S) - M + .5) / N * np.pi / 2 - np.pi / 4); far = np.degrees(np.arctan(np.hypot(u[None, :], u[:, None]))); pole = step(9 - far, 0, 3).astype(np.float32)[..., None]; ring = (far > 6) & (far < 11)
    return colour * (1 - pole) + np.array([np.median(colour[..., q][ring]) for q in range(3)], np.float32) * pole
def main(face):
    t = time.time(); colour, planes = colour_of(face), planes_of(face)
    for level in range(4, -1, -1):
        k = 1 << (4 - level); told = json.load(open(f'{FIRST}{level}-{face}.json')); shore = cv2.imread(f'{FIRST}{level}-{face}-colour.png', -1)[..., 3]; name = f'{level}-{face}'
        a = np.dstack([np.clip(np.round(255 * srgb(cut(colour, k, M, 4))), 0, 255).astype(np.uint8), shore]); told['colour hash'] = png(f'{OUT}{name}-colour.png', a); shutil.copyfile(f'{FIRST}{name}-ground.png', f'{OUT}{name}-ground.png')
        b = times_of(face, level, planes); told['times'] = f'pictures/{name}-times.png'; told['times hash'] = png(f'{OUT}{name}-times.png', b); json.dump(told, open(f'{OUT}{name}.json', 'w'))
    print(face, a.shape, b.shape, round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__':
    for face in map(int, sys.argv[1:]): main(face)
