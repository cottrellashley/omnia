"""Reads the reduced copies (1.9 km a pixel) of the Sentinel-2 mosaic of 120 m for the dates that are named."""
import os, sys, time, re, urllib.request, urllib.parse, concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIRANGE='YES',
                  GDAL_HTTP_MAX_RETRY='6', GDAL_HTTP_RETRY_DELAY='2', VSI_CACHE='FALSE', GDAL_CACHEMAX='256')
import numpy as np, rasterio
base = 'https://sentinel-s2-l2a-mosaic-120.s3.eu-central-1.amazonaws.com/'
out, letters, dates = sys.argv[1], sys.argv[2], sys.argv[3:]
def zones(date):
    got, token = [], None
    while True:
        u = f'{base}?list-type=2&prefix={date}&delimiter=/' + (f'&continuation-token={urllib.parse.quote(token)}' if token else '')
        t = urllib.request.urlopen(u, timeout=60).read().decode()
        got += re.findall(r'<CommonPrefixes><Prefix>([^<]*)</Prefix>', t)
        m = re.search(r'<NextContinuationToken>([^<]*)<', t)
        if not m: return got
        token = m.group(1)
def least(name):
    with rasterio.open(name) as s: return min(3, len(s.overviews(1)) - 1)
def one(prefix):
    to = f"{out}/{prefix.strip('/').replace('/', '-')}.npz"
    if os.path.exists(to): return os.path.getsize(to)
    for wait in (1, 4, 10, 25, 0):
        try:
            bands = []
            for band in ('B04', 'B03', 'B02'):
                name = f'/vsicurl/{base}{prefix}{band}.tif'
                # A small zone has fewer reduced copies than the others. Then its smallest one is read.
                if not bands: found = least(name)
                with rasterio.open(name, overview_level=found) as s:
                    bands.append(s.read(1)); epsg, t = s.crs.to_epsg(), s.transform
            np.savez(to, seen=np.stack(bands), epsg=epsg, transform=np.array(t)[:6])
            return os.path.getsize(to)
        except Exception as e:
            why = e; time.sleep(wait)
    print('failed', prefix, why, flush=True); return 0
for date in dates:
    began, total = time.time(), 0
    all_zones = [z for z in zones(date) if z.strip('/')[-1] in letters]
    with cf.ThreadPoolExecutor(12) as pool:
        for i, n in enumerate(pool.map(one, all_zones)):
            total += n
            if i % 100 == 99: print(date, i + 1, 'of', len(all_zones), round(total / 1e6), 'MB held', round(time.time() - began), 's', flush=True)
    print(date, 'done', flush=True)
