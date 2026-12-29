"""ice_sea.py <face> ... -> times/frozen-N.npz, on the half pixels of level 4: `needed`, how much of the most ice has to lie on the world before a sea is frozen all
year (the A of water, as 1 - needed), and `water`, how cold a winter has to get for a sea without ice today (R of water).

The edges of the coldest time come from sea-ice-of-the-ice-age.json: Amrhein and others (2018), and in the south in summer the paper of 2022.
In the Nordic Seas the sources differ from 50 to 66 N in winter, and this takes the middle."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, json, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, ways, places
import snow_ice
from snow_ice import H, TOP, half, on, spread_on, step
cv2.setNumThreads(1)
SHIFT, LEAST, COLDEST = .245, .105, .69
d = np.load((WORK + 'climate/year.npz')); sea = d['sea'] > .5; cold = d['warm'] - d['swing']; frozen = d['frozen']; e = json.load(open((WORK + 'given/sea-ice-of-the-ice-age.json')))
GRID = np.arange(1440) * .25                                    # degrees east
def edge(values, soft):
    lon = np.array(e['longitudes'], float) % 360; k = np.argsort(lon); lon, v = lon[k], np.array(values, float)[k]
    line = np.interp(GRID, np.r_[lon[-1] - 360, lon, lon[0] + 360], np.r_[v[-1], v, v[0]]); w = np.fft.rfft(line) * np.exp(-.5 * (np.fft.rfftfreq(1440, .25) * 2 * np.pi * soft) ** 2); return np.fft.irfft(w, 1440)
winter_n = np.array(e['north']['late winter (March)'], float); lons = np.array(e['longitudes'], float)
winter_n = np.where((lons >= -40) & (lons <= 20), np.interp(lons, [-40, -30, -20, -10, 0, 10, 20], [47, 54, 57, 58, 60, 62, 64]), winter_n)
winter = {1: edge(winter_n, 4), -1: edge(e['south']['late winter (September)'], 4)}; summer = {1: edge(e['north']['late summer (September)'], 5), -1: edge(e['south']['late summer (February)'], 4)}
LAT = 90 - np.arange(721) * .25
def today_summer(side):
    """Where the sea is frozen all year today, for each longitude, or the shore where it is nowhere."""
    out = np.full(1440, np.nan); rows = np.where(side * LAT > 50)[0]; rows = rows[np.argsort(side * LAT[rows])]
    for c in range(1440):
        own = [LAT[r] for r in rows if sea[r, c] and frozen[r, c] > 345]; out[c] = own[0] if own else np.nan
        if not own: wet = [LAT[r] for r in rows if sea[r, c]]; out[c] = (wet[-1] if side < 0 else 84) if wet else side * 84
    w = np.fft.rfft(np.nan_to_num(out, nan=side * 80)) * np.exp(-.5 * (np.fft.rfftfreq(1440, .25) * 2 * np.pi * 4) ** 2); return np.fft.irfft(w, 1440)
now = {s: today_summer(s) for s in (1, -1)}
t_edge = {}
for s in (1, -1):
    line = spread_on(cold, sea); v = np.array([line[int(round((90 - winter[s][c]) * 4)), c] for c in range(1440)]) + 1.8; w = np.fft.rfft(np.clip(v, 2, 9)) * np.exp(-.5 * (np.fft.rfftfreq(1440, .25) * 2 * np.pi * 6) ** 2); t_edge[s] = np.fft.irfft(w, 1440)
if __name__ == '__main__':
    show = list(range(0, 1440, 120)); print('lon', [int(GRID[c]) for c in show]); print('today, summer, N', now[1][show].round(1), 'S', now[-1][show].round(1)); print('coldest, summer, N', summer[1][show].round(1), 'S', summer[-1][show].round(1)); print('warmer than freezing at the winter edge, N', t_edge[1][show].round(1), 'S', t_edge[-1][show].round(1))
    warmth = spread_on(cold, sea)
    for face in map(int, sys.argv[1:]):
        at = (np.arange(H) + .5) * 2; lon, lat = places(ways(face, at, at)); lon = lon % 360; row = lambda a: np.interp(lon, np.r_[GRID, 360], np.r_[a, a[0]]); needed, over = np.ones((H, H), np.float32) * 1.3, np.ones((H, H), np.float32)
        for s in (1, -1):
            here = s * lat > 0; a, b = s * row(now[s]), s * row(summer[s]); gap = np.maximum(a - b, 2); needed = np.where(here, COLDEST * (a - s * lat) / gap, needed); over = np.where(here, (on(warmth, lon, lat) + 1.8) / row(t_edge[s]), over)
        water = -TOP - np.maximum(LEAST, SHIFT * over); np.savez(f'{WORK}times/frozen-{face}.npz', needed=np.clip(needed, .02, 1).astype(np.float16), water=np.clip(water, -1, 1).astype(np.float16)); print(face, 'frozen all year at the coldest', round(float((needed < COLDEST).mean()), 3), 'in winter', round(float((water > -TOP - SHIFT).mean()), 3), flush=True)
