"""Out of ERA5: for each place of a quarter of a degree, how many days a year snow lies, or ice on the sea, and how warm it is.

Writes climate/year.npz: snow and frozen (days a year, 0 to 365), late (how many days after the solstice their middle lies),
warm (mean of the year in degrees C) and swing (half the way from the coldest to the warmest half month), high (metres)."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import glob, numpy as np
RAW = (WORK + 'climate/raw/')
def dates(field): return sorted(glob.glob(f'{RAW}{field}-*.npy'))
def by_step(field, steps, step_of, how):
    total, count = [None] * steps, [0] * steps
    for name in dates(field):
        stamp = name.rsplit('-', 1)[1][:-4]; k = step_of(stamp); a = how(np.load(name).astype(np.float32))
        total[k] = a if total[k] is None else total[k] + a; count[k] += 1
    return np.stack([t / c for t, c in zip(total, count)])
tenth = lambda s: (int(s[4:6]) - 1) * 3 + {'01': 0, '11': 1, '21': 2}[s[6:8]]
half = lambda s: (int(s[4:6]) - 1) * 2 + (s[6:8] == '16')
# Snow counts as seen from above: a third of the way at 4 mm of water, all of it at 12 mm, which is some 5 cm of fresh snow.
snow = by_step('snow_depth', 36, tenth, lambda a: np.clip(np.nan_to_num(a) / .012, 0, 1))
frozen = by_step('sea_ice_cover', 36, tenth, lambda a: np.clip((np.nan_to_num(a) - .15) / .6, 0, 1))
sea = by_step('sea_ice_cover', 36, tenth, lambda a: np.isfinite(a).astype(np.float32)).mean(0)
warm = by_step('2m_temperature', 24, half, lambda a: a - 273.15)
high = np.load(dates('geopotential_at_surface')[0]).astype(np.float32) / 9.80665
day = (np.arange(36) + .5) / 36 * 2 * np.pi - 2 * np.pi * 5 / 365
def middle(series):
    c, s = (np.tensordot(f(day), series, 1) for f in (np.cos, np.sin)); return np.arctan2(s, c) / (2 * np.pi) * 365
first = np.stack([np.tensordot(f((np.arange(24) + .25) / 24 * 2 * np.pi), warm, 1) / 12 for f in (np.cos, np.sin)])
np.savez((WORK + 'climate/year.npz'), snow=snow.mean(0) * 365, frozen=frozen.mean(0) * 365, snow_mid=middle(snow), ice_mid=middle(frozen), sea=sea, warm=warm.mean(0), swing=np.hypot(*first), high=high, snow_year=snow.astype(np.float16), ice_year=frozen.astype(np.float16), warm_year=warm.astype(np.float16))
lat = 90 - np.arange(721) * .25
def at(name, la, lo): 
    r, c = int(round((90 - la) * 4)), int(round((lo % 360) * 4)) % 1440
    return name, la, lo, 'snow', round(float(snow.mean(0)[r, c]) * 365), 'middle', round(float(middle(snow)[r, c])), 'ice', round(float(frozen.mean(0)[r, c]) * 365), round(float(middle(frozen)[r, c])), 'warm', round(float(warm.mean(0)[r, c]), 1), 'swing', round(float(np.hypot(*first)[r, c]), 1), 'high', round(float(high[r, c]))
for p in (('New York', 40.8, -73.9), ('Albany', 42.7, -73.8), ('Montreal', 45.5, -73.6), ('Moscow', 55.75, 37.6), ('Yakutsk', 62, 129.7), ('Berlin', 52.5, 13.4), ('Tibet', 33, 88), ('Lhasa', 29.7, 91.1), ('Tokyo', 35.7, 139.7), ('Sapporo', 43, 141.3), ('Denver', 39.7, -105), ('Hudson Bay', 60, -86), ('Pole', 89, 0), ('Baffin Bay', 72, -66), ('Okhotsk', 57, 148), ('Baltic', 65, 23), ('Weddell', -68, -30), ('Ross', -70, 180), ('Patagonia', -50, -73), ('Greenland', 72, -40), ('Kilimanjaro', -3, 37.3), ('Altiplano', -16, -69)): print(*at(*p))
