"""Gives New York's first look, which goes back to the beginning of the map, all that changes with the date: snow, seasons, the sea and old ice.

set_first.py <worktree>    After set_ice.py and before the fold. The shores of 1625 come from unfold.ts."""
import os as _os
WORK = _os.environ['EARTH_WORK'].rstrip('/') + '/'
import hashlib, re, sys, numpy as np, cv2
to = sys.argv[1] + '/content/cosmos/'; text = open(to + 'earth.yaml').read(); WOODS, SHORE = 204, 108
bodies = [m.group(0) for m in re.finditer(r'- \{\s*face: \d+,.*?\}\n', text, flags=re.S)]; whole = lambda b: {k: int(re.search(rf'\b{k}: (\d+)', b).group(1)) for k in ('level', 'x', 'y', 'across', 'up')}
for body in bodies:
    if '-1625.folded' not in body: continue
    s = whole(body); level = s['level']; big = next(whole(b) for b in bodies if f'times: earth/{level}-3-times.' in b); a = cv2.imread(f'{to}earth/{level}-3-times.png', -1)
    dx, dy = (s['x'] - big['x']) * 128, (big['y'] + big['up'] - s['y'] - s['up']) * 128; a = a[dy:dy + s['up'] * 128 + 4, dx:dx + s['across'] * 128 + 4].copy(); h, w = a.shape[:2]; assert (h, w) == (s['up'] * 128 + 4, s['across'] * 128 + 4)
    shore = (np.fromfile(f'{WORK}times/first/{level}-1625.shore', np.uint8).reshape(2 * h, 2 * w).astype(np.float32) - 128) / 8; wet = cv2.resize(np.clip(.5 - shore, 0, 1), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    blue, green = a[..., 0].astype(int), a[..., 1].astype(int)
    # No lamp was lit. Water of that time where land is today was made land since, and so it was shallow.
    lost = (wet > .3) & (blue >= 128) & (cv2.dilate((blue < 128).astype(np.uint8), np.ones((25, 25), np.uint8)) > 0)
    a[..., 0] = np.where(lost, SHORE, np.minimum(blue, 128)); a[..., 1] = np.where(wet < .5, np.maximum(green, WOODS), np.where(lost, 128, green))
    name = f'earth/new-york/{level}-first-times'; cv2.imwrite(to + name + '.png', a, [cv2.IMWRITE_PNG_COMPRESSION, 3]); mark = hashlib.sha256(open(to + name + '.png', 'rb').read()).hexdigest()[:32]
    new, n = re.subn(rf'times: earth/new-york/[\w-]+\.(?:folded|png)(,\s*)times hash: "?[0-9a-f]+"?', lambda m: f'times: {name}.png{m.group(1)}times hash: "{mark}"', body); assert n == 1
    new = re.sub(r'life: \{ start: -4000, end: 1650 \},\n\s*takes: 1000 years,', 'life: { end: 1650 },', new); assert 'start:' not in new; text = text.replace(body, new, 1); print(level, a.shape, 'water that became land', round(float(lost.mean()), 4), 'R', a[..., 2].min(), a[..., 2].max(), 'A', a[..., 3].min(), a[..., 3].max())
open(to + 'earth.yaml', 'w').write(text)
