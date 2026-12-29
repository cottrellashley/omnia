import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import time, sys, numpy as np, cv2
OUT = (WORK + 'times/sea/'); t = time.time(); N = 8192
low = np.load(OUT + 'low.npy').astype(np.float32); b = np.load(OUT + 'bits-low.npy')
water = ((b & 1) == 0); lakes = (b & 2) > 0; depth = np.where(water & ~lakes, np.maximum(-low, .5), 0)
# Two columns of the other side on each side, so that the date line parts nothing.
def spot(lon, lat): x = int((lon + 180) / 360 * N); la = np.radians(lat); return int((1 - np.arcsinh(np.tan(la)) / np.pi) / 2 * N), x
LEVELS = [2, 4, 6, 8, 10, 12, 15, 18, 21, 25, 29, 33, 37, 41, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 140, 150]
joined = np.zeros((N, N), np.uint8); big = np.zeros((N, N), bool)
for level in LEVELS:
    m = (depth > level).astype(np.uint8); n, lab, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    # The oceans, from places in the middle of each, and whatever touches them over the date line.
    sea = {lab[spot(*p)] for p in ((-40, 30), (-150, 0), (170, 20), (75, -20), (-20, -30))} - {0}
    left, right = lab[:, 0], lab[:, -1]
    for _ in range(3):
        for a, c in zip(left, right):
            if a and c and ((a in sea) != (c in sea)): sea |= {a, c}
    is_sea = np.zeros(n, bool); is_sea[list(sea)] = True; there = is_sea[lab]; joined[there] = level
    print(level, 'sea', round(float(there.mean()), 4), 'cut off', round(float((m > 0).mean() - there.mean()), 5), round(time.time() - t, 1), flush=True)
joined[joined >= 150] = 255; np.save(OUT + 'joined.npy', joined)
P = {'Black Sea 35E 43N': (35, 43), 'Black NW 31E 46N': (31, 46), 'Marmara 28E 40.7N': (28, 40.75), 'Azov': (36.5, 46), 'Baltic 19E 56N': (19, 56), 'Bothnia 20E 62N': (20, 62), 'Gulf 51E 27N': (51, 27), 'Red Sea 38E 21N': (38, 21), 'Japan Sea 135E 40N': (135, 40),
     'Carpentaria 139E 13S': (139, -13), 'Hudson Bay': (-85, 60), 'Kattegat 11.5E 57N': (11.5, 57), 'SF bay 122.3W 37.7N': (-122.3, 37.7), 'Chesapeake 76.2W 38N': (-76.2, 38), 'Sulu 120E 9N': (120, 9), 'Adriatic 14E 44N': (14, 44), 'Med 18E 36N': (18, 36), 'Thailand 101.5E 10N': (101.5, 10), 'Puget 122.4W 47.8N': (-122.4, 47.8), 'Bass 146E 40S':(146,-40), 'White Sea 38E 65.5N':(38,65.5), 'Kara 70E 73N':(70,73), 'Gulf St Lawrence':(-62,48)}
for name, p in P.items():
    r, c = spot(*p); d = depth[r-2:r+3, c-2:c+3]; print(f'{name:26s} depth {np.median(d):7.1f}  joined down to {joined[r, c]}')
