"""The light at night on the sheets round New York, levels 5 to 12, out of the streets, the roofs and the light of the whole world.

lamps_near.py       writes times/lit/<level>-<face>.npy, the root of the light in the pixels of the ground, and times/look/*.png
Each level is the mean of the next finer one. Where none lies over it, the same rule works from coarser maps."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, glob, json, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
sys.argv = sys.argv[:1]
from globe import FACES
from lamps_where import SHEETS, ground, places
import city
cv2.setNumThreads(2); T = (WORK + 'times/'); PER = 75; STRIP = 19.1; ALL = .5
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def metres(level): return np.pi / 2 * 6.371e6 / (128 * 2 ** level)
def soft(a, px, m):
    """Blurs as wide as so many metres. A wide one works on a smaller copy."""
    s = m / px; k = max(1, int(s / 4)); 
    if k == 1: return cv2.GaussianBlur(a, (0, 0), max(s, .3))
    h, w = a.shape; small = cv2.resize(a, (w // k, h // k), interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(small, (0, 0), s / k), (w, h), interpolation=cv2.INTER_LINEAR)
class Area:
    """The pixels of the ground of a level over the sheet of another, with 64 of them round it."""
    def __init__(self, covers, level, face=3, round_=64):
        s = next(q for q in SHEETS if q['level'] == covers and q['face'] == face); k = 2 ** (level - covers); self.sheet, self.level, self.face, self.round = s, level, face, round_
        self.x, self.y, self.w, self.h = s['x'] * k * 128 - round_, s['y'] * k * 128 - round_, s['across'] * k * 128 + 2 * round_, s['up'] * k * 128 + 2 * round_; self.px = metres(level)
    def places(self, every=1):
        n = 128 * 2 ** self.level; c = (np.arange(0, self.w, every) + every / 2 + self.x) / n; r = (self.y + self.h - (np.arange(0, self.h, every) + every / 2)) / n
        m, right, up = (np.array(a, np.float64) for a in FACES[self.face]); return places(m, right, up, np.tan((c - .5) * np.pi / 2), np.tan((r - .5) * np.pi / 2))
    def take(self, grid, per, west, north, every):
        """Reads a map in degrees, `per` spots to a degree, from its corner in the north-west."""
        lon, lat = self.places(every); X, Y = (lon - west) * per - .5, (north - lat) * per - .5; x0, y0 = int(max(0, X.min() - 3)), int(max(0, Y.min() - 3)); cut = np.asarray(grid[y0:int(Y.max() + 4), x0:int(X.max() + 4)]).astype(np.float32)
        a = cv2.remap(cut, (X - x0).astype(np.float32), (Y - y0).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return a if every == 1 else cv2.resize(a, (self.w, self.h), interpolation=cv2.INTER_LINEAR)
def world(area, every):
    """The light there by the rule for the whole world."""
    g = np.load(T + 'light.npy', mmap_mode='r'); lon, lat = area.places(every); X, Y = (lon + 180) * PER - .5, (90 - lat) * PER - .5; x0, y0 = int(X.min() - 3), int(Y.min() - 3)
    cut = (np.asarray(g[y0:int(Y.max() + 4), x0:int(X.max() + 4)]).astype(np.float32) / 65535) ** 2 * ALL; a = cv2.remap(cut, (X - x0).astype(np.float32), (Y - y0).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return a if every == 1 else cv2.resize(a, (area.w, area.h), interpolation=cv2.INTER_LINEAR)
def mosaic(folder, west, south, east, north, per):
    out = np.zeros(((north - south) * per, (east - west) * per), np.uint8)
    for p in glob.glob(f'{T}{folder}/*.npz'):
        x, y = map(int, os.path.basename(p)[:-4].split('_'))
        if x < west or x + 3 > east or y < south or y + 3 > north: continue
        a = np.load(p)['built']; a = a if len(a) == 3 * per else cv2.resize(a, (3 * per, 3 * per), interpolation=cv2.INTER_AREA); out[(north - y - 3) * per:(north - y) * per, (x - west) * per:(x + 3 - west) * per] = a
    return out
def land(area):
    """How much of each pixel is land, by the shores of the sheets, as far as those of this level reach. Outside all is land."""
    out = np.ones((area.h, area.w), np.float32)
    for s in SHEETS:
        if s['face'] != area.face or s['level'] not in (area.level, area.level - 1): continue
        a = cv2.imread(f"{WORK}newyork/new3/pictures/{s['level']}-{s['face']}-colour.png", -1)[4:-4, 4:-4, 3].astype(np.float32); share = np.clip(.5 + (a - 127.5) / 8, 0, 1)
        k = 2 ** (area.level - s['level']); w, h = s['across'] * 128 * k, s['up'] * 128 * k; share = cv2.resize(share, (w, h), interpolation=cv2.INTER_AREA if k == 1 else cv2.INTER_LINEAR); x, y = s['x'] * 128 * k - area.x, area.y + area.h - (s['y'] + s['up']) * 128 * k
        X0, Y0, X1, Y1 = max(0, x), max(0, y), min(area.w, x + w), min(area.h, y + h)
        if X1 > X0 and Y1 > Y0: out[Y0:Y1, X0:X1] = share[Y0 - y:Y1 - y, X0 - x:X1 - x]
    return out
#                motorway  larger  middling  homes  country  service  on bridges
BRIGHT = np.array([.85,    1.00,   .55,      .20,   .07,     .06,     .95], np.float32)
def streets(metres_, px, dense):
    """How much of each pixel shines because of its streets: each is a strip of light. Outside towns most of them are dark."""
    town = .12 + .88 * step(dense, .02, .38); by = [.35 + .65 * town, .10 + .90 * town, town, town, .5 * town, town, np.maximum(town, .7)]
    return sum(metres_[k].astype(np.float32) * BRIGHT[k] * by[k] for k in range(7)) * STRIP / px ** 2
def even(pattern, budget, px, on):
    """Gives a pattern as much light in all as the rule for the whole world has round it."""
    a, b = soft(budget, px, 2200), soft(pattern * on, px, 2200); return pattern * np.clip((a + 1e-6) / (b + 1e-5), 0, 4.0)
def web(metres_, px):
    """The light of those who drive at night: larger streets shine a little everywhere, also where nobody lives."""
    return np.minimum(sum(metres_[k].astype(np.float32) * q for k, q in ((0, .055), (1, .020), (2, .006))) * STRIP / px ** 2, .08)
def halved(a, k=2): return cv2.resize(a, (a.shape[1] // k, a.shape[0] // k), interpolation=cv2.INTER_AREA)
def put(coarse, area, fine, area_fine):
    """Puts the mean of a finer level where that one lies."""
    k = 2 ** (area_fine.level - area.level); r = area_fine.round; f = halved(fine[r:-r, r:-r], k); x, y = (area_fine.x + r) // k - area.x, area.y + area.h - (area_fine.y + area_fine.h - r) // k; coarse[y:y + f.shape[0], x:x + f.shape[1]] = f; return coarse
def write(light, area, level, face):
    s = next(q for q in SHEETS if q['level'] == level and q['face'] == face); k = 2 ** (area.level - level); a = light if k == 1 else halved(light, k); x0, y1 = area.x // k, (area.y + area.h) // k; x, y = s['x'] * 128 - 2 - x0, y1 - (s['y'] + s['up']) * 128 - 2; w, h = s['across'] * 128 + 4, s['up'] * 128 + 4
    out = np.sqrt(np.clip(a[y:y + h, x:x + w], 0, 1)); assert out.shape == (h, w), (level, face, out.shape, h, w); np.save(f'{T}lit/{level}-{face}.npy', out.astype(np.float16)); print(level, face, 'mean', (out ** 2).mean().round(4), 'most', out.max().round(3), flush=True)
if __name__ == '__main__':
    t = time.time(); say = lambda *q: print(*q, round(time.time() - t, 1), 's', flush=True)
    # The city at 19 m a pixel.
    A12 = Area(11, 12); m = np.load(T + 'roads12.npy', mmap_mode='r'); assert m.shape[1:] == (A12.h, A12.w), (m.shape, A12.h, A12.w)
    near = mosaic('built-near', -78, 36, -69, 45, 4500 // 3 * 3 // 1 // 1) if False else mosaic('built-near', -78, 36, -69, 45, 1500); b = A12.take(near, 1500, -78, 45, 2) / 255; dense = soft(b, A12.px, 900); on = land(A12); say('read')
    roof, high = np.zeros((A12.h, A12.w), np.float32), np.zeros((A12.h, A12.w), np.float32); S = city.S; x, y = S['x'] * 128 - A12.x, A12.y + A12.h - (S['y'] + S['up']) * 128
    r, h = (halved(np.load(city.OUT + n + '.npy').astype(np.float32)) for n in ('roof', 'high')); X0, Y0, X1, Y1 = max(0, x), max(0, y), min(A12.w, x + r.shape[1]), min(A12.h, y + r.shape[0]); roof[Y0:Y1, X0:X1] = r[Y0 - y:Y1 - y, X0 - x:X1 - x]; high[Y0:Y1, X0:X1] = h[Y0 - y:Y1 - y, X0 - x:X1 - x]
    known = np.zeros_like(roof); known[Y0:Y1, X0:X1] = 1; known *= step(soft(roof, A12.px, 1500), .002, .02); say('roofs', roof.mean().round(4), 'highest', high.max().round())
    # Windows, signs and yards: the higher the houses, the more light comes from them.
    houses = known * roof * (.035 + .30 * np.clip(high / np.maximum(roof, .1) / 90, 0, 1) ** 1.2) + (1 - known) * b * .035
    tall = soft(high, A12.px, 350); glow = np.clip(tall / 22, 0, 1) ** 1.3
    lon, lat = A12.places(); square = np.exp(-(((lon + 73.9857) * 84.3) ** 2 + ((lat - 40.7575) * 111.2) ** 2) / (2 * .22 ** 2)).astype(np.float32)
    P = streets(m, A12.px, dense); P = 1 - np.exp(-1.15 * P) + houses * on; G = world(A12, 4) * (1 + 1.5 * glow); L = even(P, G, A12.px, on) + web(m, A12.px)
    # Lamps stand in a row on a bridge. Between two of them it is darker.
    wet = 1 - on; beads = .10 + 1.7 * (np.cos(2 * np.pi * (np.arange(A12.w)[None] + np.arange(A12.h)[:, None] * .73) / 3.6) * .5 + .5) ** 1.5; L = np.where(wet > .5, np.clip(P, 0, 1) * .75 * beads, L); chance = np.random.default_rng(12); some = lambda s: (lambda q: q / q.std())(cv2.GaussianBlur(chance.standard_normal((A12.h, A12.w)).astype(np.float32), (0, 0), s))
    # No two blocks are lit alike, and light lies on the ground round a lamp.
    uneven = np.clip(1 + .26 * some(1.6) + .22 * some(11), .25, 2.2); L = np.clip(L * (1 + 1.6 * square) * np.where(wet > .5, 1, uneven), 0, 1); L = np.where(wet > .5, L, .70 * L + .30 * cv2.GaussianBlur(L, (0, 0), 1.4)).astype(np.float32); say('level 12', L.mean().round(4))
    write(L, A12, 12, 3); write(L, A12, 11, 3)
    # Five hundred kilometres round it at 76 m.
    A10 = Area(8, 10); m = np.load(T + 'roads.npy', mmap_mode='r'); b = A10.take(near, 1500, -78, 45, 2) / 255; dense = soft(b, A10.px, 900); on = land(A10); P = np.zeros((A10.h, A10.w), np.float32)
    seven = [m[k] for k in range(6)] + [np.zeros((1, 1), np.float16)]; P = 1 - np.exp(-1.15 * streets(seven, A10.px, dense)) + .035 * b
    # Toward the edge of what is told so finely the light of the roads grows faint, because beyond it nobody tells it.
    rim = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 1100, 0, 1); far = np.minimum(rim(A10.h)[:, None], rim(A10.w)[None]).astype(np.float32); far = far * far * (3 - 2 * far)
    L10 = np.where(on < .5, np.clip(P, 0, 1) * .75, even(P, world(A10, 4), A10.px, on)) + web(m, A10.px) * far; L10 = np.clip(L10, 0, 1).astype(np.float32); L10 = put(L10, A10, L, A12); say('level 10', L10.mean().round(4))
    for level in (10, 9, 8): write(L10, A10, level, 3)
    # And the east of North America at 611 m.
    east = mosaic('built-east', -90, 27, -54, 54, 300); held, at = L10, A10
    for level, every in ((7, 1), (6, 1), (5, 1)):
        for face in (3, 4):
            A = Area(level, level, face, 64); g = world(A, 1)
            if level > 5: b = (A.take(east, 300, -90, 54, 1) / 255) ** .85; l = even(b, g, A.px, np.ones_like(b)); l = np.where(soft(b, A.px, 3000) < 1e-4, 0, l)
            else: l = g
            if face == 3: l = put(l, A, held, at); keep = (l, A)
            else:
                up = None
                if up is not None: l = put(l, A, *up)
                north = (l, A)
            write(l.astype(np.float32), A, level, face)
        held, at = keep; L7N = north
    np.savez(T + 'level5.npz', three=held.astype(np.float32), four=L7N[0].astype(np.float32)); say('done')
