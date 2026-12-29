"""Which water stays when the sea falls: basins behind a pass, wider than 2,000 square km, below that pass. Lakes and rivers come in planes.py."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import time, numpy as np, cv2
OUT = (WORK + 'times/sea/'); t = time.time(); N = 8192
LEVELS = np.array([2, 4, 6, 8, 10, 12, 15, 18, 21, 25, 29, 33, 37, 41, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 140, 150])
low = np.load(OUT + 'low.npy').astype(np.float32); b = np.load(OUT + 'bits-low.npy'); joined = np.load(OUT + 'joined.npy')
depth = np.where(((b & 1) == 0) & ((b & 2) == 0), np.maximum(-low, .5), 0)
above = np.full(256, 999, np.float32); above[0] = 2
for i, l in enumerate(LEVELS[:-1]): above[l] = LEVELS[i + 1]
stays = (depth > above[joined]).astype(np.uint8)
n, lab, stats, mid = cv2.connectedComponentsWithStats(stays, connectivity=8)
lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(N) + .5) / N)))); cell = (40075 / N * np.cos(np.radians(lat))) ** 2
area = np.bincount(lab.ravel(), weights=np.repeat(cell, N), minlength=n); area[0] = 0; keep = area > 2000; stays = keep[lab]
for i in np.argsort(-area)[:32]:
    x, y = mid[i]; below = np.percentile(joined[lab == i], 50) if area[i] > 2e4 else -1
    print(f'{area[i]:10.0f} km2 round {x / N * 360 - 180:7.1f} E {lat[int(y)]:6.1f} N, pass at {below}')
print(keep.sum(), 'basins', round(time.time() - t, 1), 's'); np.save(OUT + 'stays.npy', stays)
small = cv2.resize((np.dstack([stays * 255, (depth > 0) * 90, ((b & 2) > 0) * 255]).astype(np.uint8)), (2048, 2048), interpolation=cv2.INTER_AREA)[300:1500]; cv2.imwrite((WORK + 'times/look/sea-stays.png'), small)
