"""Puts what of the Earth's ground changes with the date into its recipe: snow, straw, ice on water, depths, lamps and old ice.

add_times.py <repo or folder that holds content/cosmos> <folder with pictures/> <ice-by-date.json> [first year of the map]

The sheets of the whole globe (levels 0 to 4) are put in new, with their three pictures. The sheets round New York keep the
colours and the ground that lie there folded, and are given their `times`. After it: npm run fold -- content/cosmos"""
import glob, hashlib, json, os, re, shutil, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

root, sheets, curves = sys.argv[1:4]
first = int(sys.argv[4]) if len(sys.argv) > 4 else -10000
cosmos = root + '/content/cosmos'; path = cosmos + '/earth.yaml'
text = open(path).read()
new = {}
for p in glob.glob(sheets + '/pictures/*.json'):
    s = json.load(open(p)); new[(s['level'], s['face'])] = s
start = text.index('\npart: map on a globe\nname: today'); end = text.index('\nrests on', start) if '\nrests on' in text[start:] else len(text)
part = text[start:end]

def named(s, key):
    return s[key].replace('pictures/', 'earth/')

def copied(s, key):
    to = named(s, key); shutil.copy(f'{sheets}/{s[key]}', f'{cosmos}/{to}'); return to

def lit_anew(path):
    """The sheets tell the root of the light of lamps, and the engine wants the fourth root."""
    with Image.open(path) as drawn: told = np.array(drawn)
    deep = told[..., 2].astype(float)
    told[..., 2] = np.where(deep > 128, np.round(128 + 127 * np.sqrt(np.clip(deep - 128, 0, 127) / 127)), deep).astype(np.uint8)
    return told

def written(pixels, to):
    """Writes a picture where the recipe reads it, and gives the name that the recipe calls its bytes by."""
    Image.fromarray(pixels).save(f'{cosmos}/{to}')
    return hashlib.sha256(open(f'{cosmos}/{to}', 'rb').read()).hexdigest()[:32]

def told_lightly(piece):
    """The same with no sharp edge in it. While one old look goes over into the next both share the line, and little room is
    left. Its water has the numbers of the land beside it. The engine takes water with such numbers for deep, and lights no
    lamp on it."""
    land = (piece[..., 2] >= 128).astype(float)
    def spread(plane, wide):
        few = 1e-3 * (land.mean() + 1e-9)
        whole = (plane * land).sum() / max(1, land.sum())
        return (gaussian_filter(plane * land, wide) + few * whole) / (gaussian_filter(land, wide) + few)
    light = np.zeros_like(piece)
    light[..., 0] = np.round(spread(piece[..., 0].astype(float), 32))
    light[..., 1] = np.round(piece[..., 1][land > 0].mean()) if land.any() else 128
    light[..., 2] = np.round(128 + spread(np.maximum(piece[..., 2].astype(float) - 128, 0), 16))
    return light

cut = {}
def as_it_was(body, s):
    """How the ground looked before keeps its own colours. Snow lay there as today, so it is given a piece of what today's
    sheet of that level says. Which lamps were lit follows from the date."""
    own = {k: int(re.search(rf'\b{k}: (\d+)', body).group(1)) for k in ('x', 'y', 'across', 'up')}
    where = (s['level'], s['face'], *own.values())
    if 'times' not in s or not (s['x'] <= own['x'] and s['y'] <= own['y'] and own['x'] + own['across'] <= s['x'] + s['across']
                                and own['y'] + own['up'] <= s['y'] + s['up']): return body
    if where not in cut:
        folder = os.path.dirname(re.search(r'folded: (\S+?),', body).group(1))
        to = f"{folder}/{s['level']}-times.png"
        if to in [one[0] for one in cut.values()]: sys.exit(f'{to} would be written twice')
        from_top, from_left = (s['y'] + s['up'] - own['y'] - own['up']) * 128, (own['x'] - s['x']) * 128
        whole = lit_anew(f"{sheets}/{s['times']}")
        piece = whole[from_top:from_top + own['up'] * 128 + 4, from_left:from_left + own['across'] * 128 + 4]
        cut[where] = (to, written(told_lightly(piece), to))
    body = re.sub(r',\s*times: \S+,\s*times hash: \w+', '', body)
    last = re.search(r'folded hash: \w+', body)
    gap = '\n        ' if '\n' in body.strip() else ' '
    return body[:last.end()] + f',{gap}times: {cut[where][0]},{gap}times hash: {cut[where][1]}' + body[last.end():]

done = []
def sheet(found):
    body = found.group(0)
    face, level = (int(re.search(rf'\b{k}: (\d+)', body).group(1)) for k in ('face', 'level'))
    s = new.get((level, face))
    if not s: return body
    if re.search(r'\blife:', body): return as_it_was(body, s)
    where = ', '.join(f"{k}: {s[k]}" for k in ('face', 'level', 'x', 'y', 'across', 'up'))
    out = []
    if 'colour' in s:
        for k in ('colour', 'ground'): out += [f'{k}: {copied(s, k)}', f"{k} hash: {s[k + ' hash']}"]
    else:
        folded = re.search(r'folded: (\S+?),\s*folded hash: (\w+)', body)
        out += [f'folded: {folded.group(1)}', f'folded hash: {folded.group(2)}']
    if 'times' in s:
        name = named(s, 'times'); out += [f'times: {name}', f"times hash: {written(lit_anew(sheets + '/' + s['times']), name)}"]
    done.append((level, face))
    return f"    - {{ {where}, {', '.join(out)} }}\n"

part = re.sub(r'    - \{\s*face: \d+,.*?\}\n', sheet, part, flags=re.S)
# What an earlier run has put in goes, and the lists are put in new.
part = re.sub(r'(?m)(?:^  # [^\n]*\n)*^  (?:lamps|ice|sea):\n(?:    - [^\n]*\n)+', '', part)
told = json.load(open(curves))
def by_date(pairs, key):
    return ''.join(f"    - {{ date: {int(y)}, {key}: {v} }}\n" for y, v in pairs)
def thinned(pairs):
    """A list without what says nothing new, from the first year on."""
    q = [p for p in pairs if p[0] >= first]
    before = [p for p in pairs if p[0] < first]
    if before and q[0][0] > first:
        (y, v), (z, w) = before[-1], q[0]
        q = [[first, round(v + (w - v) * (first - y) / (z - y), 3)]] + q
    return [p for k, p in enumerate(q) if not (0 < k and q[k - 1][1] == p[1] and (k + 1 == len(q) or q[k + 1][1] == p[1]))]
ice = thinned(told['share of the ice']['last 800000 years' if first >= -800000 else 'last 3600000 years'])
sea = thinned(told['level of the sea in metres, as old shores have it']['last 800000 years' if first >= -800000 else 'last 3600000 years'])
lamps = [(1750, 0), (1850, 0.03), (1880, 0.06), (1900, 0.14), (1925, 0.32), (1950, 0.5), (1975, 0.74), (2000, 0.9), (2015, 1)]
at = max(m.end() for m in re.finditer(r'    - \{\s*face:.*?\}\n', part, flags=re.S))
lists = ('  # Gas light came to the largest cities first, and electric light went out from them to every village.\n'
         '  lamps:\n' + by_date(lamps, 'share') +
         '  # How much of the northern ice of its furthest reach was there, over what lies there today.\n'
         '  ice:\n' + by_date(ice, 'share') + '  sea:\n' + by_date(sea, 'metres'))
part = part[:at] + lists + part[at:]
was_first = int(re.search(r'\nlife: \{ start: (-?\d+) \}', part).group(1))
takes = int((re.search(r'\n  takes: (\d+) years', part) or [0, 0])[1])
was_there = was_first + takes
part = re.sub(r'\nlife: \{ start: -?\d+ \}', f'\nlife: {{ start: {first} }}', part)
# Who the numbers come from, and how sure they are. Each of these asks to be named wherever its numbers are shown.
CC_BY = 'Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)'
SOURCES = [
    ('era5', 'worked out', 'ERA5, hourly records of the weather, 2011 to 2024', 'The European Centre for Medium-Range Weather Forecasts, for the Copernicus Climate Change Service',
     'https://doi.org/10.24381/cds.adbb2d47', CC_BY,
     'Snow and sea ice by season contain modified Copernicus Climate Change Service information 2026. Neither the European Commission nor ECMWF is responsible for any use of it'),
    ('black-marble', 'worked out', 'Black Marble, the Earth at night', 'NASA', 'https://svs.gsfc.nasa.gov/30876', 'Free to use. NASA likes to be named',
     'Lights at night after the Black Marble of NASA'),
    ('northern-ice', 'worked out', 'The configuration of Northern Hemisphere ice sheets through the Quaternary', 'C. L. Batchelor and others (2019), made ready by T. Hotham (2026)',
     'https://doi.org/10.1038/s41467-019-11601-2', CC_BY, 'Ice sheets of the north after C. L. Batchelor and others (2019), made ready by T. Hotham (2026, https://zenodo.org/records/24136563), and changed'),
    ('melting-ice', 'worked out', 'ICE-NADI-1, how the last ice age melted away', 'E. Lucas and others (2026), joined with ICE-7G by K. Roy and W. R. Peltier',
     'https://zenodo.org/records/24204118', CC_BY, 'The last ice age after ICE-NADI-1 by E. Lucas and others (2026) and ICE-7G by K. Roy and W. R. Peltier, changed'),
    ('sea-level', 'worked out', 'The level of the sea over 3.6 million years', 'C. J. Berends, B. de Boer and R. S. W. van de Wal (2020)',
     'https://zenodo.org/records/3793592', CC_BY, 'The level of the sea after C. J. Berends, B. de Boer and R. S. W. van de Wal (2020), changed'),
    ('patagonian-ice', 'worked out', 'Climate and ice sheet dynamics in Patagonia throughout Marine Isotope Stages 3 and 2', 'A. Castillo-Llarena and others (2024)',
     'https://doi.org/10.5281/zenodo.11358727', CC_BY, 'The ice of Patagonia after A. Castillo-Llarena and others (2024), changed'),
]
said = json.dumps  # a string of JSON is one of YAML too
# The maps of the ages before rest on some of the same works, which are named there already.
NAMED = {'northern-ice': 'batchelor-2019', 'melting-ice': 'ice-nadi-1', 'sea-level': 'berends-2020'}
others = ''.join(open(f).read() for f in glob.glob(cosmos + '/*.json'))
for name, sure, title, by, link, licence, credit in SOURCES:
    known = f'"source":"block:cosmos/{NAMED.get(name)}"' in others.replace('": ', '":')
    if known: name = NAMED[name]
    one = f"source: block:cosmos/{name}\n"
    if one not in text and not known:
        at = text.index('---\npart: map on a globe\nname: today')
        text = text[:at] + '---\n' + one + ''.join(f"{k}: {said(v, ensure_ascii=False)}\n" for k, v in (('title', title), ('by', by), ('link', link), ('licence', licence), ('credit', credit))) + '\n' + text[at:]
    line = f"  - {{ source: block:cosmos/{name}, sure: {sure} }}\n"
    if line not in part:
        last = [m.end() for m in re.finditer(r'(?m)^  - \{ source: .*\}\n', part)][-1]
        part = part[:last] + line + part[last:]
start = text.index('\npart: map on a globe\nname: today'); end = text.index('\nrests on', start) if '\nrests on' in text[start:] else len(text)
text = text[:start] + part + text[end:]
open(path, 'w').write(text)
# The maps of the ages before are drawn until the picture is all there, and would lie under it unseen after that. What they
# tell of later dates goes, and the first of it is where they end.
there = first + takes
for older in sorted(glob.glob(cosmos + '/*.json')):
    lines = open(older).read().split('\n'); ended = 0
    for at, line in enumerate(lines):
        if '"map on a globe"' not in line: continue
        after = ',' if line.rstrip().endswith(',') else ''
        one = json.loads(line.rstrip().rstrip(','))
        plain = dict(separators=(',', ':')) if '": ' not in line else {}
        life = one.get('life') or {}
        if one.get('of') != 'block:cosmos/earth' or not (life.get('end') == was_there or life.get('end') == there): continue
        ended += 1
        if life['end'] == there: continue
        if json.dumps(one, ensure_ascii=False, **plain) != line.rstrip().rstrip(','): sys.exit(f'{older}, line {at + 1}: it cannot be written back as it was')
        life['end'] = there
        for layer in one['layers']:
            keys = layer['keys']; late = [k for k in keys if k.get('date', there) > there]
            if late and not any(k.get('date') == there for k in keys): late[0]['date'] = there; late = late[1:]
            layer['keys'] = [k for k in keys if not any(k is l for l in late)]
        lines[at] = json.dumps(one, ensure_ascii=False, **plain) + after
    if ended:
        open(older, 'w').write('\n'.join(lines)); print(os.path.basename(older), ended, 'maps end in', there)
print(len(done), 'sheets of today, of', len(new), 'at hand;', len(cut), 'pieces for how it looked before;', len(ice), 'dates of ice,', len(sea), 'of the sea')
