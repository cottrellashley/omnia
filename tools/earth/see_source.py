"""The sheets of the Earth as numbers: `unfold` has laid them out as pictures beside the folded files of the repository."""
import os, numpy as np, cv2, yaml
FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../content/cosmos/')
_sheets = {}
def sheet(name, part='colour'):
    """What the recipe says of a sheet, as in `6-3` or `new-york_6-1925`, and its picture: red, green, blue and the fourth number."""
    if not _sheets:
        for one in yaml.safe_load_all(open(FOLDER + 'earth.yaml')):
            for s in ((one or {}).get('picture') or {}).get('sheets') or []:
                if 'folded' in s and 'before' not in s: _sheets.setdefault(s['folded'][6:-7].replace('/', '_'), s)
    path = f"{FOLDER}earth/{name.replace('new-york_', 'new-york/')}-{part}.png"
    if name not in _sheets or not os.path.exists(path): raise FileNotFoundError(path)
    return _sheets[name], cv2.imread(path, -1)[..., [2, 1, 0, 3]]
