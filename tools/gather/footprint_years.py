"""Attach city construction evidence to a survey. Preparation only, no network during a build.

Run from the repository root with Python 3, numpy, scipy and shapely 2.
python tools/gather/footprint_years.py film/input path/to/new-york.json
The raw input cache is optional. See the survey's README for the source and limits.
"""
import base64
import hashlib
import json
import math
from pathlib import Path
import sys
from urllib.parse import urlencode
from urllib.request import urlopen
import zlib

import numpy as np
import shapely as geo
from plane import Plane
from earlier_shore import earliest, shoreline

SOURCE = "https://data.cityofnewyork.us/resource/5zhs-2jue.json"
FOLDER = Path("content/new-york")
LIMIT = 9000


def download(cache):
    cache.mkdir(exist_ok=True, parents=True)
    for offset in range(0, 300000, LIMIT):
        file = cache / f"structures-{offset}.json"
        if not file.exists():
            query = urlencode({
                "$select": "the_geom,bin,construction_year,height_roof,doitt_id",
                "$where": "within_box(the_geom,40.781,-74.09,40.658,-73.926) AND construction_year > 0",
                "$order": "doitt_id", "$limit": LIMIT, "$offset": offset
            })
            with urlopen(SOURCE + "?" + query, timeout=120) as response:
                file.write_bytes(response.read())
        batch = json.loads(file.read_bytes())
        yield from batch
        if len(batch) < LIMIT:
            return
    raise ValueError("Input exceeds the query bounds")


def match(buildings, cache):
    city = {}
    for b in download(cache):
        identifier = b['doitt_id']
        year = int(b['construction_year'])
        if 1625 <= year <= 2025:
            city[identifier] = b
    print(len(city), "city records in the envelope", flush=True)
    source = np.array([geo.from_geojson(json.dumps(b['the_geom'])) for b in city.values()])
    source = geo.transform(source, Plane(-74.008, 40.7192564).of)
    years = np.array([int(b['construction_year']) for b in city.values()])
    heights = np.array([float(b.get('height_roof') or 0) * .3048 for b in city.values()])
    # Use the largest overlap, never the closest postal address. Heights help reject a shed under a tower.
    feet = np.array([geo.Polygon(b['outline'], b.get('yards')) for b in buildings])
    for polys in (feet, source):
        bad = ~geo.is_valid(polys)
        polys[bad] = geo.buffer(polys[bad], 0)
    left, right = geo.STRtree(source).query(feet)
    overlap = geo.area(geo.intersection(feet[left], source[right]))
    portion = overlap / np.maximum(.01, geo.area(feet[left]))
    other = overlap / np.maximum(.01, geo.area(source[right]))
    height = np.array([b['height'] for b in buildings])
    plausible = (heights[right] < 1) | (height[left] < 2 * heights[right] + 12)
    eligible = (portion >= .60) & ((other >= .20) | (portion >= .90)) & plausible
    ix = np.where(eligible)[0]
    order = ix[np.lexsort((right[ix], -portion[ix], left[ix]))]
    indices, first = np.unique(left[order], return_index=True)
    out = np.zeros(len(feet), dtype=int)
    out[indices] = years[right[order[first]]]
    print(len(indices), "geometric matches", flush=True)
    return out, feet


def chance(x, y):
    return ((round(x * 10) * 10973 + round(y * 10) * 22993) % 65521) / 65521


def reached(x, y):
    # Illustrative fronts, expressed as distance from each early centre in the survey's local metres.
    # The shoreline and all streets before reliable dated data remain reconstructions.
    origins = [(-220, -1550, 1625, 10.7), (1220, -2130, 1760, 21),
               (4350, -950, 1800, 22), (-2140, 1750, 1810, 19), (5800, 3900, 1830, 20)]
    year = min(t + math.hypot(x-i, y-j)/pace for i, j, t, pace in origins if (i < 0) == (x < 850 + .25*y))
    return max(1625, min(1915, round(year + 27*chance(x//45, y//45) - 13)))


def column(a):
    return base64.b64encode(zlib.compress(np.array(a, dtype='<i2').tobytes(), 9)).decode()


def memorial_pools(shapes):
    """Opening year, from the National September 11 Memorial & Museum (survey README).
    The plaza pools are in the water layer. Match their centres in local survey
    metres so reordering the polygons cannot put a date on the Hudson.
    """
    dates = [0] * len(shapes)
    for cx, cy in [(-429.3, -913.55), (-437.35, -790.35)]:
        found = []
        for index, shape in enumerate(shapes):
            ring = shape.get('outline', [])
            if not ring:
                continue
            x = sum(q[0] for q in ring) / len(ring)
            y = sum(q[1] for q in ring) / len(ring)
            if math.hypot(x-cx, y-cy) < 3:
                found.append(index)
        if len(found) != 1:
            raise ValueError('Check memorial pool against survey near ' + str((cx, cy)))
        dates[found[0]] = 2011
    return dates


def clearing(outline):
    """Earlier land under the modern street survey. Clear one small district at a time."""
    land = geo.Polygon(outline).buffer(-.15)
    points = np.array([(x + 172*chance(x, y), y + 172*chance(y, -x))
                       for x in range(-6700, 6700, 238) for y in range(-6700, 6700, 238)])
    cells = geo.get_parts(geo.voronoi_polygons(geo.MultiPoint(points)))
    kinds = {kind: [] for kind in ('wood', 'grass', 'scrub')}
    for patch in geo.get_parts(geo.intersection(geo.buffer(cells, 0), land, grid_size=.01)):
        if patch.area < 25:
            continue
        x, y = patch.centroid.coords[0]
        arrival = max(1640, min(1915, 1625+round((reached(x, y)-1625)/15)*15))
        score = math.cos(.003*x+.002*y) + math.sin(.005*y-.002*x) + chance(x,y)
        kind = 'wood' if score < .2 else 'grass' if score > 1 else 'scrub'
        ring = np.round(np.array(patch.exterior.coords[:-1]), 2).tolist()
        kinds[kind].append({'outline': ring, 'life': {'start': '1624-07-02', 'end': arrival}, 'sure': 'made up'})
    return [{'name': 'early ' + look, 'look': look, 'material': 'earth' if look == 'wood' else 'turf',
             'shapes': shapes} for look, shapes in kinds.items()]


def lives():
    # These dates belong to this survey only. Quarters and undated names are illustrative.
    begins = {'town':'1624-07-02', 'financial-district':1625, 'midtown':1811, 'flatiron-district':1850,
              'downtown-brooklyn':1800, 'greenwich-village':1800, 'soho':1960, 'tribeca':1970,
              'brooklyn-heights':1814, 'chinatown':1870, 'east-village':1960, 'dumbo':1978,
              'central-park':1858, 'lower-east-side':1850, 'williamsburg':1827,
              'brooklyn-bridge':1883, 'manhattan-bridge':1909, 'queensboro-bridge':1909,
              'williamsburg-bridge':1903, 'empire-state-building':1931, 'chrysler-building':1930,
              'one-world-trade-center':2014, 'woolworth-building':1913, 'flatiron-building':1902,
              'madison-square-garden':1968, '432-park-avenue':2015, 'washington-square-arch':1892,
              'trinity-church':1846, 'brooklyn-borough-hall':1848, 'city-hall':1812,
              'grand-central-terminal':1913, 'united-nations':1952, 'intrepid':1982,
              'statue-of-liberty':1886, 'metlife-building':1963, 'rockefeller-center':1933,
              'times-square':1904,'one-vanderbilt':2020, 'hudson-yards':2019, 'barclays-center':2012,
              'stock-exchange':1903, 'federal-hall':1842}
    return {'block:new-york/'+key: year for key,year in begins.items()}


def make(cache, archive):
    file = FOLDER / "ground.json"
    raw = file.read_bytes()
    ground = json.loads(raw)[0]
    shores = shoreline(ground, archive)
    buildings = ground['buildings']
    dated, feet = match(buildings, cache)
    centres = geo.get_coordinates(geo.point_on_surface(feet))
    base = np.array([not b.get('from') for b in buildings])
    areas = geo.area(feet)
    starts, former, heights = [], [], []
    for i, (b, (x, y)) in enumerate(zip(buildings, centres)):
        h = b['height']
        arrival = max(reached(x, y), earliest(x, y))
        # Urban fabric fills in even where the open data has no match.
        # Building height acts only as a prior. A replacement takes over the same plot.
        early = 1955 if h > 150 else 1890 if h > 48 else 1840 if h > 22 else 1780
        guess = round(early + (2021 - early)*chance(x, y))
        year = int(dated[i]) or min(2024, max(arrival, guess))
        starts.append(year if dated[i] else -year)
        older = min(arrival, year)
        keep = base[i] and 32 < areas[i] < 8500 and year - older > 24 and h > 4
        former.append(older if keep else 0)
        heights.append(round(min(h*.8, 5 + 8*chance(y,x) + max(0, older - 1800) * .065)) if keep else 0)
    # Raised parts without a match share their supports' dates. Never leave a roof floating before its base.
    tree = geo.STRtree(feet[base])
    for i in np.where(~base)[0]:
        candidates = np.where(base)[0][tree.query(feet[i])]
        if len(candidates):
            covered = geo.area(geo.intersection(feet[i], feet[candidates]))
            if max(covered) > .2 * areas[i]:
                starts[i] = -abs(starts[candidates[np.argmax(covered)]])
    # An earlier recorded building is stronger evidence than a reconstructed water mask.
    # Keep its own plot dry from occupation until the surrounding fill catches up.
    aprons = []
    for i, (x, y) in enumerate(centres):
        year = starts[i]
        if year <= 0 or not base[i]:
            continue
        until = earliest(x, y)
        if year < until:
            ring = np.round(geo.get_coordinates(feet[i].convex_hull.buffer(2, join_style='mitre').exterior)[:-1], 2)
            aprons.append({'outline': ring.tolist(), 'life': {'start': year, 'end': until}, 'sure':'made up'})
    print(len(aprons), 'inferred aprons under earlier observed buildings')
    if aprons:
        shores.append({'name':'early landings','look':'paving','material':'stone','shapes':aprons})
    # A limited set of road cohorts lets the compiled cover share long periods.
    roads = {}
    for layer in ground['layers']:
        if layer['name'] == 'water':
            roads['water'] = column(memorial_pools(layer['shapes']))
            continue
        if layer['name'] not in ('carriageways','pavements','piers','rails','bridges','sports grounds','pools'):
            continue
        years = []
        for shape in layer['shapes']:
            line = shape.get('outline') or shape['along']
            x,y = np.mean(line, axis=0)
            when = reached(x,y)
            first = {'rails':1870,'bridges':1880,'sports grounds':1900,'pools':1900,'piers':1850}.get(layer['name'],1625)
            years.append(max(first, earliest(x, y), min(1915, 1625+round((when-1625)/15)*15)))
        roads[layer['name']] = column(years)
    data = dict(source='block:new-york/construction', sha256=hashlib.sha256(raw).hexdigest(),
                starts=lives(), shores=shores, cover=clearing(ground['layers'][0]['shapes'][0]['outline']),
                years=column(starts), earlier=column(former), heights=column(heights),
                style='punched gravel flat low', layers=roads,
                crowds={'cars':1910,'parked cars':1920,'lamps':1880,'ferries':1920,
                        'great ferries':1940,'tugs':1860,'barges':1850,'yachts':1850,'people':1700})
    file.with_suffix('.json.dates').write_text(json.dumps(data, separators=(',', ':'))+'\n')
    print(len(starts), 'solids,',sum(x>0 for x in starts),'direct,',sum(x>0 for x in former),'earlier')
    for year in (1700, 1800, 1850, 1900, 1950, 2000, 2020, 2024, 2025):
        print(year,sum(abs(x)<=year for x in starts),sum(0<x<=year<abs(y) for x,y in zip(former,starts)))

if __name__ == '__main__':
    make(Path(sys.argv[1]), Path(sys.argv[2]))
