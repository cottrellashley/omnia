import random, math, sys
from lib import *
import geo, numpy as np
U = 5e-5                                      # the radius of the bubble
CUT = geo.unit([0.0, -0.66, 0.75])
END, FAR = np.array([0, -0.20, -0.30]), 1.50   # where the glass ends: the same as in the look `molten`
ROSE = geo.unit([0.06, 0.24, -0.95])
BEAD = geo.unit([-0.10, -0.12, -0.98]) * 0.90
def plate(R, thick, wash, s=0.0):
    """A six-sided plate with slanted sides, flat along z, as wide as 2 R from corner to corner."""
    o = []
    for j in range(6):
        a = math.radians(60 * j)
        up = 0.86 if j % 2 else 0.93
        for z, k in ((thick / 2, 0.84), (thick * 0.08, 1.0), (-thick * 0.08, 1.0), (-thick / 2, 0.84)):
            o.append([R * k * math.cos(a), R * k * math.sin(a), z])
    return solid(o, wash)
def rose(rnd, n, size, axis, foot):
    """Plates that stand round one axis as the leaves of a rose do."""
    ax = geo.unit(axis); e1 = geo.unit(np.cross(ax, [0.3, 0.9, 0.2])); e2 = np.cross(ax, e1)
    o = []
    for k in range(n):
        f = (k + 0.5) / n; t = 2.39996 * k + rnd.uniform(-0.2, 0.2)
        out = e1 * math.cos(t) + e2 * math.sin(t)
        lean = math.radians(84 - 62 * f + rnd.uniform(-7, 7))
        n0 = geo.unit(out * math.sin(lean) + ax * math.cos(lean))
        at = np.array(foot) + ax * size * (0.46 - 0.34 * f) + out * size * (0.10 + 0.44 * f)
        r = size * rnd.uniform(0.38, 0.52)
        x = geo.unit(np.cross(n0, ax) + 0.01); R = np.column_stack([x, np.cross(n0, x), n0]) @ geo.turn([0, 0, 1], rnd.uniform(0, 60))
        a, b = geo.about(R); o.append((at, a, b, r))
    return o
def make():
    rnd = random.Random(5)
    hole = [(n, 1.0) for n in geo.fib(120, 0.4)]
    body = []
    for n in geo.fib(34, 0.9):
        n = geo.unit(n + np.array([rnd.gauss(0, 0.13) for _ in range(3)])); body.append((n, float(np.dot(n, END)) + FAR * rnd.uniform(0.90, 1.0)))
    body.append((CUT, 0.24))
    glass = skin('#e59a3c', 0.05, look='molten', wide=U)
    parts = geo.shell(hole, body, 0.002)
    pieces = [piece('glass round the bubble', [solid([c * U for c in p], glass) for p in parts], way='is cut')]
    red = skin('#c8281a', 0.14, look='ruddy', wide=0.30 * U)
    places = []
    # crystals that stand alone on the wall
    lone = []
    while len(lone) < 64:
        u = geo.unit([rnd.gauss(0, 1) for _ in range(3)])
        if np.dot(u, CUT) > 0.05 or np.dot(u, ROSE) > 0.93 or np.dot(u, geo.unit(BEAD)) > 0.97: continue
        if any(np.dot(u, v) > math.cos(0.15) for v in lone): continue
        lone.append(u)
        lean = math.radians(rnd.choice([12, 25, 50, 70, 80]) + rnd.uniform(-8, 8)); t = rnd.uniform(0, 6.28)
        e1 = geo.unit(np.cross(u, [0.3, 0.8, 0.5])); e2 = np.cross(u, e1)
        n0 = geo.unit(-u * math.cos(lean) + (e1 * math.cos(t) + e2 * math.sin(t)) * math.sin(lean))
        r = rnd.uniform(0.042, 0.092)
        x = geo.unit(np.cross(n0, u) + 0.01); R = np.column_stack([x, np.cross(n0, x), n0]) @ geo.turn([0, 0, 1], rnd.uniform(0, 60))
        a, b = geo.about(R); places.append((u * (1 - 0.55 * r * math.sin(lean) - 0.01), a, b, r))
    for u, size, n in [(ROSE, 0.36, 22), (geo.unit([0.62, 0.45, -0.45]), 0.21, 13), (geo.unit([-0.60, 0.60, -0.30]), 0.24, 14), (geo.unit([-0.62, -0.05, -0.72]), 0.17, 11), (geo.unit([0.25, 0.93, 0.10]), 0.19, 11), (geo.unit([0.70, -0.22, -0.66]), 0.15, 10)]:
        places += rose(rnd, n, size, -u, u * 0.985)
    pieces.append(piece('red crystals', [plate(U, 0.20 * U, red)], [place(at * U, a, b, r) for at, a, b, r in places], moves='{ rock: { by: 2.5 } }'))
    # drops of the same glass, that were too stiff to run
    drop = skin('#ffc268', 0.05, clear=0.90, look='rimmed')
    o = [place(BEAD * U, size=0.128)]                # as wide as the drop that opens there
    while len(o) < 16:
        u = geo.unit([rnd.gauss(0, 1) for _ in range(3)])
        if np.dot(u, CUT) > 0.0 or np.dot(u, ROSE) > 0.90 or np.dot(u, geo.unit(BEAD)) > 0.95: continue
        r = rnd.uniform(0.03, 0.075); o.append(place(u * (1 - 0.6 * r) * U, size=r))
    pieces.append(piece('drops of glass', [ball([0, 0, 0], U, drop)], o))
    words = [word('Glass', [0.0, -0.95 * U, -0.80 * U], 6e-5, 2.6e-4), word('Haematite', list(ROSE * 0.70 * U), 4e-5, 2.6e-4)]
    ev = ['{ source: block:matter/source/fired-clay-up-close, sure: example, facts: [pieces] }',
          '{ source: block:matter/source/clay-brick-in-layers, sure: example, facts: [pieces] }',
          '{ source: block:matter/source/red-plates-in-old-glaze, sure: example }']
    note = '''A bubble in the glass of the fire, 0.1 mm wide, cut open. Where the clay melted it left glass, and gas blew a bubble in that. The glass is
thick below and thin above, and red ground still clings to it outside. Small six-sided plates of haematite sit on its wall, alone
or together like the leaves of a rose. Beside the largest rose lies a drop of glass, where the way goes on.

That melting clay gets round holes, and that crystals of haematite with six sides grow in such glass, is told in the sources. How many
there are, how large, and where they sit is arranged by eye.'''
    return spec('block:matter/brick/bubble', 'A bubble in the glass of the fire', note, 1e-4, ('#1b0d06', '#a8683c'), pieces, words, ev, ('block:matter/brick/threads', list(BEAD * U)))
