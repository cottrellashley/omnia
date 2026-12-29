"""Fetches single hours of the open climate record ERA5 from Google's public store, as numbers of half the size.

fetch_climate.py <field> <first year> <last year> <days of the month, by commas> <hours, by commas>"""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import sys, os, datetime, urllib.request, time, json, numpy as np, numcodecs
from concurrent.futures import ThreadPoolExecutor
FIELD, A, B = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); DAYS = [int(d) for d in sys.argv[4].split(',')]; HOURS = [int(h) for h in sys.argv[5].split(',')]
ROOT = 'https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3/'; OUT = (WORK + 'climate/raw/')
unpack = numcodecs.Blosc(); start = datetime.datetime(1900, 1, 1)
def one(when):
    name = f'{OUT}{FIELD}-{when:%Y%m%d%H}.npy'
    if os.path.exists(name): return 0
    n = int((when - start).total_seconds() // 3600)
    for again in range(4):
        try: raw = urllib.request.urlopen(f'{ROOT}{FIELD}/{n}.0.0', timeout=60).read(); break
        except Exception as e:
            if again == 3: print(when, e); return 0
            time.sleep(1 + again)
    np.save(name, np.frombuffer(unpack.decode(raw), '<f4').reshape(721, 1440).astype(np.float16)); return len(raw)
def main():
    t = time.time(); whens = [datetime.datetime(y, m, d, h) for y in range(A, B + 1) for m in range(1, 13) for d in DAYS for h in HOURS]
    with ThreadPoolExecutor(24) as pool: got = sum(pool.map(one, whens))
    print(FIELD, len(whens), 'hours', round(got / 1e6), 'MB', round(time.time() - t, 1), 's')
main()
