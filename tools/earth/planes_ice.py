"""planes_ice.py <face> ... -> times/white-N.npz, on the half pixels of level 4: `land` and `water`, under which height of the lamp snow lies on land and
ice on water, and `needed`, which share of the most ice has to lie on the world before a place is white all year.

Today's snow and ice are those of snow_ice.py. A place that has none today gets a number too: colder.py on land and on lakes, ice_sea.py on the
sea. `needed` is that of the great ice, and beyond it that of the sea before it (fringe.py), and round Antarctica (ice_sea.py)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.'); sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import MADE
from snow_ice import H, TOP, half, snow_and_ice, step
from frame import on_faces
cv2.setNumThreads(1)
fringe = np.load((WORK + 'times/fringe.npz'))['first']
for face in map(int, sys.argv[1:]):
    t = time.time(); d, f = np.load(f'{MADE}planes-{face}.npz'), np.load(f'{MADE}face-{face}.npz'); lake = half(f['lake'].astype(np.float32))
    land, water = snow_and_ice(face, half(np.clip(d['shore'].astype(np.float32), -40, 40)), half(d['high']), lake, half(d['ice'])); cold, sea = np.load(f'cold-{face}.npz'), np.load(f'frozen-{face}.npz')
    c_land = np.maximum(land, cold['land'].astype(np.float32)); c_water = np.maximum(water, sea['water'].astype(np.float32) * (1 - lake) + cold['water'].astype(np.float32) * lake)
    # Only water that is still there once the sea has fallen by 125 m. A shelf that has come up is land, and a basin on it is a lake.
    deep = half((-d['high'].astype(np.float32)) * (d['shore'] < 0)); wet = np.load(f'sea/planes-{face}.npz')['wet'].astype(np.float32); needed = np.load(f'ice-{face}.npy').astype(np.float32); by_sea = sea['needed'].astype(np.float32)
    # Such a belt lies on a sea that froze over in winter at the coldest. In a gulf that was nearly as cold it is narrower. Off New York the
    # ice ended on land, before warm water.
    over = (-TOP - sea['water'].astype(np.float32)) / .245
    if face != 5: by_sea = np.minimum(by_sea, on_faces(fringe, face) + .12 * step(over, .6, 1.2) + step(over, 1.7, 2.3))
    w = step(deep, 125, 165) * (1 - lake) * step(wet, .3, .9); needed = np.where(w > 0, np.minimum(needed, by_sea * w + (1 - w) * np.maximum(by_sea, 1.0)), needed)
    np.savez(f'white-{face}.npz', land=np.clip(c_land, -1, 1).astype(np.float16), water=np.clip(c_water, -1, 1).astype(np.float16), needed=np.clip(needed, 0, 1).astype(np.float16)); print(face, 'white all year at the coldest', round(float((needed < .69).mean()), 3), round(time.time() - t, 1), 's', flush=True)
