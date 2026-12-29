"""The land in its greenest quarter of the year, and how far it withers in the other half.

greenest.py <face> ...    writes made/green-N.npz: `colour` (shares of the light on the pixels of level 4, over the shore as
well), `green` (g on half the pixels, more than 0 where the northern summer is green) and `taken` (which source counts)."""
import sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, ways, places
from colour import blur, clear, spread
cv2.setNumThreads(2)
H = S // 2; WAY = np.array([1.20, .30, .50], np.float32); GREY = np.array([.3, .55, .15], np.float32)
# Withered land has the hue of straw. One number m from 0 to 1 says how far a place goes there, and how much lighter it gets.
STRAW = np.array([1.36, .905, .628], np.float32); LIGHTER = .87
def withered(c, m): m = m[..., None]; return c * (1 - m) + m * (c @ GREY)[..., None] * np.exp(LIGHTER * m) * STRAW
def withers(base, dry):
    """The m with which the green land comes nearest to the dry one."""
    out = np.zeros(base.shape[:2], np.float32); steps = np.linspace(0, 1, 11); T = np.log(np.maximum(dry, .004))
    for r in range(0, len(base), 264):
        b, want = base[r:r + 264], T[r:r + 264]; e = np.stack([((np.log(np.maximum(withered(b, np.full(b.shape[:2], m, np.float32)), .004)) - want) ** 2) @ np.array([1., 1.2, .6], np.float32) for m in steps]); k = np.clip(e.argmin(0), 1, 9)
        lo, mid, hi = (np.take_along_axis(e, (k + d)[None], 0)[0] for d in (-1, 0, 1)); out[r:r + 264] = np.clip((k + .5 * (lo - hi) / np.maximum(lo - 2 * mid + hi, 1e-4)) / 10, 0, 1)
    return out
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def small(a, f): return cv2.resize(a, (S // f, S // f), interpolation=cv2.INTER_AREA)
def large(a, n): return cv2.resize(a, (n, n), interpolation=cv2.INTER_LINEAR)
def veiled(c):
    """How much of a veil or of snow is left over the ground: 0 for clear land and for sand, 1 where nothing of it is seen."""
    v = (c[..., 2] - .5 * c[..., 1] - .008) / .575; return np.clip((v - .022) / .05, 0, 3).astype(np.float32)
def runs_on(out, shore):
    """Beyond the shore the colour of the land goes on, so that a coast stays clean when it is enlarged."""
    inland = (shore > .35).astype(np.float32); beyond, rest = np.zeros_like(out), np.ones((S, S), np.float32)
    for s, f in ((1.2, 1), (4, 2), (16, 8), (64, 16)):
        a, b = (out * inland[..., None], inland) if f == 1 else (small(out * inland[..., None], f), small(inland, f)); k = blur(b, s / f); m = blur(a, s / f) / np.maximum(k, 1e-5)[..., None]
        if f > 1: m, k = large(m, S), large(k, S)
        part = rest * np.clip(k * 6, 0, 1); beyond += part[..., None] * m; rest -= part
    return np.where((shore > .35)[..., None], out, beyond + rest[..., None] * np.array([.05, .06, .05], np.float32))
def index(c): return (np.log(np.maximum(c, .004)) @ WAY / (WAY @ WAY)).astype(np.float32)
def ratio(c): return np.maximum(c[..., 1], .004) / np.maximum(c[..., 0], .004)
def main(face):
    t = time.time(); d = np.load(f'{MADE}planes-{face}.npz'); old, shore, ice = (d[n].astype(np.float32) for n in ('colour', 'shore', 'ice')); land = shore > -1.5
    lon, lat = places(ways(face, np.arange(S) + .5, np.arange(S) + .5)); lon, lat = lon.astype(np.float32), lat.astype(np.float32); sources, scores, knowns, clean, halves = [], [], [], [], []
    # Round New York the finer sheets show the summer as the satellite has it, so here nothing is taken off there.
    near = np.clip(1.6 - np.hypot((lat - 41.2) / 4.5, (lon + 74) / 6), 0, 1)[..., None] if face in (3, 4) else None
    for q in ('Q3', 'Q1'):
        a = np.load(f'{MADE}2025.{q}-{face}.npz'); rgb, known = a['rgb'].astype(np.float32), blur((a['known'] > .4).astype(np.float32), 1.5) > .97; c, _ = clear(rgb, known, land); c = np.clip(c, .004, 1)
        k = (known & land).astype(np.float32); w = blur(k, 1.5); even = blur(c * k[..., None], 1.5) / np.maximum(w, 1e-3)[..., None]
        # The greenest is the one with the most leaves in it, and where there are few, the darker one. A veil is neither.
        scores.append(np.where(known & (w > .02), np.log(ratio(even)) - .5 * index(even) - 1.5 * veiled(even), -99).astype(np.float32)); knowns.append(known)
        # Where a third of the land round a place is under snow, thin snow lies on the rest too, and it would count as withered.
        lies = small((known & (shore > 1)).astype(np.float32), 4); snowy = blur(small(((veiled(c) > 1) & known & (shore > 1)).astype(np.float32), 4), 3) / np.maximum(blur(lies, 3), 1e-3)
        clean.append((known & (shore > .7) & (ice < .05)) * np.clip(1 - veiled(c) * 1.4, 0, 1).astype(np.float32) * (1 - large(step(snowy, .06, .3), S)))
        if q == 'Q3' and near is not None: c = c * (1 - near) + np.clip(rgb, .004, 1) * near
        k2 = small(clean[-1], 2); halves.append(small((c + np.clip(rgb, .004, 1)) / 2 * clean[-1][..., None], 2) / np.maximum(k2, 1e-3)[..., None]); sources.append(c); del rgb, even
    even = blur(old, 1.5); scores.append(np.log(ratio(even)) - .5 * index(even) - 1.5 * veiled(even) - .06); sources.append(old); del even
    s = np.stack(scores); del scores; s -= s.max(0); w = np.exp(s / .035); w[2] = np.maximum(w[2], step(ice, .1, .5) * 50); w /= w.sum(0); w = np.stack([blur(v, 1.0) for v in w]); w[0] *= knowns[0]; w[1] *= knowns[1]; w /= np.maximum(w.sum(0), 1e-6); del s
    colour = sum(v[..., None] * c for v, c in zip(w, sources))
    # The path of the satellite shows in woods that are dark all year as wide stripes. There what is even over 300 km counts.
    if face in (0, 1, 2, 3):
        f = 4; woods = small((step(ratio(colour), 1.2, 1.4) * (shore > 1) * (np.abs(lat) < 20)).astype(np.float32), f); parts = small(colour * (shore > 1)[..., None], f) / np.maximum(small((shore > 1).astype(np.float32), f), .05)[..., None]; q = parts.shape[0]
        fine, broad = (blur(np.log(np.maximum(parts, .004)) * woods[..., None], s) / np.maximum(blur(woods, s), 1e-3)[..., None] for s in (2.2, 45)); m = blur(woods, 1.5) * .85
        colour *= np.exp(large(np.clip(broad - fine, -.35, .35) * m[..., None], S))
    most = colour.max(-1); colour *= (np.minimum(most, .62 + .26 * (1 - np.exp(-np.maximum(most - .62, 0) / .3))) / np.maximum(most, 1e-4))[..., None]
    # How the land withers: how much farther along that way the drier quarter is than the colour that is taken.
    told = [small(index(c) * k, 2) / np.maximum(small(k, 2), 1e-3) for c, k in zip(sources[:2], clean)]; sure = [small(k, 2) for k in clean]; leaf = np.minimum(*(small(ratio(c) * k, 2) / np.maximum(small(k, 2), 1e-3) for c, k in zip(sources[:2], clean)))
    both = np.minimum(*sure); both = np.where(both > .3, both, 0).astype(np.float32); north = told[1] > told[0]; base = small(colour, 2); g = np.where(both > 0, withers(base, np.where(north[..., None], halves[1], halves[0])) * np.where(north, 1, -1), 0).astype(np.float32)
    # What is as green in both quarters stays so. What differs there is the air.
    g *= (1 - .95 * step(leaf, 1.12, 1.35)) * step(ratio(base), .66, .84); g = np.clip(g, -.88, .88); del sources, clean
    fill, rest = g * np.clip(both / .6, 0, 1), 1 - np.clip(both / .6, 0, 1)
    for sc in (1.5, 4, 12, 30):
        k = blur(both, sc); m = blur(g * both, sc) / np.maximum(k, 1e-4); part = rest * np.clip(k * 5, 0, 1) * (1 if sc < 20 else .7); fill += part * m; rest -= part
    # Where nothing near is known the land under snow is: woods of needles stay as they are, and open land withers.
    grey = base @ GREY; own = (.22 + .4 * step(grey, .032, .065)) * step(ratio(base), .7, .9); green = fill + rest * own * step(small(lat, 2), 24, 40)
    green *= (1 - np.clip(small(ice, 2) * 2, 0, 1)) * (1 - np.clip(veiled(base), 0, 1)); inland = (small(shore, 2) > .2).astype(np.float32)
    # Over the shore it runs on as the colour does.
    out, left = green * inland, 1 - inland
    for sc in (1, 3, 10): k = blur(inland, sc); part = left * np.clip(k * 6, 0, 1); out += part * blur(green * inland, sc) / np.maximum(k, 1e-4); left -= part
    np.savez(f'{MADE}green-{face}.npz', colour=runs_on(colour, shore).astype(np.float16), green=np.clip(out, -1, 1).astype(np.float16), taken=np.moveaxis(w, 0, -1)[::4, ::4].astype(np.float16))
    k = shore > 1; print(face, 'taken', [round(float(v[k].mean()), 3) for v in w], 'green', np.percentile(out[small(shore, 2) > 1], [1, 10, 50, 90, 99]).round(2), round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__':
    for face in map(int, sys.argv[1:]): main(face)
