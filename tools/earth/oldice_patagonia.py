"""The ice sheet of Patagonia as a model of it has it, on the pixels of the faces 3 and 5: how thick at its greatest."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import glob, re, sys, numpy as np, netCDF4, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import ways, places, S
from scipy.spatial import cKDTree
H = S // 2; B = (WORK + 'oldice/'); held = {}
for f in glob.glob(B + 'patagonia/*UKP37*2d_*ka.nc'):
    d = netCDF4.Dataset(f); k = int(re.search(r'_(\d+)ka', f)[1]); m = np.ma.filled(d['mask'][:], 1); h = np.nan_to_num(np.ma.filled(d['H'][:], 0)); held[k] = np.where((m == 0) | (m == 3), h, 0); lon, lat = np.ma.filled(d['lon'][:], np.nan), np.ma.filled(d['lat'][:], np.nan)
for k in sorted(held): a = held[k] > 20; print(k, 'ka', round(a.sum() * 64 / 1e6, 3), 'Mkm2', round(held[k].sum() * 64e6 / 1e15 * 1, 2), '1e15 m3', 'from', round(float(lat[a].min()), 1), 'to', round(float(lat[a].max()), 1))
most = max(held, key=lambda k: (held[k] > 20).sum()); print('greatest at', most, 'ka'); u = lambda lo, la: np.stack([np.cos(np.radians(la)) * np.cos(np.radians(lo)), np.cos(np.radians(la)) * np.sin(np.radians(lo)), np.sin(np.radians(la))], -1)
tree = cKDTree(u(lon, lat).reshape(-1, 3)); ice = np.stack([(held[k] > 20).astype(np.float32).ravel() for k in (most, 15)], -1)
# On one flat map of the region, so that the faces agree where they meet.
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from oldice_sheets import from_faces
n, KM, R, LO, LA = 760, 4.0, 6371., np.radians(-71.), np.radians(-46.5)
e, no, up = np.array([-np.sin(LO), np.cos(LO), 0]), np.array([-np.sin(LA) * np.cos(LO), -np.sin(LA) * np.sin(LO), np.cos(LA)]), np.array([np.cos(LA) * np.cos(LO), np.cos(LA) * np.sin(LO), np.sin(LA)])
y, x = np.mgrid[0:n, 0:n]; U, V = (x - n / 2 + .5) * KM / (2 * R), (n / 2 - y - .5) * KM / (2 * R); r2 = U * U + V * V
D = ((2 * U)[..., None] * e + (2 * V)[..., None] * no + (1 - r2)[..., None] * up) / (1 + r2)[..., None]; lo, la = np.degrees(np.arctan2(D[..., 1], D[..., 0])).astype(np.float32), np.degrees(np.arcsin(np.clip(D[..., 2], -1, 1))).astype(np.float32)
d, i = tree.query(D.reshape(-1, 3), k=4, distance_upper_bound=16 / 6371); ok = np.isfinite(d); w = np.where(ok, 1 / np.maximum(d, 1e-5) ** 2, 0); i = np.where(ok, i, 0)
big = cv2.GaussianBlur(((ice[i, 0] * w).sum(1) / np.maximum(w.sum(1), 1e-9)).reshape(n, n).astype(np.float32), (0, 0), 1.3) > .5
now, high = from_faces('ice', lo, la) > .4, from_faces('high', lo, la); core = now & big; dist = lambda m: cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
d0, d1, d2 = dist(~core), dist(big), dist(~big); a = np.where(big, .66 * (d0 / np.maximum(d0 + d1, 1e-3)) ** .34, np.minimum(1.3, .66 + .03 * d2)).astype(np.float32); a = cv2.GaussianBlur(a, (0, 0), 1.6)
rise = np.clip((high - cv2.GaussianBlur(high, (0, 0), 7)) / 700, -1, 1); a = np.where(a < 1.2, a + rise * .08 * np.clip((a - .1) / .3, 0, 1), a).astype(np.float32); print('sheet', round(big.sum() * KM * KM / 1e6, 3), 'Mkm2, at 0.46', round((a <= .46).sum() * KM * KM / 1e6, 3), 'at 0.3', round((a <= .3).sum() * KM * KM / 1e6, 3))
for face in (3, 5):
    at = np.arange(H) * 2 + 1.0; q = ways(face, at, at); z = q @ up; px, py = (q @ e) / (1 + z) * 2 * R / KM + n / 2 - .5, n / 2 - .5 - (q @ no) / (1 + z) * 2 * R / KM
    v = cv2.remap(a, np.where(z > .2, px, -9).astype(np.float32), np.where(z > .2, py, -9).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=1.3); np.save(f'{B}patagonia-{face}.npy', v.astype(np.float16)); print(face, (v < .66).sum())
