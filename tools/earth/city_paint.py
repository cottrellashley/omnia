"""Paints New York from above: each roof in the colour that the satellite saw there, streets and yards round it.

city_paint.py <out.npy>     the canvas of city.py as shares of the light, 8192 x 8192 x 3, float16"""
import sys, time, numpy as np, cv2, concurrent.futures as cf
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
import city
cv2.setNumThreads(1)
G = np.array([.3, .55, .15], np.float32)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s) if s < 12 else cv2.resize(cv2.GaussianBlur(cv2.resize(a, None, fx=1 / 8, fy=1 / 8, interpolation=cv2.INTER_AREA), (0, 0), s / 8), (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def brush(a, r):
    q = np.sqrt(np.maximum(a, 0)); l = q @ G; s = r * .55; h, w = l.shape; import math
    M = cv2.GaussianBlur(q, (0, 0), s); V = np.maximum(cv2.GaussianBlur(l * l, (0, 0), s) - cv2.GaussianBlur(l, (0, 0), s) ** 2, 0) + 2e-5; o, S = np.zeros_like(q), np.zeros_like(l)
    for i in range(8):
        T = np.array([[1, 0, -round(math.cos(i * math.pi / 4) * r)], [0, 1, -round(math.sin(i * math.pi / 4) * r)]], np.float32); sh = lambda z: cv2.warpAffine(z, T, (w, h), flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
        k = 1 / sh(V) ** 4; o += sh(M) * k[..., None]; S += k
    return (o / S[..., None]) ** 2
def paint(sat, roof, street, high, which):
    """sat: shares of the light. Gives the same place painted, and how much of it is town."""
    l = sat @ G; built = np.clip(blur(roof, 8) * 2.2, 0, 1)
    # The shadow of a tower lies on roofs and streets beside it. A roof there gets back the light of the roofs around.
    w = roof * (l > .05) + 1e-4; around = blur(l * w, 40) / blur(w, 40); dark = 1 - step(.55, .95, l / np.maximum(around, 1e-3)); lift = 1 + dark * roof * (np.clip(around * .9 / np.maximum(l, .004), 1, 14) - 1)
    own = sat * lift[..., None]
    # Ground in such a shadow gets it back as well, but for woods, which are dark by themselves.
    leaf = step(1., 1.12, sat[..., 1] / np.maximum(sat[..., 0], 1e-3)); sat = sat * (1 + dark * built * (1 - leaf) * (np.clip(around * .75 / np.maximum(l, .004), 1, 14) - 1))[..., None]
    # One roof has one colour: the mean of what was seen on it. A house of a few pixels takes that of its own place.
    n = int(which.max()) + 1; k = np.bincount(which.ravel(), minlength=n).astype(np.float32); mean = np.stack([np.bincount(which.ravel(), own[..., c].ravel(), minlength=n) for c in range(3)], -1).astype(np.float32) / np.maximum(k, 1)[:, None]
    flat = mean[which]; one = step(3, 12, k)[which] * (which > 0); roofs = own + (flat - own) * (.8 * one)[..., None]
    # Roofs differ a little more than a picture of 10 m a pixel can tell.
    lr = roofs @ G; roofs = roofs * (np.clip(1 + 1.35 * (lr / np.maximum(blur(lr * w, 12) / blur(w, 12), 1e-3) - 1), .55, 1.9) / np.maximum(lr / np.maximum(blur(lr * w, 12) / blur(w, 12), 1e-3), .2))[..., None]
    # A street is dark, and darker between high walls.
    deep = np.clip(blur(high, 2.5) / 90, 0, 1); road = np.float32([.074, .073, .074]) * (1 - .35 * deep)[..., None]
    calm = brush(brush(sat, 3), 2); lc = calm @ G; yard = calm * np.clip(.6 * np.maximum(around, .06) / np.maximum(lc, .02), 1, 1.8)[..., None] ** (built[..., None] * (1 - step(1., 1.12, calm[..., 1] / np.maximum(calm[..., 0], 1e-3))[..., None]))
    rest = np.clip(1 - roof - street, 0, 1); all_ = (roofs * roof[..., None] + road * street[..., None] + yard * rest[..., None]) / np.maximum(roof + street + rest, 1e-3)[..., None]
    # As light over all as the satellite saw it, without its shadows.
    k = blur(sat, 16) / np.maximum(blur(all_, 16), 1e-3)
    all_ = all_ * np.clip(k, .6, 1.7)
    # A little of what the satellite saw between the outlines: trees along a street, cars, the backs of houses.
    near = blur(l, 2.5); fine = np.clip(l / np.maximum(near, 1e-3), .5, 1.7); return all_ * (1 + .35 * (fine - 1) * (1 - dark))[..., None], built
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.power(np.maximum(a, 1e-9), 1 / 2.4) - .055)
def in_ink(seen):
    """What the screen shows by day, close to what the engine makes of it."""
    leaf = step(.885, 1.2, seen[..., 1] / np.maximum(seen[..., 0], .001)) * (1 - step(.8, 1, seen[..., 2] / np.maximum(seen[..., 1], .001))); grey = seen @ G
    full = np.float32([1.31, 1.23, 1.15]) + (np.float32([1.31, 1.18, .82]) - np.float32([1.31, 1.23, 1.15])) * leaf[..., None]; full = full + (1.1 - full) * step(.3, .7, grey)[..., None]
    c = seen * full; g = (c @ G)[..., None]; wash = 1.06 * np.maximum(g + 1.62 * (c - g), 0) ** .77; wash = wash + (np.float32([.95, .87, .72]) - wash) * .055
    return (np.clip(srgb(wash * 1.12), 0, 1) * 255).astype(np.uint8)
def block(job):
    """A square of the canvas, with enough round it that no edge shows between two of them."""
    r, c, side, round_ = job; M = 4; r0, c0 = max(0, r - round_), max(0, c - round_); r1, c1 = min(city.H, r + side + round_), min(city.W, c + side + round_); s = (slice(r0, r1), slice(c0, c1))
    sat = np.array(np.load(city.OUT + 'sat.npy', mmap_mode='r')[r0 + M:r1 + M, c0 + M:c1 + M]).astype(np.float32); parts = [np.array(np.load(city.OUT + k + '.npy', mmap_mode='r')[s]) for k in ('roof', 'street', 'high', 'which')]
    _, which = np.unique(parts[3], return_inverse=True); which = which.reshape(parts[3].shape) + (0 if (parts[3] == 0).any() else 1)
    out, built = paint(sat, *(p.astype(np.float32) for p in parts[:3]), which); to = (slice(r - r0, r - r0 + side), slice(c - c0, c - c0 + side)); return r, c, np.dstack([out[to], built[to]]).astype(np.float16)
if __name__ == '__main__':
    t = time.time(); d = np.load(city.OUT + 'outlines.npz')
    if len(sys.argv) > 2:
        c = np.load(city.OUT + '12-3.npz'); M = 4; x, y = (int(v) for v in city.pixels(float(sys.argv[2]), float(sys.argv[3]))); s = (slice(y - 400, y + 400), slice(x - 600, x + 600))
        sat = c['rgb'][M:-M, M:-M][s].astype(np.float32); parts = [d[k][s].astype(np.float32) for k in ('roof', 'street', 'high')] + [d['which'][s]]; out, built = paint(sat, *parts)
        cv2.imwrite(sys.argv[1], np.vstack([in_ink(out), in_ink(brush(brush(sat, 4), 3)), in_ink(sat)])[..., ::-1])
    else:
        for k in ('roof', 'street', 'high', 'which'): np.save(city.OUT + k + '.npy', d[k])
        np.save(city.OUT + 'sat.npy', np.load(city.OUT + '12-3.npz')['rgb']); side = 2048; whole = np.lib.format.open_memmap(sys.argv[1], 'w+', np.float16, (city.H, city.W, 4))
        with cf.ProcessPoolExecutor(3) as pool:
            for r, c, a in pool.map(block, [(r, c, side, 160) for r in range(0, city.H, side) for c in range(0, city.W, side)]): whole[r:r + side, c:c + side] = a
        whole.flush()
    print('painted', round(time.time() - t, 1), 's')
