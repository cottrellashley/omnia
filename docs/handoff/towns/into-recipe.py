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
OVER_SHOPS = {'great block of flats', 'shop house', 'shop house of southern China', 'thin high house of Vietnam', 'shop with an awning'}
FRAMED = {'timber house with a room that juts out', 'timber-framed town house', 'timber-framed farmhouse', 'town cottage with straw',
    'Roman house with its end to the street', 'farmhouse of Japan', 'house of Korea with straw', 'house of Korea with tiles', 'house of Java'}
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
    if row['name'] == 'great block of flats': floor = 3.4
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
    'cool summers': 'warmest: { least: -40, most: 19 }',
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
head = '''# What the towns and the villages of the Earth looked like, by part of the world and by age: 150 sorts of houses, and 47 ways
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
  - { cover: paving, on: streets, life: { start: -300, end: 1925 }, regions: [southern europe, western europe, northern africa, western asia], reach: { least: 600, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 1250, end: 1925 }, regions: [northern europe, eastern europe], reach: { least: 600, most: 1000000 } }
  - { cover: paving, on: streets, life: { start: 300, end: 1925 }, regions: [eastern asia, central america, south america], reach: { least: 1200, most: 1000000 } }
  - { cover: gravel, on: streets, life: { start: 1780, end: 1925 }, reach: { least: 250, most: 600 } }
  - { cover: asphalt, on: streets, life: { start: 1925 } }
  - { cover: paving, on: pavements, wide: 2.5, life: { start: 1870 }, reach: { least: 900, most: 1000000 } }
  - { cover: grass, on: yards, rain: { least: 480, most: 20000 }, reach: { least: 0, most: 300 } }
  - { cover: grass, on: yards, life: { start: 1880 }, regions: [northern america, australia and new zealand, northern europe, western europe], rain: { least: 480, most: 20000 } }
  - { cover: paving, on: squares, life: { start: -600 }, reach: { least: 600, most: 1000000 } }
'''
text = head + '\n'.join(f'  - {one}' for one in REGIONS) + '\nstyles:\n' + record(style_lines) + '\nhouses:\n' + house_text + '\nplans:\n' + plan_text + '\n' + covers + 'evidence:\n  - { source: block:cosmos/typical-houses, sure: example }\n'
open(sys.argv[1], 'w', encoding='utf8').write(text)
print(len(houses), 'houses', len(styles), 'styles', len(plans), 'plans', len(text), 'bytes')
