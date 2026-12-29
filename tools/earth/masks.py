"""Draws the outlines of Natural Earth on a grid of degrees, 120 pixels to a degree: 43200 x 21600, one byte each.
Bit 1 land, 2 lake, 4 ice (glaciers and ice shelves), 8 town."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, time, os, numpy as np, shapefile, shapely
from shapely.geometry import shape
from rasterio.features import rasterize
from rasterio.transform import from_bounds
import concurrent.futures as cf
X = (WORK + 'maps/natural-earth/x/'); OUT = (WORK + 'maps/made/')
W, H = 43200, 21600
def geometries(name, keep=lambda r: True):
    r = shapefile.Reader(f'{X}{name}/{name}.shp', encoding='utf-8', encodingErrors='replace')
    fields = [f[0].lower() for f in r.fields[1:]]
    out = []
    for s in r.iterShapeRecords():
        if s.shape.shapeType == 0 or not keep(dict(zip(fields, s.record))): continue
        g = shape(s.shape.__geo_interface__)
        out.append(g if g.is_valid else shapely.make_valid(g))
    return out
def draw(job):
    name, out = job; t0 = time.time()
    a = rasterize(geometries(name), out_shape=(H, W), transform=from_bounds(-180, -90, 180, 90, W, H), fill=0, default_value=1, dtype='uint8')
    np.save(OUT + out + '.npy', a); return f'{name} {a.mean():.4f} {time.time() - t0:.0f} s'
jobs = [('ne_10m_land', 'land'), ('ne_10m_minor_islands', 'islands'), ('ne_10m_lakes', 'lakes'), ('ne_10m_glaciated_areas', 'glaciers'),
        ('ne_10m_antarctic_ice_shelves_polys', 'shelves'), ('ne_10m_urban_areas', 'towns')]
if __name__ == '__main__':
    with cf.ProcessPoolExecutor(4) as pool:
        for line in pool.map(draw, jobs): print(line, flush=True)
    bits = np.zeros((H, W), np.uint8)
    for name, bit in [('land', 1), ('islands', 1), ('lakes', 2), ('glaciers', 4), ('shelves', 5), ('towns', 8)]:
        a = np.load(OUT + name + '.npy'); bits |= a * np.uint8(bit); os.remove(OUT + name + '.npy')
    np.save(OUT + 'bits.npy', bits); print('land', (bits & 1).mean(), 'lakes', ((bits & 2) > 0).mean(), 'ice', ((bits & 4) > 0).mean(), 'towns', ((bits & 8) > 0).mean())
