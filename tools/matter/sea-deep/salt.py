"""Salt among the molecules: one moment of a ball of 640 molecules of water round twelve ions, cut in half."""
from common import *
import json
import numpy as np
A = 1e-10
S2 = math.sqrt(0.5)
RIGHT, UP, TOWARD = np.array([1, 0, 0.]), np.array([0, S2, S2]), np.array([0, -S2, S2])
IONS = [(k, np.array(p)) for k, p in json.load(open(f'{HERE}/ions.json'))]
W = [list(map(float, l.split())) for l in open(f'{HERE}/waters.txt')]
def matrix(q):
    w, x, y, z = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
WATER = [(np.array(r[:3]), r[3:]) for r in W]
H = [np.array([0.7573, 0, 0.5864]), np.array([-0.7573, 0, 0.5864])]
REACHES = {'Na': 3.2, 'Cl': 3.95, 'Mg': 2.9}
def nearest(o):
    return min(((np.linalg.norm(o - p), i) for i, (k, p) in enumerate(IONS)), key=lambda d: d[0] - {'Na': 0, 'Cl': 0.8, 'Mg': -0.4}[IONS[d[1]][0]])
def shells():
    out = {i: [] for i in range(len(IONS))}
    for n, (o, q) in enumerate(WATER):
        d, i = nearest(o)
        if d < REACHES[IONS[i][0]]: out[i].append((n, d))
    return out
def found():
    sizes = {}
    for i, l in shells().items(): sizes.setdefault(IONS[i][0], []).append([d for _, d in l])
    said = []
    for k, name in (('Na', 'sodium'), ('Cl', 'chlorine'), ('Mg', 'magnesium')):
        many = [len(x) for x in sizes[k]]; mean = sum(map(sum, sizes[k])) / sum(many)
        said.append(f"{min(many)} to {max(many)} molecules at {mean:.2f} Å round {name}" if min(many) != max(many) else f"{many[0]} molecules at {mean:.2f} Å round {name}")
    return ', '.join(said[:-1]) + ' and ' + said[-1] + ' were found'
def told():
    for i, l in shells().items():
        k = IONS[i][0]; hs = []
        for n, d in l:
            o, q = WATER[n]; M = matrix(q); hs.append(min(np.linalg.norm(o + M @ h - IONS[i][1]) for h in H))
        print(k, len(l), 'O at', np.round(np.mean([d for _, d in l]), 2), [round(d, 2) for _, d in l], 'nearest H at', np.round(np.mean(hs), 2))
    O = np.array([o for o, _ in WATER]); D = np.linalg.norm(O[:, None] - O[None], axis=2) + 99 * np.eye(len(O))
    print('nearest oxygens', D.min(axis=1).mean().round(2), 'neighbours within 3.3', (D < 3.3).sum(axis=1).mean().round(2), 'far', np.linalg.norm(O, axis=1).max().round(2))

RO, RH = 0.92, 0.58
def molecule(red, white, k=1, **more):
    return [ball([0, 0, 0], RO * k * A, skin(red, 0.28, **more)), ball([c * A for c in H[0]], RH * k * A, skin(white, 0.30, **more)), ball([c * A for c in H[1]], RH * k * A, skin(white, 0.30, **more))]
def turned(q):
    w, x, y, z = q; n = math.sqrt(x*x + y*y + z*z)
    if n < 1e-4: return [0, 0, 1], 0
    by = math.degrees(2 * math.atan2(n, w)); by = by - 360 if by > 180 else by
    return [x / n, y / n, z / n], by
LOOK = {'Na': ('sodium', 1.02, '#a062ff', '#b98cff'), 'Cl': ('chlorine', 1.81, '#3ad35a', '#7ff29a'), 'Mg': ('magnesium', 0.80, '#ffb91f', '#ffd66e')}
def pieces(clear=True):
    of = {n: i for i, l in shells().items() for n, _ in l}
    bulk, near = [], []
    for n, (o, q) in enumerate(WATER):
        if n == 0: continue
        at = place([c * A for c in o], *turned(q))
        if n in of: near.append(at)
        elif o @ TOWARD < 1.0: bulk.append(at)
    print(found()); print('salt:', len(bulk), 'of the water round about,', len(near) + 1, 'in the shells')
    if clear: b = molecule('#1f86e0', '#6cc4ff', 1.2, clear=0.72, look='rimmed')
    else: b = molecule('#2f8fdc', '#a9dcf7', 0.64)
    out = [piece('water round about', b, bulk, moves='{ stray: 1.4e-11, rock: { by: 16 } }'),
           piece('water that turns to an ion', molecule('#f0412f', '#fff6e8', 1.12, glow=0.04), near, moves='{ stray: 7e-12, rock: { by: 7 } }'),
           piece('the molecule that opens', molecule('#f0412f', '#fff6e8', 1.12, glow=0.04))]
    for k, (name, r, c, line) in LOOK.items():
        out.append(piece(name, [ball([0, 0, 0], r * A, skin(c, 0.2, glow=0.22))], [place([c_ * A for c_ in p]) for s, p in IONS if s == k], moves='{ stray: 5e-12 }'))
    # a fine line from each ion to the side of each molecule that turns to it
    for k, (name, r, c, line) in LOOK.items():
        rods = []
        for i, l in shells().items():
            if IONS[i][0] != k: continue
            for n, _ in l:
                o, q = WATER[n]; M = matrix(q)
                end = o if k != 'Cl' else min((o + M @ h for h in H), key=lambda e: np.linalg.norm(e - IONS[i][1]))
                rods.append(rod([c_ * A for c_ in IONS[i][1]], [c_ * A for c_ in end], 0.09 * A, skin(line, 0.4, glow=0.35)))
        out.append(piece('what holds them to ' + name, rods))
    return out
PIN = [c * A for c in WATER[0][0]]
