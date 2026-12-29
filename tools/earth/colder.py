"""colder.py <face> ... -> times/cold-N.npz: `land` and `water`, the number of snow and ice for places that have none today.

Today such a place needs no number but "never". In an ice age some of them turn white. The shader makes snow and ice come easier by so
much on cold dates (`SHIFT`, at the coldest). So the number of a place says how much colder its winter has to get before water freezes
there, or snow stays, against how much colder it was in the last ice age (`FELL`, in kelvin)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE, ways, places
import snow_ice
from snow_ice import H, TOP, COOLS, half, on, spread_on, runs_on, step
cv2.setNumThreads(1)
SHIFT = {'land': .175, 'water': .245}      # what the shader adds at the coldest, with 0.7 of the ice of all ice ages
LEAST = {'land': .062, 'water': .105}      # so far from its edge no ragged edge reaches a place that has none today
d = np.load((WORK + 'climate/year.npz')); sea = d['sea'] > .5; cold = d['warm'] - d['swing']
if __name__ == '__main__':
    q = snow_ice.climate(); winter = {'land': spread_on(cold, ~sea), 'water': spread_on(cold, sea)}
    for face in map(int, sys.argv[1:]):
        p, f = np.load(f'{MADE}planes-{face}.npz'), np.load(f'{MADE}face-{face}.npz'); shore, high, lake = half(np.clip(p['shore'].astype(np.float32), -40, 40)), half(p['high']), half(f['lake'].astype(np.float32))
        at = (np.arange(H) + .5) * 2; lon, lat = places(ways(face, at, at)); lon = (lon + 180) % 360 - 180; told, rest = runs_on(np.maximum(high, 0), ((shore > 1) & (lake < .05)).astype(np.float32), (1, 3, 10)); up = told + rest * np.maximum(on(q['high'], lon, lat), 0)
        land = on(winter['land'], lon, lat) - COOLS / 1000 * (up - on(q['high'], lon, lat)); wide = np.abs(lat)
        # How much colder the winters of the last ice age were: most beside the great ice, and least at the equator.
        fell = np.interp(wide, [0, 20, 30, 40, 50, 60], [5, 5, 7, 10, 14, 16]); fell = np.where(lat < 0, np.minimum(fell, 8), fell)
        atlantic = step(np.interp(lon, [-100, -85, 25, 45], [0, 1, 1, 0]), 0, 1); north = 5 + 3.5 * atlantic; seas = np.where(lat < 0, 6.5, north)
        out = {'land': -TOP - np.maximum(LEAST['land'], SHIFT['land'] * land / fell), 'water': -TOP - np.maximum(LEAST['water'], SHIFT['water'] * (on(winter['water'], lon, lat) + 1.8) / seas)}
        out['water'] = out['water'] * (1 - lake) + lake * (-TOP - np.maximum(LEAST['water'], SHIFT['water'] * (land + 4) / fell))
        np.savez(f'{WORK}times/cold-{face}.npz', **{k: np.clip(v, -1, 1).astype(np.float16) for k, v in out.items()}); print(face, {k: round(float((v > -TOP - SHIFT[k]).mean()), 3) for k, v in out.items()}, flush=True)
