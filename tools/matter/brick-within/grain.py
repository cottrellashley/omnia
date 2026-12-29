import random, math, sys
from lib import *
import geo, numpy as np
MM = 1e-3
PIN = np.array([2.053, 0.847, 5.86])            # where the grain lies in the block, in mm
BUBBLE = [0.255, -0.385, -0.352]                 # where the bubble lies, in mm
TOP, FRONT = 0.040, 0.075
def on(x, down, out=0.0):
    n = geo.unit([0.03, -0.78, 0.625]); a = np.array([0, -0.625, -0.78]); a = geo.unit(a)
    return n * (FRONT + out) + np.array([x, 0, 0]) + a * down
def make():
    rnd = random.Random(12)
    R = geo.turn([0, 0, 1], 14) @ geo.turn([0, 1, 0], -9)
    grain = geo.pebble(rnd, 30, [0.455, 0.345, 0.325], 0.045, R)
    hole = [(n, d + 0.026 + 0.016 * rnd.random()) for n, d in grain]
    body = [([0, 0, 1], TOP), ([0.03, -0.78, 0.625], FRONT), ([-1, -0.10, 0.06], 0.80), ([1, -0.06, 0.10], 0.79), ([0.08, 1, 0.03], 0.60),
            ([0.05, 0.16, -1], 0.56), ([-0.75, -0.42, -0.50], 0.86), ([0.70, -0.40, -0.60], 0.90), ([-0.70, 0.72, 0.02], 0.86), ([0.76, 0.65, -0.05], 0.88), ([0.02, -0.82, -0.57], 0.74)]
    red = skin('#9e6e5c', 0.9, look='kiln', wide=1e-3)
    parts = geo.shell(hole, body, 0.0015)
    pieces = [piece('the red ground', [solid([(c + PIN) * MM for c in p], red) for p in parts], [f'{{ at: {vec6(-PIN * MM)} }}'])]
    glass = skin('#a85a3a', 0.06, clear=0.1, look='crazed')
    pieces.append(piece('the grain', [solid([c * MM for c in geo.corners(grain)], glass)]))
    # small bridges of glass across the gap, a little under the cut face
    o = []
    amber = skin('#b8621c', 0.10, glow=0.06)
    n0 = geo.unit([0.03, -0.78, 0.625])
    def edge(d):
        r = min(e / np.dot(n, d) for n, e in grain if np.dot(n, d) > 1e-6); q = min(e / np.dot(n, d) for n, e in hole if np.dot(n, d) > 1e-6)
        return d * (r - 0.006), d * (q + 0.006)
    ax = np.array([1.0, 0, 0]); ay = np.cross(n0, ax); ay = geo.unit(ay)
    for ang, thick in [(-168, 0.016), (-141, 0.024), (-118, 0.013), (-81, 0.020), (-47, 0.015), (-22, 0.022), (6, 0.014)]:
        t = math.radians(ang); d = geo.unit(ax * math.cos(t) + ay * math.sin(t) + n0 * 0.07)
        a, b = edge(d); m = (a + b) / 2
        o.append(rod(a * MM, m * MM, thick * MM, amber, 0.55 * thick * MM)); o.append(rod(m * MM, b * MM, 0.55 * thick * MM, amber, thick * MM))
    pieces.append(piece('bridges of glass', o))
    # smaller sand
    o = []
    for (x, y, z), r in [(on(-0.56, -0.02), 0.080), (on(-0.10, 0.50), 0.060), ((0.60, 0.26, 0.035), 0.090), ((-0.52, 0.28, 0.03), 0.070), ((0.18, 0.46, 0.035), 0.060), (on(-0.63, 0.30), 0.045), (on(0.62, 0.02), 0.055), (on(0.47, 0.56), 0.050), (on(-0.33, 0.62), 0.035)]:
        w = rnd.choice(['#a85a3a', '#9c4e30', '#b56a44'])
        half = [r * rnd.uniform(0.85, 1.25), r * rnd.uniform(0.8, 1.05), r * rnd.uniform(0.75, 1.0)]
        p = geo.pebble(rnd, 16, half, 0.10, geo.turn([rnd.random(), rnd.random(), 1], rnd.uniform(0, 180)))
        o.append(solid([(c + np.array([x, y, z])) * MM for c in geo.corners(p)], skin(w, 0.10, look='crazed')))
    pieces.append(piece('smaller sand', o))
    # a flake of mica that has turned gold, in a few leaves
    o = []
    for k in range(6):
        r = 0.165 - 0.016 * k; t = 0.0040
        ring = [[r * (1 + 0.10 * math.sin(2.3 * j + k)) * math.cos(math.radians(60 * j + 7 * k)), r * 0.86 * math.sin(math.radians(60 * j + 7 * k)), z] for j in range(6) for z in (k * 3.0 * t, k * 3.0 * t + t)]
        o.append(solid([np.array(c) * MM for c in ring], skin(mix('#c8862c', '#e8b650', k / 5), 0.22, look='flaky', wide=6e-5)))
    ax, by = geo.about(geo.turn([0, 0, 1], -25) @ geo.turn([1, 0, 0], 20) @ geo.turn([0, 1, 0], -24))
    pieces.append(piece('mica that has turned to gold', o, [place(on(-0.45, 0.40, 0.012) * MM, ax, by)], moves='{ rock: { by: 1.5 } }'))
    # golden dust, as small flakes of the same
    o = []
    for x, y, z, r in [(-0.78, -0.42, 0.22, 0.017), (-0.52, -0.72, 0.10, 0.012), (0.10, -0.86, -0.02, 0.014), (0.66, -0.66, 0.12, 0.018), (0.86, -0.20, 0.30, 0.012), (0.48, 0.34, 0.52, 0.015), (-0.30, 0.30, 0.62, 0.012), (-0.86, 0.10, 0.34, 0.014), (0.90, 0.30, 0.10, 0.013), (-0.70, -0.30, -0.48, 0.013), (0.36, -0.90, -0.40, 0.016)]:
        a, b = geo.about(geo.turn([rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)], rnd.uniform(20, 170))); o.append(place(np.array([x, y, z]) * MM, a, b, r))
    leaf = [[MM * math.cos(math.radians(60 * j)), 0.8 * MM * math.sin(math.radians(60 * j)), z * MM] for j in range(6) for z in (-0.05, 0.05)]
    pieces.append(piece('golden dust', [solid(leaf, skin('#e0a640', 0.20, look='flaky', wide=6e-4))], o, moves='{ stray: 4e-5, rock: { by: 80 } }'))
    # a drop of iron
    p = geo.pebble(rnd, 20, [0.072, 0.060, 0.062], 0.08)
    pieces.append(piece('a drop of iron', [solid([(c + on(0.60, 0.33, -0.005)) * MM for c in geo.corners(p)], skin('#2a1c18', 0.28, look='rusted', wide=1e-3))]))
    words = [word('Quartz', [0.0, -0.30 * MM, 0.16 * MM], 5e-4, 3e-3), word('Mica', on(-0.45, 0.40, 0.06) * MM, 5e-4, 3e-3), word('Iron', on(0.60, 0.33, 0.06) * MM, 5e-4, 3e-3)]
    ev = ['{ source: block:matter/source/quartz-as-a-kiln-cools, sure: example, facts: [pieces] }',
          '{ source: block:matter/source/fired-clay-up-close, sure: example }']
    note = '''A grain of quartz in a brick, 0.9 mm long, in a piece of the baked clay round it. The piece is cut away in front, and above it ends
at the face of the brick. As the kiln cooled, the quartz shrank more than the clay. So curved cracks run through it, and a gap runs
round it, with a few bridges of glass across. Beside it lie smaller sand, a flake of mica that has turned to gold and a drop of iron.
Round holes show where gas has blown, and golden dust drifts by.

That quartz comes under a pull as it cools, enough to crack it and to part it from what holds it, is told in the first source below.
That melting clay gets round holes and holds flat mica is told in the other. How everything lies is arranged by eye, and the gap is
drawn wider than it is, so that it can be seen. The clay goes on in the pattern of the block.'''
    return spec('block:matter/brick/grain', 'A grain of sand in the brick', note, 1.2e-3, ('#170c08', '#8a5a45'), pieces, words, ev, ('block:matter/brick/bubble', [x * MM for x in BUBBLE]))
