import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import netCDF4, numpy as np, json, cv2
R = 6.371e6
d = netCDF4.Dataset((WORK + 'oldice/nadi/ICE-NADI-1.nc')); h = np.nan_to_num(np.ma.filled(d['ice_thickness'][:], 0)).astype(np.float32); t = np.ma.filled(d['time'][:], np.nan); lat = np.ma.filled(d['lat'][:], np.nan); lon = np.ma.filled(d['lon'][:], np.nan)
print('lat', lat[0, 0], lat[1, 0], lat[-1, 0], 'lon', lon[0, :4], lon[0, -1])
la = lat[:, 0]; edge = np.concatenate([[90 if la[0] > 0 else -90], (la[1:] + la[:-1]) / 2, [-90 if la[0] > 0 else 90]]); band = np.abs(np.diff(np.sin(np.radians(edge)))) * 2 * np.pi / 1024 * R * R / 1e6
area = band[:, None] * np.ones(1024); L = (lon + 180) % 360 - 180
reg = {'north america': (lat > 36) & (L < -52) & ~((lat > 59) & (L > -73)) & ~((lat > 74) & (L > -80)), 'greenland': (lat > 58) & (L > -73) & (L < -10) & ~((lat < 74) & (L < -56)), 'eurasia': (lat > 45) & (L > -12) & (L < 180) , 'iceland': (lat > 62) & (lat < 68) & (L > -28) & (L < -12), 'antarctica': lat < -60, 'south': (lat < -35) & (lat > -60), 'low': np.abs(lat) < 35}
sea = {r[0]: r[1] for r in json.load(open((WORK + 'given/sea-level-3600000-years.json')))['rows']}
print('ka   all area Mkm2, volume Mkm3 | ' + ' | '.join(reg) + ' | sea level')
for i in range(0, 51):
    if i % 2 and t[i] > 0: continue
    a = h[i] > 10; print(f'{t[i]:5.1f} {area[a].sum()/1e6:6.2f} {(area*h[i]).sum()/1e9:6.2f} | ' + ' | '.join(f'{area[a & m].sum()/1e6:5.2f} {(area*h[i]*m).sum()/1e9:5.2f}' for m in reg.values()), '|', sea.get(-int(t[i] * 1000), ''))
np.savez((WORK + 'oldice/nadi.npz'), h=h.astype(np.float16), t=t, lat=lat.astype(np.float32), lon=L.astype(np.float32), area=area.astype(np.float32))
def polar(a, n=520, lat0=35):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); u, v = (x - n / 2 + .5) / (n / 2), (y - n / 2 + .5) / (n / 2); r = np.hypot(u, v); la_ = 90 - 2 * np.degrees(np.arctan(r * np.tan(np.radians((90 - lat0) / 2)))); lo_ = np.degrees(np.arctan2(u, v)) - 45 + 0
    row = np.interp(-la_, -la, np.arange(512)) if la[0] > 0 else np.interp(la_, la, np.arange(512)); col = (lo_ % 360) / 360 * 1024
    b = np.concatenate([a, a[:, :1]], 1); return cv2.remap(b.astype(np.float32), col.astype(np.float32), row.astype(np.float32), cv2.INTER_NEAREST)
if lon[0, 0] < 0: raise SystemExit('lon starts at ' + str(lon[0, 0]))
rows = []
for k in (25, 21, 18, 16, 14, 13, 12, 11, 10, 9, 8, 7):
    i = int(np.argmin(np.abs(t - k))); rows.append(cv2.putText((np.clip(polar(h[i]) / 3500, 0, 1) ** .5 * 255).astype(np.uint8), f'{k} ka', (10, 30), 0, 1, 255, 2))
cv2.imwrite((WORK + 'maps/look/oldice-nadi.jpg'), np.vstack([np.hstack(rows[:4]), np.hstack(rows[4:8]), np.hstack(rows[8:])]), [cv2.IMWRITE_JPEG_QUALITY, 85])
