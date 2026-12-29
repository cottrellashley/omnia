"""Gives the styles of the recipe what stands on their flat roofs. The same rule as roofs_into_styles.py, for a file that is one line.
usage: roofs-into.py <tools/gather with 150> <region> <recipe folder>"""
import json, os, sys
sys.path.insert(0, sys.argv[1])
from habits import REGIONS
told = REGIONS[sys.argv[2]].on_roofs
path = os.path.join(sys.argv[3], 'ground.json')
with open(path) as f: whole = json.load(f)
found = changed = 0
def walk(x):
    global found, changed
    if isinstance(x, dict):
        roof = x.get('roof')
        if 'walls' in x and isinstance(roof, dict) and 'outline' not in x:
            found += 1
            if roof.get('shape') == 'flat' and roof.get('look') == 'gravel' and 'rim' not in roof and told.get(x['walls']):
                roof.update(told[x['walls']]); changed += 1
            return
        for v in x.values(): walk(v)
    elif isinstance(x, list):
        for v in x:
            if isinstance(v, (dict, list)): walk(v)
walk(whole)
with open(path + '.new', 'w') as f: json.dump(whole, f, separators=(',', ':'), ensure_ascii=False)
if '--dry' not in sys.argv: os.replace(path + '.new', path)
print(found, 'styles,', changed, 'changed; walls told of:', sorted(told))
