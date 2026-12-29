"""Puts the true depth of the sea, and how much of its floor shows, into the third part of every sheet, and nothing else.

set_sea.py <worktree to write into> <worktree with drawn sheets> ...    After it: npm run fold -- content/cosmos

A sheet is taken from the first of the worktrees that has it drawn. What tells of lamps stays as it is, and so do snow and old ice."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import hashlib, os, re, sys, numpy as np, cv2
sys.path.insert(0, __file__.rpartition('/')[0] or '.')
from times import cut, M
P = (WORK + 'times/sea/planes-%d.npz'); to = sys.argv[1] + '/content/cosmos/'; froms = [a + '/content/cosmos/' for a in sys.argv[2:]]
text = open(to + 'earth.yaml').read(); planes, told, done = {}, [], {}
def held(name): return next(p for p in (f + name for f in froms) if os.path.exists(p))
def there(s):
    """The planes on the pixels of a sheet."""
    q = planes.setdefault(s['face'], {k: v.astype(np.float32) for k, v in np.load(P % s['face']).items()})
    if s['level'] <= 4: return {k: cut(v, 1 << (4 - s['level']), M // 2, 2) for k, v in q.items()}
    n = 128 << s['level']; w, h = s['across'] * 128 + 4, s['up'] * 128 + 4
    cols = (s['x'] * 128 + np.arange(w) - 2 + .5) / n * 2048 + 31.5; rows = (n - (s['y'] + s['up']) * 128 + np.arange(h) - 2 + .5) / n * 2048 + 31.5
    at = [a.astype(np.float32) for a in np.meshgrid(cols, rows)]; return {k: cv2.remap(v, *at, cv2.INTER_CUBIC if k == 'deep' else cv2.INTER_LINEAR) for k, v in q.items()}
bodies = [(m.start(), m.group(0)) for m in re.finditer(r'- \{\s*face: \d+,.*?\}\n', text, flags=re.S)]
for _, body in bodies:
    name = re.search(r'times: (earth/[\w/-]+-times)\.folded', body)
    if not name or name.group(1) in done: continue
    if 'new-york/' in name.group(1):
        # The sheets of New York's past tell of nothing but lamps, and say of no water what it is like. A number of 134 or more says so.
        name = name.group(1); a = cv2.imread(held(name + '.png'), -1); a[..., 0] = np.round(134 + cv2.GaussianBlur(np.clip(a[..., 0].astype(np.float32) - 129, 0, None), (0, 0), .9) * (255 - 134) / (255 - 129)).astype(np.uint8); os.makedirs(os.path.dirname(to + name), exist_ok=True)
        cv2.imwrite(to + name + '.png', a, [cv2.IMWRITE_PNG_COMPRESSION, 3]); done[name] = hashlib.sha256(open(to + name + '.png', 'rb').read()).hexdigest()[:32]; continue
    name = name.group(1); s = {k: int(re.search(rf'\b{k}: (\d+)', body).group(1)) for k in ('face', 'level', 'x', 'y', 'across', 'up')}
    a = cv2.imread(held(name + '.png'), -1); q = there(s); assert a.shape[:2] == q['deep'].shape, (name, a.shape, q['deep'].shape)
    if s['level'] <= 4: wet = q['wet']
    else:
        own = cv2.imread(f"{WORK}newyork/{'new3' if s['level'] >= 10 else 'new2'}/pictures/{s['level']}-{s['face']}-colour.png", -1)[..., 3]
        big = next({k: int(re.search(rf'\b{k}: (\d+)', b).group(1)) for k in ('x', 'y', 'across', 'up')} for _, b in bodies if f"earth/{s['level']}-{s['face']}-times.folded" in b)
        dx, dy = (s['x'] - big['x']) * 256, (big['y'] + big['up'] - s['y'] - s['up']) * 256; own = own[dy:dy + s['up'] * 256 + 8, dx:dx + s['across'] * 256 + 8]
        shore = (own.astype(np.float32) - 128) / 8; wet = cv2.resize(np.clip(.5 - shore, 0, 1), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    blue, green = a[..., 0].astype(int), a[..., 1].astype(int); tells = blue < 128
    deep = np.clip(np.round(128 - 127 * np.clip(q['deep'], 0, 1)), 1, 128).astype(int); gives = np.round(128 + 127 * np.clip(q['gives'], -1, 1)).astype(int)
    a[..., 0] = np.where(tells, deep, blue); a[..., 1] = np.where(wet >= .5, gives, green); os.makedirs(os.path.dirname(to + name), exist_ok=True)
    cv2.imwrite(to + name + '.png', a, [cv2.IMWRITE_PNG_COMPRESSION, 3]); mark = hashlib.sha256(open(to + name + '.png', 'rb').read()).hexdigest()[:32]
    done[name] = mark; told.append((name, 'tells of depth', round(float(tells.mean()), 3), 'floor', round(float(((wet >= .5) & (gives > 145)).mean()), 4), 'mud', round(float(((wet >= .5) & (gives < 111)).mean()), 4)))
for name, mark in done.items():
    text, n = re.subn(rf'times: {name}\.folded(,\s*)times hash: "?[0-9a-f]+"?', lambda m: f'times: {name}.png{m.group(1)}times hash: "{mark}"', text); assert n >= 1, name
open(to + 'earth.yaml', 'w').write(text); print(*told, sep='\n')
