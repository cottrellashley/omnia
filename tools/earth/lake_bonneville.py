"""Model the rise and fall of Lake Bonneville across Utah and adjacent states.

Run from the repository root with Python 3.12, numpy, scipy, rasterio, Pillow and shapely
    python tools/earth/lake_bonneville.py /path/to/scratch
The input is 15 Terrarium elevation tiles (~1.1 MB). No raster is sent to the browser.
This is a state-scale reconstruction. Elevations, rebound and passage between levels
are approximate. The source provides a regional chronology.
"""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import io
import json
from pathlib import Path
import sys
from urllib.request import urlopen

import numpy as np
from PIL import Image
from rasterio.features import shapes
from scipy.ndimage import gaussian_filter, label
from scipy.spatial.distance import cdist
from shapely.geometry import Polygon, shape

# Level 8 in Web Mercator. Enclose the three present-day states touched by the lake.
TILES = [(x, y) for x in range(46, 49) for y in range(94, 99)]
DIGEST = '72a62eb277b1502d7a2ff0c109486dedb94554434983fc03d6270b8994b53330'
TERRAIN = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/8/'

# Gwynn, pp. 1-3, calendar years before 1950. The higher marks at Antelope
# Island (5,220, 4,840 and 4,445 ft) reflect rebound. Use rim elevations here.
# A single annual interval represents the outburst at Red Rock Pass. Include
# intermediate contours so side arms open up as the basin actually fills.
STAGES = [(32000, None), (29000, 1282), (26500, 1298), (24400, 1340), (23200, 1340),
          (20500, 1440), (18000, 1550), (16800, 1550), (16799, 1440), (16200, 1440),
          (15400, 1340), (14900, 1298), (14000, 1282), (13500, None)]


def terrain(folder):
    def get(tile):
        x, y = tile
        path = folder / f'{x}-{y}.png'
        if not path.exists():
            data = urlopen(f'{TERRAIN}{x}/{y}.png', timeout=60).read()
            path.write_bytes(data)
        return path.read_bytes()

    with ThreadPoolExecutor(5) as pool:
        tiles = list(pool.map(get, TILES))
    if sha256(b''.join(tiles)).hexdigest() != DIGEST:
        raise ValueError('The Mapzen terrain changed. Review the lake levels before updating the digest.')
    heights = {}
    for key, tile in zip(TILES, tiles):
        rgb = np.array(Image.open(io.BytesIO(tile)), dtype=float)
        heights[key] = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768
    return np.block([[heights[x, y] for x in range(46, 49)] for y in range(94, 99)])


def degrees(x, y):
    lon = (x + 256 * 46) * 360 / 65536 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (y + 256 * 94) / 65536))))
    return lon, lat


def flood(height):
    # Smooth road and causeway embankments. Block drainage north into the
    # Snake River plain at the reconstructed outlet, before the flood cut it.
    relief = gaussian_filter(height, sigma=1.25)
    row, column = np.indices(height.shape)
    lon, lat = degrees(column + .5, row + .5)
    seed = np.argmin(abs(lon + 112.5) + abs(lat - 41))
    # The high shoreline at Antelope Island is ~40 m above the outlet.
    # A shallow bowl approximates the rebound from losing the water load.
    bowl = np.maximum(0, 1 - ((lon + 113) / 1.75)**2 - ((lat - 40.8) / 2.3)**2)
    for level in sorted({h for _, h in STAGES if h}, reverse=True):
        waterline = level + 55 * bowl * (level - 1280) / 270
        bodies, _ = label((relief < waterline) & (lat < 42.37))
        if not bodies.ravel()[seed]:
            raise ValueError(f'The main basin did not flood at {level} m.')
        wet = bodies == bodies.ravel()[seed]
        area = np.sum((.6115 * np.cos(np.radians(lat[wet])))**2)
        if level == 1550 and not 47000 < area < 55000:
            raise ValueError(f'Highstand of {area:.0f} square km differs too far from the survey.')
        body = max((shape(s) for s, _ in shapes(wet.astype('uint8'), mask=wet)), key=lambda s: s.area)
        yield level, boundary(body)


def boundary(body):
    # Keep mountain islands with areas of order 170 square km or more.
    # Connect an island and the shore on exactly the same edge both ways.
    # The reverse-wound inner ring then leaves its mountain uncovered.
    holes = [r for r in body.interiors if Polygon(r).area > 800]
    lake = Polygon(body.exterior, holes).simplify(9)
    coast = np.array(lake.exterior.coords[:-1])
    # Start all coastlines near the east shore of Great Salt Lake.
    start = np.argmin(np.linalg.norm(coast - [620, 485], axis=1))
    coast = np.roll(coast, -start, axis=0)
    for ring in lake.interiors:
        island = np.array(ring.coords[:-1])
        gap = cdist(coast, island)
        i, j = np.unravel_index(np.argmin(gap), gap.shape)
        coast = np.vstack([coast[:i + 1], np.roll(island, -j, axis=0), island[j], coast[i:]])
    return coast


def match(a, b):
    # Minimum total distance matching of successive shoreline vertices,
    # walking along either bank or both. Repeated corners give inlets room
    # to open and close without sliding all the other banks round the lake.
    cost = cdist(a, b)
    steps = [(-1, -1), (-1, 0), (0, -1)]

    def previous(i, j):
        return min((cost[i + di, j + dj], i + di, j + dj)
                   for di, dj in steps if i + di >= 0 and j + dj >= 0)

    for i, j in np.ndindex(cost.shape):
        if i or j:
            cost[i, j] += previous(i, j)[0]
    i, j = len(a) - 1, len(b) - 1
    path = [(i, j)]
    while i or j:
        _, i, j = previous(i, j)
        path.append((i, j))
    return np.array(path[::-1]).T


def frames(height):
    shores = {}
    for h, coast in flood(height):
        if shores:
            left, right = match(shores[last], coast)
            shores = {level: old[left] for level, old in shores.items()}
            coast = coast[right]
        shores[h] = coast
        last = h
    points = {h: np.stack(degrees(*coast.T), axis=1).round(4).tolist() for h, coast in shores.items()}
    # Let the additional area disappear inside today's lake at either end.
    points[None] = [[-112.5, 41.0]] * len(points[1282])
    return [[1950 - bp, points[h]] for bp, h in STAGES]


def module(folder):
    return {
        'module': 'lake-bonneville', 'version': 1, 'of': 'block:cosmos/earth',
        'sources': [
            {'key': 'levels', 'by': 'J. Wallace Gwynn, Utah Geological Survey',
             'title': 'Great Salt Lake and Ancient Lake Bonneville, pages 1–3',
             'link': 'https://geology.utah.gov/docs/pdf/pi-39.pdf', 'licence': 'Dates and elevations only',
             'credit': 'Lake Bonneville after the Utah Geological Survey. Dates and shorelines are approximate, including the year of the flood.'},
            {'key': 'terrain', 'by': 'Mapzen, from USGS elevation data',
             'title': 'Terrain Tiles, heights in the eastern Great Basin',
             'link': 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
             'licence': 'Public domain US elevation data',
             'credit': 'Shorelines reconstructed from Mapzen Terrain Tiles, using USGS 3DEP, SRTM and GMTED2010. Rebound and connected flooding are modelled.'}
        ],
        'parts': [
            {'use': 'shapes/1', 'key': 'water', 'evidence': {'levels': 'worked out', 'terrain': 'worked out'},
             'data': {'name': 'Lake Bonneville', 'detail': 5200, 'look': 'inland water', 'surface': 'sea', 'material': 'water',
                      'state': 'liquid', 'end': -11549, 'frames': frames(terrain(folder))}},
            {'use': 'events/1', 'key': 'history', 'evidence': {'levels': 'worked out'},
             'data': [{'key': 'basin', 'name': 'Lake Bonneville rises in western Utah',
                       'start': -22450, 'end': -16050, 'ground': [-113.12, 40.28], 'width': 850000, 'rank': 28},
                      {'key': 'highstand', 'name': 'Lake Bonneville at its greatest extent',
                       'start': -16050, 'end': -14850, 'ground': [-113.12, 40.28], 'width': 850000, 'rank': 30},
                      {'key': 'outburst', 'name': 'Lake Bonneville spills through Red Rock Pass',
                       'start': -14850, 'ground': [-112.05, 42.36], 'width': 280000, 'rank': 29}]}
        ]
    }


if __name__ == '__main__':
    scratch = Path(sys.argv[1])
    scratch.mkdir(parents=True, exist_ok=True)
    result = module(scratch)
    destination = Path('content/cosmos/regions/lake-bonneville.module.json')
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Keep each dated ring on one line while leaving claims, sources and events easy to edit.
    frames = result['parts'][0]['data'].pop('frames')
    result['parts'][0]['data']['frames'] = 'RINGS'
    rings = ',\n          '.join(json.dumps(frame, separators=(',', ':')) for frame in frames)
    text = json.dumps(result, indent=2, ensure_ascii=False).replace('"RINGS"', '[\n          ' + rings + '\n        ]')
    destination.write_text(text + '\n', encoding='utf-8')
