"""Fetches the Terrain Tiles of level 6: heights of land and sea floor for the whole Earth, 2.4 km a pixel at the equator."""
import os, sys, time, urllib.request, concurrent.futures as cf
out, z = sys.argv[1], 6
def one(xy):
    x, y = xy
    to = f'{out}/{x}-{y}.png'
    if os.path.exists(to) and os.path.getsize(to) > 0: return os.path.getsize(to)
    for wait in (1, 3, 8, 20, 0):
        try:
            data = urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png', timeout=60).read()
            open(to + '.part', 'wb').write(data); os.replace(to + '.part', to)
            return len(data)
        except Exception as e:
            why = e; time.sleep(wait)
    print('failed', x, y, why, flush=True); return 0
n = 2 ** z; total = 0
with cf.ThreadPoolExecutor(12) as pool:
    for i, size in enumerate(pool.map(one, [(x, y) for x in range(n) for y in range(n)])):
        total += size
        if i % 512 == 511: print(i + 1, round(total / 1e6), 'MB', flush=True)
