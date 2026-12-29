"""Puts a grid of heights under a recipe. usage: setheights.py <ground.npz> <recipe folder…>"""
import json, sys, numpy as np
from pathlib import Path
sys.path.insert(0, '/home/user/wt/join/tools/gather')
from gather import heights_of
from plane import Grid
a = np.load(sys.argv[1])['a']
rows = heights_of(Grid(a, 15, -30500, 30500), 60000, 30)
print(rows.shape, rows.min(), rows.max())
for folder in sys.argv[2:]:
    p = Path(folder, 'ground.json'); r = json.loads(p.read_text()); r[0]['heights'] = {'apart': 30, 'rows': (rows + 0.0).tolist()}
    p.unlink(); p.write_text(json.dumps(r, separators=(',', ':')) + '\n')
