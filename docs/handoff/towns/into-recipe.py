"""Writes content/cosmos/typical-towns.yaml from the tables houses.csv and plans.csv. python3 -I into-recipe.py <into> [<folder of the tables>]"""
import csv, re, sys
FROM = sys.argv[2].rstrip('/') + '/' if len(sys.argv) > 2 else 'docs/handoff/lab/houses/'
def rows(name): return list(csv.DictReader(open(FROM + name, encoding='utf8')))
houses, plans = rows('houses.csv'), rows('plans.csv')

# What the notes of the tables say, and what a look at the towns asked for.
def also(all_rows, of, **changes):
    """One more row like the one of that name, with some of it changed."""
    at, row = next((at, row) for at, row in enumerate(all_rows) if row["name"] == of)
    all_rows.insert(at + 1, {**row, **{key.replace('_', ' '): value for key, value in changes.items()}})
def but(all_rows, of, **changes):
    row = next(row for row in all_rows if row["name"] == of)
    row.update({key.replace('_', ' '): value for key, value in changes.items()})
REACH = {'longhouse with its cattle': (0, 500), 'crowded town of the Middle Ages': (700, 1000000), 'tower of offices': (6000, 1000000), 'tower in steps': (6000, 1000000), 'Roman block of flats': (900, 1000000)}
OFTEN = {'crowded town of the Middle Ages': 6, 'heap of houses': 0.1, 'scattered farms': 0.1, 'hut of poles, clay and straw': 0.001}
also(houses, 'mud house of the oases', name='mud house of the far west of China', parts='eastern asia', box='73 35 100 46')
but(houses, 'mud house of the oases', parts='central asia')
also(houses, 'shop house', name='shop house of southern China', parts='eastern asia', box='100 18 123 26')
but(houses, 'shop house', parts='south-eastern asia')
but(houses, 'stone house of the high Himalaya', climate='cool summers')
but(houses, 'chalet', made_of='boards')
but(houses, 'Greek court house', box='12.7 33 42 46')
but(houses, 'Roman block of flats', where='centre|town', much='5')
but(houses, 'town cottage with straw', where='edge', much='1')
but(houses, 'mud house of the Sahel', much='9')
but(houses, 'house with a middle hall', wide_from='6.5', deep_from='7')
def then(all_rows, of, year, name, **changes):
    """From a year on something like it has another name, and some of it is changed."""
    also(all_rows, of, name=name, **{'from': str(year)}, **changes)
    but(all_rows, of, until=str(year))
# What going through all the towns asked for. Straw and leaves stood in the middle of Cairo and of Johannesburg in 1960. Now
# they make way in a town once other houses are built there, and stay in the country.
SOUTH_OF_THE_SAHARA = 'western africa|middle africa|eastern africa'
but(houses, 'round hut with a cone of straw', parts=SOUTH_OF_THE_SAHARA)
also(houses, 'round hut with a cone of straw', name='round hut of the Sudan', parts='northern africa', box='21 3 39 16.5')
also(houses, 'round hut with a cone of straw', name='round hut of the south of Africa', parts='southern africa', where='village')
then(houses, 'round hut of the Sudan', 1900, 'round hut of a village in the Sudan', where='village')
then(houses, 'round hut with a cone of straw', 1900, 'round hut of a village', where='village')
then(houses, 'stone hut of the high lands', 1900, 'stone hut of a village in the high lands', where='village')
then(houses, 'house of the forest', 1930, 'house of a village in the forest', where='village')
then(houses, 'tall house of the highlands of Madagascar', 1870, 'brick house of the highlands of Madagascar', made_of='brick', cover_of_roof='tiles', colour_of_roof='#a55a3c', colour_of_walls='#b5654a')
then(houses, 'house on posts', 1930, 'house on posts of a village', where='village')
then(houses, 'house of poles and straw', 1550, 'house of poles and straw in a village', where='village')
but(houses, 'house of palm leaves', climate='warm summers')
then(houses, 'house of palm leaves', 1550, 'house of palm leaves in a village', where='village')
# In the Andes no month is cold, and none is warm.
but(houses, 'house of the Andes', climate='cool summers', much='12')
then(houses, 'house of the Andes', 1900, 'house of a village in the Andes', where='village')
then(houses, 'open house with a round roof', 1900, 'open house of a village with a round roof', where='village')
then(houses, 'straw house of the islands', 1900, 'straw house of a village on the islands', where='village')
for name in ('beehive hut of grass', 'great round house of the forest', 'straw house of the far south', 'dome of rushes and brush'): but(houses, name, where='village')
for name in ('mud house with straw', 'felt tent', 'white cottage of the plains', 'first house of the settlers', 'turf house', 'hut of clay and straw'): but(houses, name, where='village|edge')
also(houses, 'house of the forest', name='clay house with a sheet roof', parts=SOUTH_OF_THE_SAHARA, where='village|town|edge|centre', climate='', stands='free', roof='hipped', cover_of_roof='metal', colour_of_roof='#9a8a78',
    wide_from='7', wide_to='11', deep_from='8', deep_to='13', much='4', until='1985', **{'from': '1895'})
also(houses, 'house on posts', name='house on posts with a sheet roof', where='village|town|edge', cover_of_roof='metal', colour_of_roof='#8f8a84', much='2', until='1985', **{'from': '1930'})
also(houses, 'wooden house with a veranda', name='brick house with a veranda', made_of='brick and plaster', parts='southern africa', colour_of_walls='#cdb99a', **{'from': '1840'})
also(houses, 'block house with a sheet roof', name='small house of a township', parts='southern africa', climate='', where='village|edge', wide_to='8', deep_to='9')
for name in ('brick house with a garden', 'shop with an awning'): but(houses, name, parts='australia and new zealand|southern africa')
# A small town had no great blocks of flats, and it went on building smaller houses with a plastered front.
but(houses, 'town house with a plastered front', until='1915')
also(houses, 'town house with a plastered front', name='town house with a plastered front overseas', parts='south america|central america|caribbean', until='1950', much='4', **{'from': '1860'})
also(houses, 'great block of flats', name='great block of flats overseas', parts='south america', until='1940', where='centre', much='4', **{'from': '1890'})
REACH |= {'great block of flats': (1200, 1000000), 'great block of flats overseas': (2500, 1000000)}
# Every house of today in Europe stood free, and none of them has room on a narrow plot of an old town. So nothing followed
# there on what grew old.
also(houses, 'shop and office of the last century', name='town house of today in Europe', parts='northern europe|western europe|southern europe', where='centre|town', walls='punched', made_of='brick and plaster', colour_of_walls='#d9cdb8',
    roof='gabled', cover_of_roof='tiles', colour_of_roof='#8a5745', wide_from='6', wide_to='14', deep_from='9', deep_to='15', floors_from='3', floors_to='6', much='2', until='2100', **{'from': '1948'})
also(houses, 'town house of today in Europe', name='town house of today in the east of Europe', parts='eastern europe', made_of='concrete and plaster', colour_of_walls='#cfc3ad', roof='flat', cover_of_roof='gravel', colour_of_roof='#8f8b84', floors_to='7', **{'from': '1930'})
# Houses of timber with rooms that jut out: the Balkans, then the west and the north-east of Anatolia. None in the south of Italy.
but(houses, 'timber house with a room that juts out', parts='southern europe|eastern europe', box='18.3 39 29.9 44.3', much='8')
also(houses, 'timber house with a room that juts out', name='timber house of Anatolia with a room that juts out', parts='western asia', box='26 36.7 36.8 42.5')
also(houses, 'timber house with a room that juts out', name='timber house of the Pontus with a room that juts out', parts='western asia', box='36.8 39 42.5 42.5')

but(houses, 'house of the south of China', box='97 18 123 33')
but(houses, 'house of Korea with straw', where='village|town', **{'from': '-1000'})
then(houses, 'house of Korea with straw', 300, 'house of Korea with straw outside a town', where='village|edge')
but(houses, 'stone house with a flat roof', **{'from': '-3200'})
but(houses, 'pit house of Japan', where='village|town')
then(houses, 'pit house of Japan', 700, 'pit house of a village in Japan', where='village')
but(houses, 'works of brick', where='edge')
for name in ('longhouse of bark', 'dome of bark'): but(houses, name, where='village')
# High houses need a large town
REACH |= {'tower of flats': (4500, 1000000), 'office': (1800, 1000000), 'block of flats of today': (900, 1000000)}

but(plans, 'blind lanes and courts', **{'from': '-5000'})
also(plans, 'blind lanes and courts', name='town of the Sahel', parts='western africa|middle africa|eastern africa', climate='dry', **{'from': '700'})
but(plans, 'heap of houses', until='400')
for name in ('new grid of plots', 'great blocks with towers'):
    row = next(row for row in plans if row['name'] == name)
    row['parts'] += '|central asia'
but(plans, 'city round pyramids', plot_wide_from='12', plot_wide_to='20', plot_deep_from='14', plot_deep_to='24', main_street_wide='12')
also(plans, 'town round a market', name='crowded town of the Middle Ages', where='centre|town', plot_deep_from='11', plot_deep_to='19', plot_wide_from='6', plot_wide_to='10',
    block_from='45', block_to='95', share_built='0.85', main_street_wide='7', lane_wide='3.5')
plans.append({'name': 'grown town of the old world', 'from': '-3000', 'until': '1000', 'parts': 'southern europe|western europe|northern europe|eastern europe', 'where': 'town|centre',
    'pattern': 'grown', 'main street wide': '7', 'lane wide': '3', 'block from': '40', 'block to': '100', 'plot wide from': '9', 'plot wide to': '18',
    'plot deep from': '16', 'plot deep to': '30', 'share built': '0.75', 'square wide': '55', 'climate': '', 'box': '', 'note': ''})
# Towns of the table that were laid out like villages, or had no streets at all, because no plan was made for them
but(plans, 'grown town of the old world', where='village|town|centre')
but(plans, 'Chinese city with lanes', box='73 18 135 54')
also(plans, 'Chinese city with lanes', name='town of Korea', pattern='grown', box='125.5 33 130 42', main_street_wide='12', lane_wide='3', block_from='45', block_to='100', plot_deep_from='14', plot_deep_to='26', square_wide='', **{'from': '-60'})
but(plans, 'Japanese city', until='2100', **{'from': '390'})
also(plans, 'blind lanes and courts', name='oasis town of the far west of China', parts='eastern asia', box='73 35 100 46', **{'from': '-500', 'until': '1950'})
but(plans, 'town of the Sahel', **{'from': '500'})
but(plans, 'Inca town', **{'from': '1100'})
also(houses, 'house of the Andes', name='stone house of the Incas', made_of='stone', colour_of_walls='#a59a88', climate='', box='-80 -34 -64 2', much='30', wide_from='20', wide_to='36', deep_from='20',
    deep_to='32', **{'from': '1100', 'until': '1540'})
also(houses, 'great court house of Teotihuacan', name='stone house of the Maya', stands='free', where='town|centre', box='-96.5 13.5 -86.5 22', wide_from='9', wide_to='20', deep_from='5', deep_to='7', floors_from='1', floors_to='1',
    colour_of_walls='#ece2cd', colour_of_roof='#ded2bb', much='1', **{'from': '-300', 'until': '1500'})
but(plans, 'fenced village of longhouses', where='village', until='1600')
# Towns of a later time had taken the plan of a village that stood there before them, such as Johannesburg and San Juan.
for name in ('ring round the cattle', 'loose village by the shore'): but(plans, name, where='village')
COLONIES = 'eastern africa|western africa|middle africa|central asia|melanesia|micronesia|polynesia|caribbean'
also(plans, 'American grid', name='straight streets of a colony', parts=COLONIES, until='1965', main_street_wide='22', lane_wide='13', block_from='80', block_to='150', plot_wide_from='11', plot_wide_to='19', plot_deep_from='22', plot_deep_to='34', share_built='0.6', **{'from': '1845'})
also(plans, 'straight streets of a colony', name='straight streets of the south of Africa', parts='southern africa', **{'from': '1652'})
but(plans, 'compounds round a palace', parts='western africa|middle africa|eastern africa')
also(plans, 'blind lanes and courts', name='town of the Swahili coast', parts='eastern africa', box='38 -16.5 46.5 3', until='1930', **{'from': '900'})
also(plans, 'blind lanes and courts', name='Persian town with blind lanes', parts='southern asia', box='44 25 71 39.8')
plans.append({**next(row for row in plans if row['name'] == 'grown town of the old world'), 'name': 'town of wooden houses among gardens', 'from': '300', 'until': '1900', 'parts': 'south-eastern asia|melanesia|micronesia|polynesia',
    'where': 'town|centre', 'main street wide': '8', 'lane wide': '3', 'plot wide from': '10', 'plot wide to': '17', 'share built': '0.65', 'square wide': '70'})
also(plans, 'American grid', name='streets of shop houses', parts='south-eastern asia', until='1980', where='town|centre', main_street_wide='16', lane_wide='9', block_from='90', block_to='150', plot_wide_from='5', plot_wide_to='7', plot_deep_from='20', plot_deep_to='30',
    share_built='0.85', square_wide='60', **{'from': '1780'})
but(plans, 'American grid', **{'from': '1590'})
but(plans, 'town with wide streets', **{'from': '1785'})
but(plans, 'Spanish grid', **{'from': '1492'})
but(plans, 'new grid of plots', **{'from': '1930'})
but(plans, 'walled quarters of the dry coast', climate='', box='-82 -18 -76.5 -3')
# A straight net of streets belongs to the highlands of Mexico. In the woods of the Maya and by the Gulf, houses stood in groups round small courts.
also(plans, 'Inca town', name='walled courts of the Andes', box='-76.5 -34 -64 2', square_wide='110', block_from='50', block_to='80', plot_wide_from='6', plot_wide_to='9', plot_deep_from='10',
    plot_deep_to='16', **{'from': '-900', 'until': '1100'})
but(plans, 'city round pyramids', box='-106 14 -96.5 24')
also(plans, 'scattered courts', name='courts among trees', parts='central america', where='town|centre', box='-96.5 7 -77 22', until='1530', main_street_wide='7', lane_wide='2.5', block_from='90', block_to='150', plot_wide_from='26',
    plot_wide_to='42', plot_deep_from='26', plot_deep_to='42', square_wide='110')
also(plans, 'town of the first colonies', name='old streets of the first colonies', where='town|centre', main_street_wide='12', lane_wide='7', block_from='70', block_to='130', plot_wide_from='10', plot_wide_to='14', plot_deep_from='20', plot_deep_to='32', share_built='0.75')
plans.append({**next(row for row in plans if row['name'] == 'grown town of the old world'), 'name': 'town of mounds round a square', 'from': '700', 'until': '1650', 'parts': 'northern america', 'where': 'village|town|centre',
    'main street wide': '8', 'lane wide': '3', 'plot wide from': '9', 'plot wide to': '14', 'share built': '0.6', 'square wide': '150', 'box': '-99 29 -81 41'})
REACH |= {'Inca town': (120, 1000000), 'town of the first colonies': (0, 800), 'old streets of the first colonies': (800, 1000000), 'town round a market': (150, 1000000)}
OFTEN |= {'Inca town': 20, 'walled courts of the Andes': 20, 'walled quarters of the dry coast': 100, 'town of Korea': 40, 'cantonment': 0.15, 'straight streets of a colony': 3, 'straight streets of the south of Africa': 3, 'streets of shop houses': 3}
REGIONS = ['northern europe','western europe','southern europe','eastern europe','northern africa','western africa','middle africa','eastern africa','southern africa','western asia','central asia','southern asia','eastern asia','south-eastern asia','northern america','caribbean','central america','south america','australia and new zealand','melanesia','micronesia','polynesia']
EUROPE_NORTH = {'northern europe','western europe','eastern europe'}
def num(text):
    value = float(text); return int(value) if value == int(value) else value
def span(low, high): return f'{{ least: {num(low)}, most: {num(high)} }}'

def material_of(made, walls):
    made = made.lower()
    for word, material in [('mud brick','earth'),('adobe','earth'),('rammed','earth'),('mud','earth'),('clay','earth'),('red earth','earth'),
        ('steel sheets','steel'),('steel and glass','glass'),('concrete and glass','concrete'),('concrete','concrete'),('cement','concrete'),
        ('coral','stone'),('plaster','stone'),('stone','stone'),('brick','brick'),('hides','leather'),('felt','cloth'),('turf','turf'),
        ('reed','leaf'),('rushes','leaf'),('grass','leaf'),('straw','leaf'),('thatch','leaf'),('palm','leaf'),
        ('timber','wood'),('planks','wood'),('boards','wood'),('logs','wood'),('bark','wood'),('oak','wood'),('poles','wood'),('earth','earth')]:
        if word in made: return material
    raise SystemExit(made)
def over_of(cover, made, roof):
    made = made.lower()
    if cover == 'thatch': return 'leaf'
    if cover == 'tiles': return 'brick'
    if cover == 'grass': return 'turf'
    if cover == 'metal': return 'steel'
    if cover == 'gravel': return 'gravel'
    if cover == 'shingles': return 'wood' if any(w in made for w in ('log','bark','planks','boards','timber')) else 'rock'
    if 'hides' in made: return 'leather'
    if 'felt' in made: return 'cloth'
    if 'concrete' in made: return 'concrete'
    return 'earth'
def pitch_of(row, parts):
    roof, cover = row['roof'], row['cover of roof']
    if roof in ('flat', 'dome'): return None
    if roof == 'shed': return 10
    if cover == 'plain': return 58            # a tent
    if cover == 'thatch': return 40 if roof == 'pyramid' else 46
    if cover == 'grass': return 34
    if cover == 'shingles': return 40
    if cover == 'metal': return 36 if int(row['floors to']) >= 4 else 20
    if parts <= EUROPE_NORTH and int(row['from']) >= 1000: return 48
    if 'saddle' in row['name']: return 50
    return 30 if parts & {'eastern asia'} else 23
# The table knows nine sorts of wall. In the kit `punched` has iron stairs and shops, as in New York, and `house` has boards.
# So the houses of other ages and places get a sort that was made for them.
OF_NEW_YORK = {'brick row house of the east coast', 'shop of the main street'}
OVER_SHOPS = {'great block of flats', 'great block of flats overseas', 'shop house', 'shop house of southern China', 'thin high house of Vietnam', 'shop with an awning'}
FRAMED = {'timber house with a room that juts out', 'timber house of Anatolia with a room that juts out', 'timber house of the Pontus with a room that juts out', 'timber-framed town house', 'timber-framed farmhouse', 'town cottage with straw',
    'Roman house with its end to the street', 'farmhouse of Japan', 'house of Korea with straw', 'house of Korea with straw outside a town', 'house of Korea with tiles', 'house of Java'}
FLOOR = {'mud': (2.7, 3.6), 'plain': (2.4, 0), 'house': (2.7, 3.2), 'punched': (3.1, 2.7), 'slab': (2.8, 3.3), 'piers': (3.7, 3.4), 'ribbon': (3.7, 3), 'glass': (3.9, 1.6), 'works': (5, 5)}
def of_boards(row): return row['name'] == 'chalet' or any(word in row['made of'] for word in ('boards', 'planks', 'logs'))
for row in houses:
    row['floor'], row['bay'] = FLOOR[row['walls']]
    if row['name'] in FRAMED: row['walls'], row['floor'], row['bay'] = 'timber', 2.6, 2.4
    elif row['name'] in OVER_SHOPS: row['walls'] = 'parade'
    elif row['walls'] == 'punched' and row['name'] not in OF_NEW_YORK or row['walls'] == 'house' and not of_boards(row): row['walls'] = 'windowed'
def floor_of(row):
    floor, bay = row['floor'], row['bay']
    if row['roof'] in ('pyramid', 'dome') and row['floors to'] == '1': floor = 1.2 if row['roof'] == 'dome' else 1.8
    if row['cover of roof'] == 'plain' and row['roof'] == 'pyramid': floor = 0.4
    if row['cover of roof'] == 'thatch' and row['roof'] in ('gabled', 'hipped') and row['floors to'] == '1': floor = 2.1
    if row['name'].startswith('great block of flats'): floor = 3.4
    return floor, bay
def rim_of(row):
    if row['roof'] != 'flat': return None
    return {'mud': 0.35, 'plain': 0.45, 'house': 0.4, 'punched': 0.7, 'windowed': 0.7 if row['floor'] > 3 else 0.4, 'parade': 0.7, 'timber': 0.4, 'slab': 0.6, 'piers': 1, 'ribbon': 0.9, 'glass': 1.2, 'works': 0.4}[row['walls']]
WALL_WORDS = {'mud': 'rough walls of {}', 'plain': 'plain walls of {}', 'house': '{} with a few windows', 'punched': '{} with iron stairs', 'windowed': '{} with rows of windows', 'parade': '{} over shops', 'timber': 'beams with {} between them', 'slab': 'flats of {}', 'piers': 'pillars of {}', 'ribbon': '{} with bands of glass', 'glass': 'glass and {}', 'works': 'ribbed sheets of {}'}
ROOF_WORDS = {'flat': 'flat roof', 'gabled': 'gables', 'hipped': 'hipped roof', 'pyramid': 'pointed roof', 'dome': 'dome', 'shed': 'sloping roof'}
def plain(name): return re.sub(r"[^A-Za-z0-9 .\-]", '', name.replace(',', ''))
styles, by_name = {}, {}
def style_of(row, parts):
    floor, bay = floor_of(row)
    material, over = material_of(row['made of'], row['walls']), over_of(row['cover of roof'], row['made of'], row['roof'])
    tall = int(row['floors to'])
    plant = row['roof'] == 'flat' and row['cover of roof'] == 'gravel'
    key = (row['walls'], material, floor, bay, row['roof'], row['cover of roof'], over, pitch_of(row, parts), rim_of(row), plant and (tall >= 6, tall >= 15))
    if key not in styles:
        name = f"{WALL_WORDS[row['walls']].format('plaster' if row['walls'] == 'timber' and material == 'stone' else material)} under a {ROOF_WORDS[row['roof']]} of {row['cover of roof'] if row['cover of roof'] != 'plain' else over}".replace('under a gables', 'under gables')
        same = by_name.setdefault(name, []); same.append(key)
        styles[key] = name if len(same) == 1 else f'{name} {len(same)}'
    return styles[key]
CLIMATES = {
    'cool summers': 'warmest: { least: -40, most: 19 }', 'warm summers': 'warmest: { least: 19, most: 60 }',
    'cold': 'coldest: { least: -60, most: -3 }', 'very cold': 'warmest: { least: -40, most: 11 }',
    'cold and dry': 'coldest: { least: -60, most: -3 }\n    rain: { least: 0, most: 450 }', 'dry': 'rain: { least: 0, most: 400 }',
    'hot': 'coldest: { least: 15, most: 50 }', 'hot and wet': 'coldest: { least: 15, most: 50 }\n    rain: { least: 1000, most: 20000 }',
    'temperate': 'coldest: { least: -3, most: 15 }\n    rain: { least: 400, most: 3000 }',
}
def places(row):
    where, lines = set(row['where'].split('|')), []
    if row['name'] in REACH: lines.append('reach: { least: %d, most: %d }' % REACH[row['name']])
    elif where == {'village'}: lines.append('reach: { least: 0, most: 300 }')
    elif 'village' not in where: lines.append('reach: { least: 250, most: 1000000 }')
    parts = {'centre': (0, 0.35), 'town': (0.15, 0.9), 'edge': (0.6, 1)}
    named = [parts[one] for one in where if one in parts]
    if named:
        low, high = min(a for a, _ in named), max(b for _, b in named)
        if (low, high) != (0, 1) and not (where >= {'centre', 'town'} and 'village' in where): lines.append(f'out: {{ least: {low}, most: {high} }}')
    return lines
def common(row, parts, once):
    lines = []
    start, end = int(row['from']), int(row['until'])
    lines.append(f"life: {{ start: {max(start, -12000)}{'' if end >= 2027 else f', end: {end}'} }}")
    if len(parts) < len(REGIONS): lines.append('regions: [' + ', '.join(one for one in REGIONS if one in parts) + ']')
    if row['box'].strip():
        west, south, east, north = [num(one) for one in row['box'].split()]
        # Some boxes begin with the longitude in the east, and some begin with the west. The table says west first.
        lines.append(f'within: {{ west: {west}, south: {south}, east: {east}, north: {north} }}')
    if row['climate'].strip(): lines.extend(CLIMATES[row['climate'].strip()].split('\n    '))
    return lines
LASTS = {'earth': 45, 'leaf': 18, 'wood': 70, 'stone': 170, 'brick': 140, 'concrete': 70, 'steel': 45, 'glass': 70, 'leather': 12, 'cloth': 12, 'turf': 40}
def house_lines(row):
    parts = set(row['parts'].split('|'))
    strange = parts - set(REGIONS)
    if strange: raise SystemExit(strange)
    style = style_of(row, parts)
    material = material_of(row['made of'], row['walls'])
    out = [f"name: {plain(row['name'])}", f'style: {style}', f'colours: ["{row["colour of walls"]}"]', f'roof colours: ["{row["colour of roof"]}"]']
    where = set(row['where'].split('|'))
    is_round = row['round'] == 'yes' and row['roof'] in ('flat', 'pyramid', 'dome')
    if is_round: out.append('outline: round')
    elif row['stands'] == 'yard' or row['round'] == 'yes': out.append('outline: round a yard')
    wall = not is_round and (row['stands'] == 'row' or (row['stands'] == 'yard' and where & {'town', 'centre'}))
    out.append('stands: wall to wall' if wall else 'stands: free')
    out.append('wide: ' + span(row['wide from'], row['wide to']))
    if not is_round: out.append('deep: ' + span(row['deep from'], row['deep to']))
    if row['floors to'] != '1': out.append('floors: ' + span(row['floors from'], row['floors to']))
    thatched = row['cover of roof'] == 'thatch'
    out.append(f"lasts: {25 if material == 'earth' and thatched else LASTS[material]} years")
    if row['roof'] in ('gabled', 'hipped') and 'gable' in row['name'] + row['note'].lower() and 'street' in row['name'] + row['note'].lower(): out.append('ridge: away from the street')
    out += places(row) + common(row, parts, True)
    much = OFTEN.get(row['name'], num(row['much']))
    if much != 1: out.append(f"often: {much}")
    return out
def winds_of(pattern):
    for word, winds in [('grown', 0.9), ('narrow grid', 0.15), ('grid round a square', 0.15), ('grid', 0), ('bent', 0.6), ('loose', 1), ('one line', 0.45), ('ring', 0.8), ('rows that look south', 0.2), ('long parallel', 0.1),
        ('blocks set apart', 0.1), ('apart', 1), ('side by side', 0.4), ('steps', 0.3), ('courts', 0.1), ('walled blocks', 0), ('along the shore', 0.9), ('straight roads', 0.1), ('blocks of towers', 0.05), ('great straight way', 0.1), ('great walled courts', 0.4), ('side by side', 0.4), ('steps round', 0.2), ('ways meet', 0.9), ('none', 0.6)]:
        if word in pattern: return winds
    raise SystemExit(pattern)
# How far the streets of a plan are turned from north to the east, in degrees, where its builders kept to the compass
TURNED = {'town of the Indus': 0, "workers' town": 0, 'Chinese city in wards': 0, 'Chinese city with lanes': 0, 'village in rows': 0,
    'Japanese city': 0, 'city round pyramids': 12, 'American grid': 0, 'great blocks with towers': 0}
def plan_lines(row):
    parts = set(row['parts'].split('|'))
    winds = winds_of(row['pattern'])
    main, lane = float(row['main street wide']), float(row['lane wide'])
    low, high = float(row['plot wide from']), float(row['plot wide to'])
    deep = (float(row['plot deep from']) + float(row['plot deep to']))
    long = (float(row['block from']) + float(row['block to'])) / 2
    if high == 0: low, high, long, deep = 28, 42, 118, 118
    long, deep = min(238, max(long, 2.5 * high)), min(170, max(16, deep))
    share = float(row['share built'])
    loose = share < 0.3
    full = (0.85, 0.4) if loose else (1, 0.65) if share < 0.7 else (1, 0.8)
    out = [f"name: {plain(row['name'])}"] + ([f'winds: {winds}'] if winds else [])
    if row['name'] in TURNED: out.append(f"turned: {TURNED[row['name']]}")
    out.append(f'blocks: {{ long: {round(long)}, deep: {round(deep)} }}')
    out.append('plots: ' + span(low, high))
    out.append(f'streets: {num(max(1.2, lane))}')
    out.append(f'main streets: {num(max(2, main))}')
    if row['square wide'].strip(): out.append(f"square: {num(row['square wide'])}")
    out.append(f'full: {{ middle: {full[0]}, edge: {full[1]} }}')
    where = set(row['where'].split('|'))
    if row['name'] in REACH: out.append('reach: { least: %d, most: %d }' % REACH[row['name']])
    elif where == {'village'}: out.append('reach: { least: 0, most: 300 }')
    elif 'village' not in where: out.append('reach: { least: 250, most: 1000000 }')
    out += common(row, parts, False)
    much = OFTEN.get(row['name'], 4 if row['box'].strip() or row['climate'].strip() else 1)
    if much != 1: out.append(f"often: {much}")
    return out
def record(all_lines): return '\n'.join('  - ' + lines[0] + ''.join('\n    ' + one for one in lines[1:]) for lines in all_lines)
house_text = record([house_lines(row) for row in houses])
plan_text = record([plan_lines(row) for row in plans])
style_lines = []
for (walls, material, floor, bay, roof, look, over, pitch, rim, plant), name in styles.items():
    told = [f'shape: {roof}', f'look: {look}', f'material: {over}'] + ([f'pitch: {pitch}'] if pitch else []) + ([f'rim: {rim}'] if rim else [])
    if plant: told += ['lifts: 0.9'] * plant[0] + ['plant: 0.7'] * plant[1]
    lines = [f'name: {name}', f'walls: {walls}', f'material: {material}', 'roof: { ' + ', '.join(told) + ' }']
    lines += [f'floor: {floor}'] + ([f'bay: {bay}'] if bay else ['bay: 0']) if bay else [f'floor: {floor}']
    style_lines.append(lines)
head = f'# What the towns and the villages of the Earth looked like, by part of the world and by age: {len(houses)} sorts of houses, and {len(plans)} ways' + '''
# to lay out a town. The rule in `kit/templates/typical/town` lays out any town from this, from where it was, and from how
# far it reached in each year.
#
# All of it is typical. It comes from general knowledge of the history of building, and no source was read for a single row.
# So it says nothing of any one real house.

source: block:cosmos/typical-houses
title: What people have built, by part of the world and by age
by: Omnia
licence: None has been chosen yet. It is part of Omnia, and falls under whatever its owner chooses.
credit: Omnia

---
typical towns: block:cosmos/earth
ground: town
grounds: [{ ground: dry town, rain: { least: 0, most: 300 }, warmest: { least: 22, most: 60 } }]
regions:
'''
covers = '''covers:
  # Whatever nobody paved is trodden earth. It is met so seldom beside the others that they win wherever one of them suits.
  - { cover: soil, on: streets, often: 0.001 }
  - { cover: paving, on: streets, life: { start: -300, end: 1925 }, regions: [southern europe, western europe, northern africa, western asia], reach: { least: 600, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 1250, end: 1925 }, regions: [northern europe, eastern europe], reach: { least: 600, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 300, end: 1925 }, regions: [eastern asia, south america], reach: { least: 1200, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 1530, end: 1925 }, regions: [central america], reach: { least: 1200, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 300, end: 1530 }, regions: [central america], within: { west: -106, south: 14, east: -96.5, north: 24 }, reach: { least: 1200, most: 1000000 } }
  - { cover: gravelled street, on: streets, life: { start: 1780, end: 1925 }, reach: { least: 250, most: 600 } }
  - { cover: asphalt, on: streets, life: { start: 1925 } }
  - { cover: paving, on: pavements, wide: 2.5, life: { start: 1870 }, reach: { least: 900, most: 1000000 } }
  # The yards of a dense town from Egypt to Japan are bare ground, and no lawns.
  - { cover: soil, on: yards, life: { start: -12000, end: 1950 }, regions: [northern africa, western asia, central asia, southern asia, eastern asia], reach: { least: 600, most: 1000000 } }
  - { cover: bank of grass, on: yards, rain: { least: 480, most: 20000 }, reach: { least: 0, most: 300 } }
  - { cover: bank of grass, on: yards, life: { start: 1880 }, regions: [northern america, australia and new zealand, northern europe, western europe], rain: { least: 480, most: 20000 } }
  - { cover: paving, on: squares, life: { start: -600 }, reach: { least: 600, most: 1000000 } }
'''
text = head + '\n'.join(f'  - {one}' for one in REGIONS) + '\nstyles:\n' + record(style_lines) + '\nhouses:\n' + house_text + '\nplans:\n' + plan_text + '\n' + covers + 'evidence:\n  - { source: block:cosmos/typical-houses, sure: example }\n'
open(sys.argv[1], 'w', encoding='utf8').write(text)
print(len(houses), 'houses', len(styles), 'styles', len(plans), 'plans', len(text), 'bytes')
