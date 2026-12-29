import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, json, numpy as np
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from globe import FACES
SHEETS = [s for s in json.load(open((WORK + 'newyork/recipe/from-above.json')))[0]['picture']['sheets'] if s['level'] >= 5]
def ground(s):
    """Longitude and latitude of the pixels of the ground PNG of a sheet, two of them on each side round it."""
    n = 128 * 2 ** s['level']; c = (np.arange(s['across'] * 128 + 4) - 2 + .5 + s['x'] * 128) / n; r = ((s['y'] + s['up']) * 128 - (np.arange(s['up'] * 128 + 4) - 2 + .5)) / n
    m, right, up = (np.array(a, np.float64) for a in FACES[s['face']]); u, v = np.tan((c - .5) * np.pi / 2), np.tan((r - .5) * np.pi / 2); return m, right, up, u, v
def places(m, right, up, u, v):
    d = m + u[None, :, None] * right + v[:, None, None] * up; q = np.linalg.norm(d, axis=-1); return np.degrees(np.arctan2(d[..., 1], d[..., 0])), np.degrees(np.arcsin(d[..., 2] / q))
if __name__ == '__main__':
    for s in SHEETS:
        m, right, up, u, v = ground(s); lon, lat = places(m, right, up, u[::16], v[::16]); lon = lon % 360 - 360 * (lon % 360 > 180)
        print(s['level'], s['face'], s['across'] * 128 + 4, s['up'] * 128 + 4, 'lon', lon.min().round(2), lon.max().round(2), 'lat', lat.min().round(2), lat.max().round(2), 'metres', round(np.pi / 2 * 6.371e6 / (128 * 2 ** s['level']), 1))
