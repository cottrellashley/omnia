"""Reconstruct the Lower Manhattan fill and the rectangular piers mapped as land.

The archive dates the work and names the streets on the banks. These are
illustrative alignments, traced at long intervals on the carriageway survey
in metres from the archive's middle. They are not surveyed historical shores.
"""
import json

import numpy as np
import shapely as geo
from shapely.affinity import translate
from plane import Plane


# Order along the west is south to north. Along the east it is west to east.
# Each line returns through open water to close the part still under water.
WEST = [(-736, -420), (-699, -200), (-636, 0), (-572, 200),
        (-525, 500), (-477, 700), (-395, 1100), (-351, 1300)]
TIP = [(-750, -330), (-528, -397), (-512, -532), (-427, -615),
       (-330, -694), (-330, -1200), (-1300, -1200), (-1300, -330)]
EAST = [(-330, -690), (-235, -682), (-100, -620), (0, -531),
        (200, -370), (400, -204), (600, -60), (800, 85), (1000, 135),
        (1600, 255), (2000, 252), (2400, 324), (2600, 413)]
CHANNEL = [(2600, -70), (1800, -65), (1000, -253), (600, -580), (-330, -900)]

_index = None
_years = []


def earliest(x, y):
    """First possible year at this point, or zero outside the reconstruction."""
    if _index is None:
        raise ValueError('Call shoreline before dating the streets.')
    return max((_years[i] for i in _index.query(geo.Point(x, y), predicate='intersects')), default=0)


def piers(ground):
    """A long, nearly rectangular spur surrounded on three sides by water."""
    layers = {layer['name']: layer['shapes'] for layer in ground['layers']}
    floor = geo.Polygon(layers['floor'][0]['outline'])
    water = geo.union_all(geo.buffer([geo.Polygon(s['outline'], s.get('yards')) for s in layers['water']], 0))
    for shore in geo.get_parts(floor.difference(water)):
        if shore.area < 1e7:
            continue  # Small islands stay put.
        # Opening with a disc leaves the wide bank. Look only at the strips it lost.
        bank = shore.buffer(-90).buffer(96)
        for strip in geo.get_parts(shore.difference(bank)):
            if strip.area < 1000 or strip.distance(floor.exterior) < 10:
                continue
            box = strip.minimum_rotated_rectangle
            corners = geo.get_coordinates(box)
            width, length = sorted(np.linalg.norm(np.diff(corners[:3], axis=0), axis=1))
            if width > 180 or length < max(50, 1.45 * width) or strip.area < .57 * box.area:
                continue
            if strip.boundary.intersection(water).length >= .50 * strip.length:
                yield box.buffer(4, join_style='mitre')


def shoreline(ground, archive_path):
    """Prepare the lookup and return the extra water layer to lay over today's water."""
    global _index, _years
    archive = json.loads(archive_path.read_bytes())
    dx, dy = Plane(-74.008, 40.7192564).of(np.array([archive['middle']]))[0]
    shore = archive['shore']
    fills = {f['name']: f for f in shore['filled']}
    dates = {period['way']: period['until'] for stretch in shore['stretches']
             for period in stretch['was'] if isinstance(period['way'], str)}
    shapes, fields, years = [], [], []

    def add(poly, end):
        polygon = geo.set_precision(poly, .01)
        if not polygon.is_valid or polygon.geom_type != 'Polygon' or polygon.area < 1:
            raise ValueError('Invalid shore ring')
        shapes.append({'outline': np.round(geo.get_coordinates(polygon.exterior)[:-1], 2).tolist(),
                       'life': {'start': '1624-07-02', 'end': int(end)}, 'sure': 'made up'})
        fields.append(polygon)
        years.append(int(end))

    def west(offset):
        return geo.Polygon([(-1300, -420)] + [(x + offset, y) for x, y in WEST] + [(-1300, 1300)])

    for piece in fills['Battery Park City']['pieces']:
        add(translate(west(0).intersection(geo.box(*piece['box'])), dx, dy), piece['year'])
    add(translate(geo.Polygon(TIP), dx, dy), fills['Battery Park']['to'])
    # The next two streets inland are about one and two blocks behind West Street.
    for distance, street in [(72, 'Washington Street'), (144, 'Greenwich Street')]:
        add(translate(west(distance), dx, dy), dates[street])
    # Follow the bank as far as the drive. The older streets are clearest opposite the fort.
    add(translate(geo.Polygon(EAST + CHANNEL), dx, dy), fills['the drive along the river']['to'])
    for distance, street in [(80, 'Front Street'), (160, 'Water Street')]:
        edge = [(x, y + distance) for x, y in EAST if x <= 800]
        add(translate(geo.Polygon(edge + [(1000, 135)] + CHANNEL[2:]), dx, dy), dates[street])
    # No measured dates for these individual wharves. Use one industrial-era cohort.
    for pier in piers(ground):
        add(pier, 1870)
    _index = geo.STRtree(fields)
    _years = years
    return [{'name': 'earlier shore', 'look': 'water', 'material': 'water', 'shapes': shapes}]
