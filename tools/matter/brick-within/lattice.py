import random, math, sys
from lib import *
import geo, numpy as np
AN = 1e-10
A, C, ZF, XO = 5.038, 13.772, 0.3553, 0.3059
VA, VB = np.array([A, 0, 0]), np.array([-A / 2, A * math.sqrt(3) / 2, 0]); VC = np.array([0, 0, C])
def at(f): return f[0] * VA + f[1] * VB + f[2] * VC
CENTRES = [(0, 0, 0), (2 / 3, 1 / 3, 1 / 3), (1 / 3, 2 / 3, 2 / 3)]
IRON = [(0, 0, ZF), (0, 0, 0.5 - ZF), (0, 0, -ZF), (0, 0, 0.5 + ZF)]
OXY = [(XO, 0, .25), (0, XO, .25), (-XO, -XO, .25), (-XO, 0, .75), (0, -XO, .75), (XO, XO, .75)]
def atoms(span=7):
    fe, ox = [], []
    for i in range(-span, span + 1):
        for j in range(-span, span + 1):
            for k in range(-2, 2):
                for c in CENTRES:
                    for q, f in enumerate(IRON): fe.append((q, at([f[0] + c[0] + i, f[1] + c[1] + j, f[2] + c[2] + k])))
                    for f in OXY: ox.append(at([f[0] + c[0] + i, f[1] + c[1] + j, f[2] + c[2] + k]))
    return fe, np.array(ox)
def make(say=False):
    fe, ox = atoms()
    d = np.linalg.norm(ox - fe[len(fe) // 2 + 3][1], axis=1); 
    if say: print('iron to oxygen', np.sort(d)[:7].round(3))
    LAY = C / 6
    # the terrace: whole layers, each set back from the one below. `top` tells how high the irons go at a place.
    def top(x, y):
        t = -2
        if y > -3.6 + (4.37 if x > 4.5 else 0): t = 0
        if y > 7.4 + (4.37 if x < -6.5 else 0): t = 2
        return t
    def inside(p):
        x, y, z = p
        k = round(z / LAY)                             # which pair of iron sheets it belongs to
        if k > top(x, y) or k < -3: return False
        for a, dd in ((30, 18.6), (90, 18.0), (150, 18.6), (210, 18.6), (270, 18.0), (330, 18.6)):
            if x * math.cos(math.radians(a)) + y * math.sin(math.radians(a)) > dd: return False
        return True
    keep = [(q, p) for q, p in fe if inside(p)]
    used = {}
    bonds = {0: None, 1: None, 2: None, 3: None}
    for q, p in keep:
        n = np.where(np.linalg.norm(ox - p, axis=1) < 2.3)[0]
        assert len(n) == 6, len(n)
        for i in n: used.setdefault(int(i), []).append(p)
        b = [ox[i] - p for i in n]
        if bonds[q] is None: bonds[q] = b
    if say: print(len(keep), 'irons', len(used), 'oxygens')
    pieces = []
    gold = skin('#f0a02c', 0.20, glow=0.09); red = skin('#d3221a', 0.16, glow=0.05); stick = skin('#c4713c', 0.32)
    # each sort of iron comes with rods to its six oxygens
    kinds = {}
    for q, p in keep:
        n = np.where(np.linalg.norm(ox - p, axis=1) < 2.3)[0]
        b = sorted([tuple((ox[i] - p).round(3)) for i in n]); kinds.setdefault(tuple(b), []).append(p)
    if say: print(len(kinds), 'sorts of iron')
    for k, (b, ps) in enumerate(sorted(kinds.items(), key=lambda x: -len(x[1]))):
        forms = [ball([0, 0, 0], 0.82 * AN, gold)] + [rod([0, 0, 0], np.array(v) * AN, 0.17 * AN, stick) for v in b]
        pieces.append(piece(f'iron {k + 1}', forms, [place(p * AN) for p in ps], moves='{ stray: 5e-12 }', way='is cut'))
    # the pin: an oxygen on the edge of the middle step, in the middle of the picture
    # The next sample shows an oxygen with three irons that lie so. The one that is most like it, on the rim of the middle stair.
    THREE = [np.array(v) for v in ([-2.083, -0.104, 0.238], [0.277, 1.627, -1.308], [0.639, 1.144, 1.649])]
    def unlike(i):
        around = [p - ox[i] for p in used[i]]
        if len(around) != 3: return 1e9
        return sum(min(np.linalg.norm(v - w) for w in around) for v in THREE) * 3 + np.linalg.norm(ox[i] - np.array([-0.5, -3.5, 1.2]))
    best = min(used, key=unlike)
    if say: print('pin', ox[best].round(3), [(p - ox[best]).round(3).tolist() for p in used[best]])
    pieces.append(piece('oxygen', [ball([0, 0, 0], 0.98 * AN, red)], [place(ox[i] * AN) for i in used], moves='{ stray: 7e-12 }', way='is cut'))
    def near_to(places, q): return min(places, key=lambda p: np.linalg.norm(np.array(p) - np.array(q))) * AN
    words = [word('Oxygen', near_to(ox[list(used)], [8, -9, 0]), 1e-9, 5e-9), word('Iron', near_to([p for _, p in keep], [-8, -8, -2]), 1e-9, 5e-9)]
    ev = ['{ source: block:matter/source/structure-of-haematite, sure: measured, facts: [pieces] }', '{ source: block:matter/source/structure-of-haematite, sure: example }']
    note = '''The rim of the crystal, atom by atom. Oxygen is red and iron is golden. Each iron holds six oxygens, three of them 1.945 ångströms away and
three 2.116. The crystal ends in whole layers, two to
each stair. Everything trembles a little, as atoms do. The way goes on to an oxygen on the rim of the middle stair, which has three
irons.

The cell and the places of the atoms are measured with X-rays. Where the layers end is arranged by eye. The colours are chosen, and the
balls are smaller than the atoms are, so that one can look in between.'''
    return spec('block:matter/brick/lattice', 'Haematite, atom by atom', note, 3e-9, ('#0c0709', '#7d5a55', 9e-9), pieces, words, ev, ('block:matter/brick/oxygen', list(ox[best] * AN))), used[best], ox[best]
