"""Give the recipes of New York's place before the town the names of the natural grounds.

near.py and ice.py write land.json and ice.json with the looks that a town has for its ground. Run this after them, from
the root of the repository:

    python3 docs/handoff/time/new-york-before/natural.py

A second run changes nothing. Only the looks change. Shapes, dates and materials stay."""
import json

FOLDER = 'content/new-york/before/'
LOOK_OF_LAYER = {
    'woods': 'forest floor',
    'woods of spruce': 'needle floor',
    'meadows': 'wild grass',
    'open land after the ice': 'tundra',
    'low plants': 'tundra',
    'gravel': 'stones',
    'stones on the ice': 'stones',
    'clay and stones': 'mud',
    'the bed that the lake left': 'mud',
    'rock': 'bare rock',
}
# The look of ice has cracks and ponds of its own.
LEFT_OUT = ('ponds on the ice', 'cracks in the ice')

for name in ('land.json', 'ice.json'):
    with open(FOLDER + name, encoding='utf-8') as file:
        recipes = json.load(file)
    for recipe in recipes:
        if 'layers' not in recipe:
            continue
        recipe['layers'] = [layer for layer in recipe['layers'] if layer['name'] not in LEFT_OUT]
        for layer in recipe['layers']:
            layer['look'] = LOOK_OF_LAYER.get(layer['name'], layer['look'])
    with open(FOLDER + name, 'w', encoding='utf-8') as file:
        rows = (json.dumps(recipe, separators=(',', ':'), ensure_ascii=False) for recipe in recipes)
        file.write('[\n' + ',\n'.join(rows) + '\n]\n')
    print(name, 'names the natural grounds')
