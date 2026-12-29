"""Makes the recipe of today's city out of the one through the years. usage: today.py <from> <to> [<squares: rows a-b,columns a-b>] [--years]"""
import glob, json, os, sys
from pathlib import Path
a, b, *more = sys.argv[1:]
keep_years = '--years' in more
squares = [m for m in more if m != '--years']
Path(b, 'ground').mkdir(parents=True, exist_ok=True)
stays = lambda one: 'end' not in one.get('life', {})
def without(one):
    return one if keep_years else {k: v for k, v in one.items() if k not in ('life', 'whole')}
def is_in(name):
    if not squares or 'crowds' in name: return True
    rows, columns = [[int(x) for x in part.split('-')] for part in squares[0].split(',')]
    r, c = (int(x) for x in name[:-5].split('-'))
    return rows[0] <= r <= rows[1] and columns[0] <= c <= columns[1]
gone = 0
for f in [a + '/ground.json', *sorted(glob.glob(a + '/ground/*.json'))]:
    name = os.path.basename(f)
    if name != 'ground.json' and not is_in(name): continue
    [r] = json.loads(Path(f).read_text())
    for layer in r.get('layers', []):
        if 'shapes' in layer and not keep_years: layer['shapes'] = [without(s) for s in layer['shapes'] if stays(s)]
    r['layers'] = [l for l in r.get('layers', []) if name == 'ground.json' or l.get('shapes')]
    if 'buildings' in r:
        n = len(r['buildings'])
        if not keep_years: r['buildings'] = [without(x) for x in r['buildings'] if stays(x)]
        gone += n - len(r['buildings'])
    for crowd in r.get('crowds', []):
        if 'groups' in crowd and not keep_years: crowd['groups'] = [without(g) for g in crowd['groups'] if stays(g)]
    Path(b, *(['ground'] if name != 'ground.json' else []), name).write_text(json.dumps([r], separators=(',', ':')).replace('},{"', '},\n{"') + '\n')
print('left out', gone)
