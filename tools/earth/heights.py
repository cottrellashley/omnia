"""Joins the Terrain Tiles of level 6 into one grid of metres (Web Mercator, 16384 x 16384, half floats)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import numpy as np, time, concurrent.futures as cf
from PIL import Image
S = (WORK + 'maps/terrain/'); OUT = (WORK + 'maps/made/')
def column(x):
    out = np.zeros((16384, 256), np.float32)
    for y in range(64):
        a = np.asarray(Image.open(f'{S}{x}-{y}.png').convert('RGB')).astype(np.float32)
        out[y * 256:(y + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return x, out
if __name__ == '__main__':
    t0 = time.time(); all_ = np.zeros((16384, 16384), np.float32)
    with cf.ProcessPoolExecutor(4) as pool:
        for x, c in pool.map(column, range(64)): all_[:, x * 256:(x + 1) * 256] = c
    print(all_.min(), all_.max(), time.time() - t0); np.save(OUT + 'heights.npy', all_)
