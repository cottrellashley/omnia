"""All that a face shows, as plain numbers of level 4: the colour of the land, and how deep, how lit and how icy it is."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2
from PIL import Image
cv2.setNumThreads(1)
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, S, M, N, ways, places
from colour import blur, spread
def step(a, lo, hi): t = np.clip((a - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t)
def from_degrees(a, lon, lat):
    H, W = a.shape[:2]; a = np.concatenate([a[:, -2:], a, a[:, :2]], 1)
    return cv2.remap(a, ((lon + 180) * W / 360 - 0.5 + 2).astype(np.float32), ((90 - lat) * H / 180 - 0.5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
if __name__ == '__main__':
    night = np.asarray(Image.open((WORK + 'maps/x-globe/package/example/img/earth-night.jpg')).convert('RGB')).astype(np.float32) / 255
    night = np.clip(night[..., 0] - 0.32 * night[..., 2] - 0.03, 0, None) / 0.22
    for face in map(int, sys.argv[1:]):
        t = time.time(); d = np.load(f'{MADE}face-{face}.npz'); get = lambda n: d[n].astype(np.float32); q = np.load(f'{MADE}land-{face}.npz')
        rgb, known, shore, ice, high, lake, town = q['rgb'].astype(np.float32), q['known'], get('shore'), get('ice'), get('high'), get('lake'), get('town')
        at = np.arange(S) + 0.5; lon, lat = places(ways(face, at, at)); lon, lat = lon.astype(np.float32), lat.astype(np.float32)
        # The satellite has no picture beyond 72 degrees north, and none of Antarctica. Bare ground there takes the colour of what lies nearest.
        sure = (known & (shore > 0.7) & (ice < 0.02) & (rgb[..., 2] < 0.3)).astype(np.float32)
        fill, held = np.zeros_like(rgb), np.zeros((S, S), np.float32); rest = np.ones((S, S), np.float32)
        for s, f in ((3, 1), (12, 4), (50, 8), (200, 16)):
            small = lambda a: cv2.resize(a, (S // f, S // f), interpolation=cv2.INTER_AREA)
            m, w = spread(small(rgb * sure[..., None]) / np.maximum(small(sure), 1e-4)[..., None], small(sure), s / f)
            m, w = cv2.resize(m, (S, S), interpolation=cv2.INTER_LINEAR), cv2.resize(w, (S, S), interpolation=cv2.INTER_LINEAR)
            own = rest * np.clip(w * 6, 0, 1); fill += own[..., None] * m; rest -= own
        far = np.array([0.105, 0.088, 0.066], np.float32) if face != 5 else np.array([0.13, 0.11, 0.095], np.float32)
        bare = fill + rest[..., None] * far
        # High and rough ground is paler, and holds some snow in the far north.
        rough = blur(np.abs(high - blur(high, 3)), 1.5)
        bare = bare * (0.85 + 0.3 * step(rough, 0, 160))[..., None]
        white = np.dstack([0.63 + 0.21 * step(high, 150, 1500), 0.69 + 0.18 * step(high, 150, 1500), 0.74 + 0.16 * step(high, 150, 1500)]).astype(np.float32)
        own = np.clip(blur((known & (shore > -0.5)).astype(np.float32), 1.0) * 2 - 1, 0, 1) * known
        out = own[..., None] * rgb + (1 - own[..., None]) * (ice[..., None] * white + (1 - ice[..., None]) * bare)
        if face == 5: out = np.where((lat < -60)[..., None], ice[..., None] * white + (1 - ice[..., None]) * bare, out)
        # Ice throws back most of the light and never all of it. A cloud in the picture is let down to the ground round it.
        most = out.max(-1); out *= (np.minimum(most, 0.62 + 0.26 * (1 - np.exp(-np.maximum(most - 0.62, 0) / 0.3))) / np.maximum(most, 1e-4))[..., None]
        # Beyond the shore the colour of the land runs on, so that a coast stays clean when it is enlarged.
        inland = (shore > 0.35).astype(np.float32); beyond, rest = np.zeros_like(out), np.ones((S, S), np.float32)
        for s, f in ((1.2, 1), (4, 2), (16, 8), (64, 16)):
            small = lambda a: cv2.resize(a, (S // f, S // f), interpolation=cv2.INTER_AREA) if f > 1 else a
            m, w = spread(small(out * inland[..., None]) / np.maximum(small(inland), 1e-4)[..., None], small(inland), s / f)
            if f > 1: m, w = cv2.resize(m, (S, S), interpolation=cv2.INTER_LINEAR), cv2.resize(w, (S, S), interpolation=cv2.INTER_LINEAR)
            part = rest * np.clip(w * 6, 0, 1); beyond += part[..., None] * m; rest -= part
        beyond += rest[..., None] * np.array([0.05, 0.06, 0.05], np.float32)
        out = np.where((shore > 0.35)[..., None], out, beyond)
        # How deep the water is. A lake has no floor in the heights, so it gets one from how far its shore is.
        deep = np.where(lake > 0.3, np.clip(-shore, 0, 40) * 9.0, np.maximum(-high, 0)); deep = np.where(shore > 0.6, 0, np.maximum(deep, np.clip(-shore, 0, 1) * 4))
        # Light at night, drawn together where the towns are.
        lit = np.clip(from_degrees(night, lon, lat), 0, None); near = blur(town, 2.2)
        lit = lit * np.clip(0.45 + 1.1 * town / np.maximum(near, 0.06), 0.3, 2.2) + 0.35 * town
        lit = np.where(shore > -1, np.clip(lit, 0, 1.6) / 1.6, 0) * (1 - ice) * step(lit, 0.03, 0.12)
        np.savez(f'{MADE}planes-{face}.npz', colour=out.astype(np.float16), shore=shore.astype(np.float16), high=high.astype(np.float32), deep=deep.astype(np.float32), lit=lit.astype(np.float16), ice=ice.astype(np.float16))
        print(face, round(time.time() - t, 1), 's', 'deepest', deep.max().round(), 'lit', (lit > 0.05).mean().round(4), flush=True)
