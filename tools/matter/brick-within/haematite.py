import random, math, sys
from lib import *
import geo, numpy as np
UM = 1e-6
A, C = 5.038, 13.772                                  # the cell of haematite, in ångströms
def slope(l):                                         # how far a face (1 0 l) leans from the flat one, in degrees
    return math.degrees(math.atan(2 / math.sqrt(3) * C / A / l))
def out(az, deg): a, t = math.radians(az), math.radians(deg); return [math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)]
S4, S2 = slope(4), slope(2)
HALF = 0.095                                          # half as thick, in thousandths of a millimetre
RIM = 0.415
def crystal():
    p = [([0, 0, 1], HALF), ([0, 0, -1], HALF)]
    for k in range(3):
        a = -90 + 120 * k
        # a side that leans little above has one that leans much below it, and the next side is the other way round
        for az, up, z0 in ((a, S4, -0.022), (a + 60, S2, 0.022)):
            n = np.array(out(az, up)); q = np.array([RIM * math.cos(math.radians(az)), RIM * math.sin(math.radians(az)), z0])
            p.append((n, float(np.dot(n, q))))
            low = S2 if up == S4 else S4
            m = np.array(out(az, 180 - low)); p.append((m, float(np.dot(m, q))))
    for k in range(6):
        p.append((out(-60 + 60 * k, 90), 0.462))
    return p
def make():
    rnd = random.Random(4)
    blood = skin('#c4241a', 0.10, look='ruddy', wide=0.17 * UM)
    main = crystal()
    pieces = [piece('the crystal', [solid([c * UM for c in geo.corners(main)], blood)])]
    # steps of growth: each layer has three corners, and lies on the one before
    o = []; z = HALF
    layers = [(0.300, 0.0075), (0.258, 0.0065), (0.222, 0.0080), (0.183, 0.0065), (0.150, 0.0075), (0.116, 0.0065), (0.086, 0.0075), (0.058, 0.0065), (0.033, 0.0070)]
    cx, cy = -0.035, 0.045
    for k, (r, t) in enumerate(layers):
        ring = []
        cut = 0.30
        for j in range(3):
            a0 = math.radians(90 + 120 * j); a1 = math.radians(90 + 120 * (j + 1)); a2 = math.radians(90 + 120 * (j - 1))
            p0 = np.array([math.cos(a0), math.sin(a0)]) * r * 1.30; p1 = np.array([math.cos(a1), math.sin(a1)]) * r * 1.30; p2 = np.array([math.cos(a2), math.sin(a2)]) * r * 1.30
            ring += [p0 + (p2 - p0) * cut * 0.5, p0 + (p1 - p0) * cut * 0.5]
        c = np.array([cx, cy]) * (1 - 0.0 * k)
        lean = t / math.tan(math.radians(S2))
        o.append(solid([np.array([*(c + q), z - 0.004]) * UM for q in ring] + [np.array([*(c + q * (1 - lean / r)), z + t]) * UM for q in ring], skin('#c4241a', 0.10, look='ruddy', wide=0.17 * UM / 9)))
        z += t
    # two smaller hills near the rim
    for (hx, hy), rr in (((0.235, -0.125), 0.060), ((-0.255, -0.165), 0.045)):
        z = HALF
        for k in range(3):
            r = rr * (1 - 0.30 * k); t = 0.006
            ring = [np.array([hx + r * 1.2 * math.cos(math.radians(90 + 120 * j + d)), hy + r * 1.2 * math.sin(math.radians(90 + 120 * j + d))]) for j in range(3) for d in (-14, 14)]
            o.append(solid([np.array([*q, z - 0.004]) * UM for q in ring] + [np.array([*(np.array([hx, hy]) + (q - np.array([hx, hy])) * 0.93), z + t]) * UM for q in ring], skin('#c4241a', 0.10, look='ruddy', wide=0.17 * UM / 9)))
            z += t
    pieces.append(piece('steps of growth', o))
    # needles of mullite. Two end at the crystal, and the others pass behind it.
    def prism(a, b, r, s):
        a, b = np.array(a, float), np.array(b, float); d = geo.unit(b - a); x = geo.unit(np.cross(d, [0.2, 0.5, 0.9])); y = np.cross(d, x)
        ring = [(x * math.cos(t) + y * math.sin(t)) for t in [math.radians(q) for q in (8, 82, 98, 172, 188, 262, 278, 352)]]
        return solid([(a + v * r) * UM for v in ring] + [(b + v * r) * UM for v in ring] + [(a - d * 0.5 * r) * UM, (b + d * 0.5 * r) * UM], s)
    glassy = skin('#ffdcae', 0.05, look='glass', wide=2.2e-7)
    pieces.append(piece('needles that end at it', [prism([-0.385, 0.10, 0.02], [-0.72, 0.42, 0.26], 0.050, glassy), prism([0.36, 0.20, -0.01], [0.70, 0.46, -0.24], 0.043, glassy)]))
    pieces.append(piece('needles behind it', [prism([-0.62, 0.30, -0.42], [0.35, 0.50, -0.50], 0.036, glassy), prism([0.10, 0.30, -0.60], [0.56, -0.10, -0.52], 0.030, glassy), prism([-0.50, -0.05, -0.56], [-0.10, 0.36, -0.60], 0.032, glassy)]))
    from bubble import plate
    o = []
    for at, r in [((-0.52, -0.22, -0.18), 0.075), ((0.55, -0.12, 0.16), 0.060), ((-0.40, 0.46, 0.24), 0.085), ((0.20, 0.52, 0.30), 0.050), ((0.50, 0.42, 0.12), 0.070), ((0.10, -0.40, -0.44), 0.060), ((-0.20, -0.48, -0.30), 0.040), ((0.42, -0.36, -0.30), 0.052)]:
        a, b = geo.about(geo.turn([rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)], rnd.uniform(20, 160))); o.append(place(np.array(at) * UM, a, b, r))
    pieces.append(piece('small crystals', [plate(UM, 0.32 * UM, skin('#c4241a', 0.12, look='ruddy', wide=0.5 * UM))], o, moves='{ stray: 9e-9, rock: { by: 9 } }'))
    pin = [0.0, -(RIM - (HALF + 0.022) / math.tan(math.radians(90 - S4)) ) , HALF]
    q = [c for c in geo.corners(main) if abs(c[2] - HALF) < 1e-6]
    y = min(c[1] for c in q); PIN = np.array([0.03, y, HALF])
    words = [word('Haematite', [0.0, -0.20 * UM, 0.22 * UM], 3e-7, 1.9e-6), word('Mullite', [-0.60 * UM, 0.30 * UM, 0.26 * UM], 3e-7, 1.9e-6)]
    ev = ['{ source: block:matter/source/structure-of-haematite, sure: worked out, facts: [pieces] }',
          '{ source: block:matter/source/plates-of-haematite, sure: example, facts: [pieces] }',
          '{ source: block:matter/source/clay-brick-in-layers, sure: example, facts: [reach] }',
          '{ source: block:matter/source/red-plates-in-old-glaze, sure: example }']
    note = '''One crystal of haematite in the glass, 0.9 thousandths of a millimetre wide and 0.19 thick. Haematite is iron and oxygen, and it is what
makes a brick red. It is blood red where light comes through it, and like polished steel where light glances off. Its flat face grew in
layers with three corners. Two needles of mullite end at it.

How far its slanted sides lean, 38 and 58 degrees, follows from the measured cell. That such crystals grow as six-sided plates, thinner
where there is aluminium about, is told in the sources. How large this one is and how its steps lie is arranged by eye. In a common
brick most of them are smaller, a fifth of a thousandth of a millimetre at most.'''
    return spec('block:matter/brick/haematite', 'The crystal that makes a brick red', note, 7e-7, ('#14060a', '#8c3f38'), pieces, words, ev, ('block:matter/brick/edge', list(PIN * UM)))
