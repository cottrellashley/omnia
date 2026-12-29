"""Fetch the heights of crowns over all squares of a gathered city, in blocks of 4 km with a rim, on its own flat plane."""
import glob, math, os, sys, time, numpy as np, rasterio, concurrent.futures as cf
from rasterio.warp import reproject, Resampling, transform_bounds
from rasterio.transform import from_origin
from rasterio.windows import from_bounds, Window
from rasterio.crs import CRS
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='1', GDAL_HTTP_MULTIPLEX='NO', VSI_CACHE='TRUE', GDAL_CACHEMAX='256')
lon, lat, folder, out = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3], sys.argv[4]
SIDE, RIM, COUNT = 4000, 16, 30
ltm = CRS.from_proj4(f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m')
SC = 'https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/tge-labs/meta-chm-v2/chm'
blocks = set()
for f in glob.glob(folder + '/ground/*-*.json'):
    r, c = (int(x) - 1 for x in os.path.basename(f)[:-5].split('-'))
    blocks.add((c // 2, r // 2))
def key(lo, la, z=10):
    X = int((lo + 180) / 360 * 2**z); Y = int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 2**z)
    return ''.join(str(((X >> i) & 1) + 2 * ((Y >> i) & 1)) for i in range(z - 1, -1, -1))
def one(b):
    path = f'{out}/{b[1]:02d}-{b[0]:02d}.npy'
    if os.path.exists(path): return b, None, 0
    t = time.time()
    w, s = -30000 + b[0] * SIDE - RIM, -30000 + b[1] * SIDE - RIM
    size = SIDE + 2 * RIM
    keys = set()
    for x in np.linspace(w, w + size, 5):
        for y in np.linspace(s, s + size, 5):
            keys.add(key(lon + x / (111320 * math.cos(math.radians(lat))), lat + y / 111132))
    T = from_origin(w, s + size, 1, 1)
    total = np.zeros((size, size), np.float32); got = np.zeros((size, size), bool)
    for k in sorted(keys):
        if k == '0320101130': continue  # There is no such sheet: it is open sea.
        with rasterio.open(f'{SC}/{k}.tif') as d:
            bounds = transform_bounds(ltm, d.crs, w - 20, s - 20, w + size + 20, s + size + 20, densify_pts=21)
            try: win = from_bounds(*bounds, d.transform).intersection(Window(0, 0, d.width, d.height))
            except rasterio.errors.WindowError: continue
            c0, r0 = math.floor(win.col_off), math.floor(win.row_off)
            win = Window(c0, r0, min(d.width - c0, math.ceil(win.width) + 2), min(d.height - r0, math.ceil(win.height) + 2))
            a = d.read(1, window=win).astype(np.float32)
            if d.nodata is not None: a[a == d.nodata] = np.nan
            t2 = np.full((size, size), np.nan, np.float32)
            reproject(a, t2, src_transform=d.window_transform(win), src_crs=d.crs, dst_transform=T, dst_crs=ltm, resampling=Resampling.bilinear, src_nodata=np.nan, dst_nodata=np.nan)
            m = ~np.isnan(t2) & ~got; total[m] = t2[m]; got |= m
    np.save(path, total.astype(np.uint8))
    return b, (round(float(got.mean()), 3), int(total.max())), round(time.time() - t, 1)
print(len(blocks), 'blocks', flush=True)
with cf.ThreadPoolExecutor(int(sys.argv[5])) as ex:
    for i, r in enumerate(ex.map(one, sorted(blocks))): print(i, r, flush=True)
