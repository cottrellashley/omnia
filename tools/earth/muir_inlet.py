"""Rebuild the extra reach of Muir Glacier down the main inlet.

From the repository root run
    python tools/earth/muir_inlet.py /path/to/scratch
with Python 3.12, pyshp, shapely, pyproj and numpy. The only download is a 192 kB USGS ZIP.
The map reconstructs one tongue from surveyed and inferred fronts. The model
leaves out thickness, side branches and daily variations.
"""

import hashlib
import io
import json
from itertools import pairwise
from pathlib import Path
import sys
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np
from pyproj import Transformer
import shapefile
from shapely.geometry import Polygon, shape

ARCHIVE = ('https://www.sciencebase.gov/catalog/file/get/64889018d34ef77fcafe39af'
           '?f=__disk__56%2Fae%2F30%2F56ae3071fc1a29cff4c6056ec6191680354676a9')
SHA256 = '29a96363ae373010520e9a5d6a67c46cd3279e4b91a78c5133f3cd28432adb30'
FILE = 'GBNPP_Glacial_Terminus_Positions'
# Zero-based records in this edition. Follow the main channel up the western
# branch at the 1961 split, keeping the same bank on the left at every date.
RECORDS = [22, 49, 51, 64, 82, 97, 101, 105, 109, 113, 129, 131, 134, 139,
           143, 148, 157, 166, 167, 169, 181, 193, 205, 216]
REVERSED = {143, 169, 181, 193, 205}


def fronts(folder):
    path = folder / (FILE + '.zip')
    data = path.read_bytes() if path.exists() else urlopen(ARCHIVE, timeout=60).read()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError('The indexed USGS release has changed. Check the selected fronts.')
    if not path.exists():
        path.write_bytes(data)
    with ZipFile(io.BytesIO(data)) as z:
        readers = {ext: io.BytesIO(z.read(f'{FILE}.{ext}')) for ext in ['shp', 'dbf', 'shx']}
    with shapefile.Reader(**readers) as reader:
        for index in RECORDS:
            line = shape(reader.shape(index))
            if index in REVERSED:
                line = line.reverse()
            # End the reconstructed area at the mouth of the surviving tongue.
            # Cut across its last transverse section, clear of the side spur.
            if index == RECORDS[-1]:
                points = np.linspace(line.interpolate(.4, normalized=True).coords[0], line.coords[-1], 7)
            else:
                points = [line.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, 7)]
            yield reader.record(index).Year, np.array(points)


def bank(vertices, lengths):
    # Keep each bank tied to its survey endpoints. Join them smoothly with
    # cubic Hermite arcs. The small bends are modelled once in ground metres.
    steps = np.diff(vertices, axis=0)
    ds = np.linalg.norm(steps, axis=1)
    along = steps / ds[:, None]
    tangent = np.vstack([along[0], (along[:-1] + along[1:]) / 2, along[-1]])
    arcs = []
    for i, distance in enumerate(ds):
        t = np.linspace(0, 1, max(2, 1 + int(round(lengths[i] / 650))))[:, None]
        eased = 3 * t**2 - 2 * t**3
        points = vertices[i] * (1 - eased) + vertices[i + 1] * eased
        points += distance * (t * (1 - t)**2 * tangent[i] + t**2 * (t - 1) * tangent[i + 1])
        x, y = points.T
        bends = np.sin(t * np.pi).ravel() * (118 * np.sin(x / 572 + y / 397) + 52 * np.cos(x / 290 - y / 175))
        points += bends[:, None] * along[i, ::-1] * np.array([-1, 1])
        arcs.append(points[1:])
    return arcs


def outlines(years, edges):
    # Endpoints of later sections approximate the two banks. Collapse each
    # passed bank vertex onto its moving end, so upstream bends stay fixed.
    ends = np.stack(edges)[:, [0, -1]]
    lengths = np.linalg.norm(np.diff(ends, axis=0), axis=2).max(axis=1)
    left, right = [bank(side, lengths) for side in (ends[:, 0], ends[:, 1])]

    def side(i, arcs, tip):
        passed = np.repeat([tip], sum(map(len, arcs[:i])), axis=0)
        return np.vstack([passed, *arcs[i:]])

    rings = {}
    for i, (year, edge) in enumerate(zip(years, edges)):
        rings[year] = np.vstack([edge, side(i, right, edge[-1]), edges[-1][-2:0:-1],
                                 side(i, left, edge[0])[::-1]])
    # The ice was still tidewater in 1990. Hold its submerged course below the
    # ice, inset slightly from the margins. As ice leaves, water is exposed
    # without asking the coarser global picture to resolve the narrow inlet.
    stop = years.index(1990)
    reach = np.vstack([edges[0], *right[:stop], edges[stop][-2:0:-1], np.vstack(left[:stop])[::-1]])
    bed = Polygon(reach).buffer(-95).simplify(75)
    if bed.geom_type != 'Polygon' or not Polygon(rings[1880]).contains(bed):
        raise ValueError('The Muir Inlet water must fit under the ice at its first survey.')
    # A model for the approach to the Little Ice Age maximum. Use the same
    # channel in reverse at an even pace along it. Only the interval is known.
    # Beyond the lower survey limit keep the whole studied reach covered.
    advance = [2019, 1977, 1964, 1937, 1907, 1903, 1880]
    distances = [np.linalg.norm(rings[a][3] - rings[b][3]) for a, b in pairwise(advance)]
    for name, dist in zip(advance, np.cumsum([0, *distances])):
        rings[1170 + round(580 * dist / sum(distances))] = rings[name]
    # Empty at either end. Check the sides do not swap during the journey.
    ordered = sorted(rings.items())
    for (start, a), (end, b) in pairwise(ordered):
        for t in np.arange(.01, 1, .01):
            p = Polygon(a * (1 - t) + b * t)
            if not p.is_valid or not p.exterior.is_ccw:
                raise ValueError(f'Muir Inlet bank crossed between {start} and {end}')
    degrees = Transformer.from_crs(32608, 4326, always_xy=True)

    def points(ring):
        return np.array(degrees.transform(*ring.T)).T.round(5).tolist()

    water = points(np.asarray(bed.exterior.coords[:-1]))
    return [[year, points(ring)] for year, ring in ordered], [[1750, water], [1880, water]]


def module(folder):
    years, edges = zip(*fronts(folder))
    ice, water = outlines(years, edges)
    return {
        'module': 'muir-inlet', 'version': 1, 'of': 'block:cosmos/earth',
        'sources': [
            {'key': 'fronts', 'by': 'N. N. Avdievitch, A. Bliss and J. A. Coe, USGS (2023)',
             'title': 'Historical ice fronts of Glacier Bay, Alaska',
             'link': 'https://doi.org/10.5066/P9WDA76U', 'licence': 'CC0 1.0',
             'credit': 'Muir Glacier after USGS ice fronts, 1880 to 2019. The banks, ice between dates and upstream cut are estimated.'},
            {'key': 'inlet', 'by': 'US National Park Service',
             'title': 'Overview of Selected Glaciers in Glacier Bay',
             'link': 'https://www.nps.gov/glba/learn/nature/overview-of-selected-glaciers-in-glacier-bay.htm',
             'licence': 'Historical dates only',
             'credit': 'The modelled fjord extends to the 1990 front. Muir Glacier became land-based in 1993.'},
            {'key': 'advance', 'by': 'J. Horton and colleagues',
             'title': 'Tree-ring history of Casement Glacier and Adams Inlet, Alaska',
             'link': 'https://openworks.wooster.edu/facpub/260/',
             'licence': 'Historical dates only',
             'credit': 'Before 1880 the ice is modelled along the channel, using the Little Ice Age advance described by Horton and colleagues.'}
        ],
        'parts': [
            {'use': 'shapes/1', 'key': 'ice', 'evidence': {'fronts': 'worked out', 'advance': 'worked out'},
             'data': {'name': 'Muir Inlet ice', 'detail': 320, 'look': 'valley ice', 'surface': 'ice on land', 'material': 'water',
                      'state': 'frozen', 'end': 2020, 'frames': ice}},
            {'use': 'shapes/1', 'key': 'channel', 'evidence': {'fronts': 'worked out', 'inlet': 'worked out'},
             'data': {'name': 'Muir Inlet channel', 'detail': 320, 'look': 'inland water', 'surface': 'sea',
                      'material': 'sea-water', 'state': 'liquid', 'frames': water}},
            {'use': 'events/1', 'key': 'history', 'evidence': {'fronts': 'worked out'},
             'data': [{'key': 'retreat', 'name': 'Muir Glacier retreats in Alaska', 'start': 1880,
                       'end': 2019, 'ground': [-136.136, 58.99], 'width': 46000, 'rank': 30}]}
        ]
    }


if __name__ == '__main__':
    scratch = Path(sys.argv[1])
    scratch.mkdir(parents=True, exist_ok=True)
    result = module(scratch)
    destination = Path('content/cosmos/regions/muir-inlet.module.json')
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Keep each dated ring on one line while leaving claims, sources and events easy to edit.
    frames = {}
    for part in result['parts']:
        if part['use'] == 'shapes/1':
            label = 'RINGS_' + part['key']
            frames[label] = part['data']['frames']
            part['data']['frames'] = label
    text = json.dumps(result, indent=2, ensure_ascii=False)
    for label, rows in frames.items():
        rings = ',\n          '.join(json.dumps(frame, separators=(',', ':')) for frame in rows)
        text = text.replace(json.dumps(label), '[\n          ' + rings + '\n        ]')
    destination.write_text(text + '\n', encoding='utf-8')
