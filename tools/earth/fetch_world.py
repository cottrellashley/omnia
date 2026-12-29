"""Reads the smallest copy of every tile of a quarterly cloudless mosaic of Sentinel-2, and keeps it at 953 m a pixel.

fetch_world.py <quarter> <from latitude> <to latitude> <threads>"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import os, sys, time, concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES',
                  GDAL_HTTP_MAX_RETRY='6', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='FALSE', GDAL_CACHEMAX='128', GDAL_HTTP_TIMEOUT='90')
import numpy as np, cv2, rasterio, pyarrow.parquet as pq
cv2.setNumThreads(1)
QUARTER, south, north, many = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); YEAR, Q = QUARTER.split('.')
BASE = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/tge-labs/sentinel-2-quarterly-cloudless-mosaics/'
OUT = f'{WORK}maps/world/{QUARTER}/'; os.makedirs(OUT, exist_ok=True); SIDE = 105
T = pq.read_table(f'{WORK}maps/quarterly-readme/items-{QUARTER}.parquet', columns=['id', 'proj:code', 'proj:bbox', 'bbox']).to_pydict()
jobs = [(n.split('_Q')[1][2:], c, b) for n, c, b, g in zip(T['id'], T['proj:code'], T['proj:bbox'], T['bbox']) if g[3] > south and g[1] < north]
def one(job):
    tile, code, box = job; to = f'{OUT}{tile}.npy'
    if os.path.exists(to): return 0
    for wait in (1, 3, 8, 20, 0):
        try:
            bands = []
            for band in ('B04', 'B03', 'B02'):
                with rasterio.open(f'/vsicurl/{BASE}{YEAR}/{Q}/{tile}/{band}.tif', overview_level=4) as d: bands.append(d.read(1))
            a = np.stack(bands, -1); k = (a.min(-1) > -3000).astype(np.float32)
            s = cv2.resize(np.maximum(a, 0).astype(np.float32) * k[..., None], (SIDE, SIDE), interpolation=cv2.INTER_AREA); w = cv2.resize(k, (SIDE, SIDE), interpolation=cv2.INTER_AREA)
            rgb = np.where(w[..., None] > .3, s / np.maximum(w, 1e-3)[..., None], 0)
            np.save(to, np.dstack([np.clip(rgb, 0, 20000), w * 10000]).astype(np.uint16)); return a.nbytes
        except Exception as e:
            why = e; time.sleep(wait)
    print('failed', tile, str(why)[:120], flush=True); return 0
t = time.time(); total = 0; print(len(jobs), 'tiles', flush=True)
with cf.ThreadPoolExecutor(many) as pool:
    for i, n in enumerate(pool.map(one, jobs)):
        total += n
        if i % 1000 == 999: print(i + 1, round(total / 1e6), 'MB', round(time.time() - t), 's', flush=True)
print('done', round(total / 1e6), 'MB', round(time.time() - t), 's', flush=True)
