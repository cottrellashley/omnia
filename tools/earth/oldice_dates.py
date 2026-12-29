"""The share of the most ice, and the level of the sea, by date, as the fewest points that stay close to the sources."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import json, numpy as np
OUT = (WORK + 'times/ice-by-date.json'); j = json.load(open((WORK + 'oldice/north.json'))); rows = json.load(open((WORK + 'given/sea-level-3600000-years.json')))['rows']
ago = np.array([-r[0] for r in rows], float)[::-1]; level = np.array([r[1] for r in rows], float)[::-1]            # from now back
# The source counts from the mean of the last thousands of years. Today is 0 here.
level = level - level[0] * np.clip(1 - ago / 12000, 0, 1)
P = 1.1; x = lambda s: (np.maximum(-s - 4, 0) / 100) ** P; at = lambda t: np.interp(t, ago, level)
low = lambda a, b: float(ago[(ago >= a * 1000) & (ago <= b * 1000)][np.argmin(level[(ago >= a * 1000) & (ago <= b * 1000)])]); o = j['outlines']
# At which date each outline holds: that of the lowest sea of its stage, and for the two warm ones the middle of them.
dates = [('ka30', 30e3), ('ka35', 35e3), ('ka40', 40e3), ('ka45', 45e3), ('mis4', low(58, 66)), ('mis5a', 80e3), ('mis5b', 89e3), ('mis5c', 97e3), ('mis5d', 106e3), ('mis6', low(132, 160)), ('mis8', low(243, 279)), ('mis10', low(337, 365)), ('mis12', low(429, 477)), ('mis16', low(622, 677)), ('mis20', low(790, 928)), ('emat', low(1780, 2550)), ('lgauss', low(2650, 3590))]
T = np.array([26.5e3] + [d for _, d in dates]); q = np.array([o['lgm'] / x(at(26.5e3))] + [o[k] / x(at(d)) for k, d in dates])
print('dated', [(k, int(d), round(o[k], 3), round(float(at(d)), 1), round(float(a), 2)) for (k, d), a in zip(dates, q[1:])])
# Where the sea fell to its lowest between two outlines, no share may go past the largest that is known.
share = np.minimum(np.interp(ago, T, q) * x(level), .93)
# The last 26,500 years: how the ice melted, as ICE-NADI-1 with ICE-7G has it. What little it has today is no old ice.
m = np.array(sorted(j['melting'])); t, v = m[:, 0] * 1000, m[:, 1]; v = np.maximum(0, v - .0145 * np.clip(1 - v / .12, 0, 1)); v[t < 5000] = 0; keep = t <= 22000; t, v = t[keep], np.maximum.accumulate(v[keep])
fine = np.concatenate([t, [26500.], ago[ago > 26500]]); shares = np.concatenate([v, [o['lgm']], share[ago > 26500]])
def fewest(t, y, tol, far=260):
    n = len(t); best = np.full(n, 10 ** 9); best[0] = 0; back = np.zeros(n, int)
    for i in range(n - 1):
        lo, hi = -np.inf, np.inf
        for k in range(i + 1, min(n, i + far)):
            s = (y[k] - y[i]) / (t[k] - t[i])
            if lo - 1e-15 <= s <= hi + 1e-15 and best[i] + 1 < best[k]: best[k] = best[i] + 1; back[k] = i
            lo, hi = max(lo, (y[k] - tol - y[i]) / (t[k] - t[i])), min(hi, (y[k] + tol - y[i]) / (t[k] - t[i]))
            if lo > hi: break
    i, way = n - 1, [n - 1]
    while i: i = back[i]; way.append(i)
    return np.array(way[::-1])
def listed(t, y, tol, digits, until):
    k = t <= until; w = fewest(t[k], y[k], tol); a, b = t[k][w], np.round(y[k][w], digits); print('points', len(w), 'of', int(k.sum()), 'furthest off', round(float(np.abs(np.interp(t[k], a, b) - y[k]).max()), 4)); return [[int(round(1950 - p)), float(r)] for p, r in zip(a, b)][::-1]
# As old shores have it. Up to 22,000 years ago the mean of the oceans between 40 degrees south and north in ICE-NADI-1, before 26,500 years ago the long list, both times 1.3.
FACTOR, DEEP = 1.3, 98.
import netCDF4
f = netCDF4.Dataset((WORK + 'oldice/nadi/ICE-NADI-1_paleotopography.nc')); ka = np.array(f['time'][:]) * 1000; high = np.array(f['paleotopography'][:], np.float32); la = np.array(f['lat'][:]); sea = ((high[-1] < -200) & (np.abs(la) < 40)) * np.cos(np.radians(la)); own = -((high - high[-1]) * sea).sum((1, 2)) / sea.sum(); ka, own = ka[::-1], np.minimum(own[::-1], 0); del high
# Where the long list falls below the last ice age, each metre more counts for 0.67, so that 430,000 years ago stands at 139 m.
lower = lambda s: np.where(s < -DEEP, -DEEP * FACTOR + (s + DEEP) * .67, s * FACTOR); when = np.concatenate([ka[ka <= 22000], ago[ago > 22000]]); w = np.clip((when - 22000) / 4500, 0, 1); shores = (1 - w) * np.interp(when, ka, own) * FACTOR + w * lower(at(when))
# Lambeck and others (2014) tell of a fast fall about 30,000 years ago, and of a sea that then sank slowly until 21,000 years ago. Neither source has that.
shores = np.where((when > 22000) & (when < 30500), np.minimum(shores, np.interp(when, [22000, 29000, 30500], [-126, -118, -100])), shores)
print('as old shores have it', [(k, round(float(np.interp(k * 1000, when, shores)), 0)) for k in (430, 140, 60, 40, 30, 26, 24, 22, 21, 20, 19, 18, 17, 16.5, 16, 15, 14.5, 14, 13, 12.5, 12, 11, 10, 9, 8, 7, 6, 4, 0)])
near, far_ = 800e3, 3.6e6
out = {'about': 'Straight from one point to the next. Years are counted as recipes count them: with a year 0, before it less than 0. They are 1950 less the years before the present of the sources.',
       'share of the ice': {'about': 'How much of the northern ice at its furthest is there, by its area, over what lies there today. 0.69 is the last ice age at its greatest.', 'last 800000 years': listed(fine, shares, .0145, 3, near), 'last 3600000 years': listed(fine, shares, .0145, 3, far_)},
       'level of the sea in metres': {'about': 'As the source has it, set so that today is 0.', 'last 800000 years': listed(ago, level, 1.5, 0, near), 'last 3600000 years': listed(ago, level, 1.5, 0, far_)},
       'level of the sea in metres, as old shores have it': {'about': 'The one to draw with. The list above reaches only -98 m in the last ice age and rises about 2,000 years late after it, while old shores and corals say 120 to 134 m. So up to 22,000 years ago this is the mean of the oceans between 40 degrees south and north in ICE-NADI-1 times 1.3, and before 26,500 years ago the list above times 1.3 (below -98 m each further metre counts 0.67). From 30,000 to 22,000 years ago it stands at 118 to 126 m, as Lambeck and others (2014) tell from old shores. The factors are ours.', 'last 800000 years': listed(when, shores, 1.5, 0, near), 'last 3600000 years': listed(when, shores, 1.5, 0, far_)},
       'how the share follows from the sea level': f'share = q * ((-level - 4) / 100) ** {P}, q goes straight from one dated outline to the next: ' + ', '.join(f'{int(a)}: {b:.2f}' for a, b in zip(T, q)) + '. In the last 22,000 years the share is that of ICE-NADI-1 itself.'}
test = [(int(a), round(float(o['lgm'] / x(level[ago < 30000].min()) * x(at(a))), 3), round(float(b), 3)) for a, b in zip(t, v) if a % 2000 == 0 and a >= 6000]; print('by the sea level against ICE-NADI-1', test, 'furthest off', max(abs(b - c) for _, b, c in test))
out['the same formula against ICE-NADI-1'] = [{'years ago': a, 'by the sea level': b, 'ICE-NADI-1': c} for a, b, c in test]; json.dump(out, open(OUT, 'w'), indent=1)
for k in (126, 120, 109, 100, 89, 80, 72, 65, 60, 50, 45, 40, 35, 30, 26.5, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 0): print(k, round(float(np.interp(k * 1000, fine, shares)), 3), round(float(at(k * 1000)), 1), end=' | ')
