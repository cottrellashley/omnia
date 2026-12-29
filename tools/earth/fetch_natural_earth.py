"""Fetches the files of Natural Earth that the real Earth is made of. Public domain."""
import os, sys, urllib.request, concurrent.futures as cf
out = sys.argv[1]
base = 'https://naturalearth.s3.amazonaws.com/'
files = ['10m_physical/ne_10m_bathymetry_all.zip', '10m_physical/ne_10m_land.zip', '10m_physical/ne_10m_lakes.zip',
         '10m_physical/ne_10m_minor_islands.zip', '10m_physical/ne_10m_glaciated_areas.zip',
         '10m_physical/ne_10m_antarctic_ice_shelves_polys.zip', '10m_physical/ne_10m_rivers_lake_centerlines.zip',
         '10m_cultural/ne_10m_urban_areas.zip', '10m_cultural/ne_10m_populated_places.zip', '10m_cultural/ne_10m_roads.zip']
def one(f):
    to = os.path.join(out, os.path.basename(f))
    if os.path.exists(to): return f, os.path.getsize(to)
    data = urllib.request.urlopen(base + f, timeout=120).read()
    open(to, 'wb').write(data)
    return f, len(data)
with cf.ThreadPoolExecutor(4) as pool:
    for f, n in pool.map(one, files): print(f, round(n / 1e6, 2), 'MB', flush=True)
