"""How much of each spot is built on, and how much is wood, out of the small copies in the files of ESA WorldCover (10 m, 2021).

built_fetch.py <folder> <copy: 16, 8, 4, 2 or 1> <so many pixels of it to a side of a spot> [<west> <south> <east> <north>]"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, re, time, numpy as np
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='1', GDAL_CACHEMAX='256', VSI_CACHE='FALSE')
import rasterio
from concurrent.futures import ThreadPoolExecutor
OUT, COPY, SPOT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); BOX = [float(a) for a in sys.argv[4:8]] or [-180, -90, 180, 90]
B = '/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/'; os.makedirs(OUT, exist_ok=True); N = 36000 // COPY
def corner(name): a = re.search(r'_([NS])(\d\d)([EW])(\d\d\d)_', name).groups(); return (int(a[3]) * (1 if a[2] == 'E' else -1), int(a[1]) * (1 if a[0] == 'N' else -1))
names = [n for n in open((WORK + 'times/worldcover.txt')).read().split() if (lambda c: c[0] < BOX[2] and c[0] + 3 > BOX[0] and c[1] < BOX[3] and c[1] + 3 > BOX[1])(corner(n))]
def one(name):
    x, y = corner(name); path = f'{OUT}/{x}_{y}.npz'
    if os.path.exists(path): return 0
    for again in range(4):
        try:
            with rasterio.open(B + name) as s: a = s.read(1, out_shape=(N, N)); break
        except Exception as e:
            if again == 3: print(name, e, flush=True); return 0
            time.sleep(1 + again)
    share = lambda k: ((a == k).reshape(N // SPOT, SPOT, N // SPOT, SPOT).sum((1, 3), dtype=np.int32) * 255 / SPOT ** 2).round().astype(np.uint8)
    np.savez_compressed(path, built=share(50), wood=share(10)); return 1
if __name__ == '__main__':
    t = time.time(); done = 0
    with ThreadPoolExecutor(int(os.environ.get('MANY', 20))) as pool:
        for k in pool.map(one, names):
            done += k
            if done and done % 250 == 0 and k: print(done, 'of', len(names), round(time.time() - t), 's', flush=True)
    print('done', done, 'of', len(names), round(time.time() - t), 's', flush=True)
