import random, math, sys
from lib import *
import geo, numpy as np
NM = 1e-9
LAYER = 1.3772 / 6                                    # three oxygens and two irons, in thousandths of a thousandth of a millimetre
def solid_of(planes, wash): return solid([c * NM for c in geo.corners(planes)], wash)
def make():
    rnd = random.Random(9)
    ruby = skin('#c4241a', 0.12, look='layered', wide=2.909e-10)
    rim = [([math.cos(math.radians(a)), math.sin(math.radians(a)), 0.0], d) for a, d in ((2, 37), (58, 36), (121, 37), (179, 38), (-122, 38), (-61, 37), (-90, 33))]
    pieces = []; o = []
    o.append(solid_of([(n, d + 0.6) for n, d in rim] + [([0, 0, 1], -7.0), ([0, 0, -1], 19.0)] + [([math.cos(math.radians(a)) * 0.8, math.sin(math.radians(a)) * 0.8, -0.6], 34) for a in (-90, -30, 30, 90, 150, 210)], ruby))
    z = -7.0; fronts = []
    n_up = [6, 5, 7, 5, 6, 7, 5, 6]
    y = -25.5
    for k, m in enumerate(n_up):
        h = m * LAYER
        left, right = [(30, 44), (47, 22), (24, 40), (40, 17), (17, 34), (33, 12), (12, 27), (22, 8)][k]
        # the front runs along x, and bends back by sixty degrees to either side
        planes = [(n, d - 0.35 * k) for n, d in rim] + [([0, -1, 0], -y), ([0.866, -0.5, 0], -0.5 * y + 0.866 * right * 0.62), ([-0.866, -0.5, 0], -0.5 * y + 0.866 * left * 0.62), ([0, 0, 1], z + h), ([0, 0, -1], -z + 0.9)]
        o.append(solid_of(planes, ruby)); fronts.append((y, z + h)); z += h; y += rnd.choice([5.6, 6.8, 7.6, 8.6])
    pieces.append(piece('layers on layers', o))
    # small islands, each with three corners, one or two layers high
    o = []
    def level(x, yy):
        best = -7.0
        for k, m in enumerate(n_up):
            left, right = [(30, 44), (47, 22), (24, 40), (40, 17), (17, 34), (33, 12), (12, 27), (22, 8)][k]
            y0, top = fronts[k]
            if yy > y0 and 0.866 * x - 0.5 * yy < -0.5 * y0 + 0.866 * right * 0.62 and -0.866 * x - 0.5 * yy < -0.5 * y0 + 0.866 * left * 0.62: best = top
        return best
    for x, yy, r, m in [(-21, -13.5, 2.6, 2), (13, -19.4, 2.2, 1), (4.5, 27.5, 5.2, 3), (4.5, 27.5, 3.0, 5), (-15.5, 16, 2.6, 2), (24, 8, 3.0, 2), (-27, 12, 3.2, 2), (28, -8, 2.4, 1), (-10, -30, 2.2, 2), (12, -30.2, 1.8, 1)]:
        z0 = level(x, yy); pl = []
        for j in range(3):
            a = math.radians(-90 + 120 * j); n = np.array([math.cos(a), math.sin(a), 0]); pl.append((n, float(np.dot(n, [x, yy, 0]) + r * 0.62)))
            b = math.radians(90 + 120 * j); n = np.array([math.cos(b), math.sin(b), 0]); pl.append((n, float(np.dot(n, [x, yy, 0]) + r * 0.98)))
        o.append(solid_of(pl + [([0, 0, 1], z0 + m * LAYER), ([0, 0, -1], -z0 + 0.3)], ruby))
    pieces.append(piece('small islands', o))
    # what the crystal is built from, on its way to the next step
    o = []
    for x, yy in [(-16, -22.5), (7, -13.0), (19, -4.5), (-8, 1.5), (-24, 4), (10, 9), (-5, 20), (21, 20), (-12, -8), (30, -19)]:
        o.append(place(np.array([x, yy, level(x, yy) + 0.42]) * NM, size=rnd.uniform(0.8, 1.2)))
    pieces.append(piece('iron and oxygen on their way', [ball([0, 0, 0], 0.30 * NM, skin('#e69a34', 0.22, glow=0.12)), ball([0.42 * NM, 0.05 * NM, -0.05 * NM], 0.36 * NM, skin('#cf2418', 0.22, glow=0.08)), ball([-0.24 * NM, 0.36 * NM, -0.05 * NM], 0.36 * NM, skin('#cf2418', 0.22, glow=0.08))], o, moves='{ stray: 1.1e-9, rock: { by: 50, about: [0, 0, 1] } }'))
    y0, z0 = fronts[3]
    PIN = np.array([1.0, y0, z0])
    words = [word('Layers of atoms', [-12 * NM, -20 * NM, 6 * NM], 3e-8, 1.3e-7)]
    ev = ['{ source: block:matter/source/structure-of-haematite, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/structure-of-haematite, sure: example }']
    note = '''A piece of the rim of the crystal, 76 millionths of a millimetre wide. The crystal grows layer by layer. A layer is a sheet of oxygen
with the iron that belongs to it, and is 0.23 millionths of a millimetre high. Here five to seven of them end together at each stair,
and fine lines show where single ones end. Small islands with three corners are the start of the next layer. Bits of iron and oxygen
wander over the stairs until they find a place. From close by one sees the single atoms.

How high a layer is and how far apart its atoms are follows from the measured cell. Where the stairs run is arranged by eye.'''
    return spec('block:matter/brick/edge', 'The rim of the crystal, where it grows', note, 5e-8, ('#12070a', '#8a4a40'), pieces, words, ev, ('block:matter/brick/lattice', list(PIN * NM)))
