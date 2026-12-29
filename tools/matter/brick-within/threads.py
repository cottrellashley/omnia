import random, math, sys
from lib import *
import geo, numpy as np
UM = 1e-6
BEAD = 6.4
def make():
    rnd = random.Random(21)
    pieces = []
    pieces.append(piece('the drop of glass', [ball([0, 0, 0], BEAD * UM, skin('#ffc268', 0.05, clear=0.90, look='rimmed'))]))
    needles = {2.2: [], 3.2: [], 4.4: [], 5.6: []}
    n = 0
    while n < 300:
        L = rnd.choice([2.2, 2.2, 3.2, 3.2, 3.2, 4.4, 4.4, 5.6])
        c = np.array([rnd.uniform(-1, 1) for _ in range(3)])
        if np.linalg.norm(c) > 1: continue
        c = c * BEAD * 0.88
        d = geo.unit([rnd.gauss(0, 1) for _ in range(3)])
        a, b = c - d * L / 2, c + d * L / 2
        if max(np.linalg.norm(a), np.linalg.norm(b)) > BEAD * 0.92: continue
        # nothing may stand across the crystal in the middle, for the eye that comes from the south
        t = np.clip(-np.dot(a, d), 0, L); near = a + d * t
        if np.linalg.norm(near) < 1.05: continue
        v = np.array([0, -0.707, 0.707])
        ahead = False
        for q in np.linspace(0, 1, 24):
            p = a + (b - a) * q; h = np.dot(p, v); off = np.linalg.norm(p - h * v)
            if h > 0 and off < 1.05 + 0.30 * h: ahead = True
        if ahead: continue
        ax, by = z_to(d.tolist()); needles[L].append(place(c * UM, ax, by, rnd.uniform(0.8, 1.15))); n += 1
    white = ['#fff3df', '#ffe9c8', '#fdf6ea', '#ffe2b4']
    for k, (L, ps) in enumerate(needles.items()):
        r = [0.036, 0.044, 0.052, 0.062][k]
        pieces.append(piece(f'needles {L} long', [rod([0, 0, -L / 2 * UM], [0, 0, L / 2 * UM], r * UM, skin(white[k], 0.08, clear=0.42), 0.6 * r * UM)], ps, way='makes way'))
    from bubble import plate
    red = skin('#c8281a', 0.14, look='ruddy', wide=0.45 * UM)
    pieces.append(piece('the crystal in the middle', [plate(0.45 * UM, 0.20 * UM, skin('#c8281a', 0.14, look='ruddy', wide=0.2 * UM))]))
    o = []; at = []
    while len(o) < 34:
        c = np.array([rnd.uniform(-1, 1) for _ in range(3)]) * BEAD * 0.86
        if np.linalg.norm(c) > BEAD * 0.84 or np.linalg.norm(c) < 1.5: continue
        if any(np.linalg.norm(c - q) < 1.5 for q in at): continue
        h = np.dot(c, [0, -0.707, 0.707]); off = np.linalg.norm(c - h * np.array([0, -0.707, 0.707]))
        if off < 1.15 + max(0, 0.4 * h): continue
        at.append(c); r = rnd.choice([0.22, 0.3, 0.3, 0.42, 0.52, 0.62])
        R = geo.turn([rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)], rnd.uniform(0, 180)); a, b = geo.about(R)
        o.append(place(c * UM, a, b, r))
    pieces.append(piece('red crystals', [plate(UM, 0.30 * UM, red)], o, moves='{ rock: { by: 4 } }', way='makes way'))
    o = []
    for _ in range(9):
        c = geo.unit([rnd.gauss(0, 1) for _ in range(3)]) * rnd.uniform(2.5, 5.2); o.append(place(c * UM, size=rnd.uniform(0.12, 0.34)))
    pieces.append(piece('small bubbles', [ball([0, 0, 0], UM, skin('#fff0d0', 0.05, clear=0.93, look='rimmed'))], o, moves='{ stray: 1.2e-7 }'))
    words = [word('Mullite', [2.6 * UM, -2.0 * UM, 2.4 * UM], 4e-6, 2.4e-5), word('Haematite', [0, -0.5 * UM, 0.5 * UM], 1.6e-6, 1.2e-5)]
    ev = ['{ source: block:matter/source/clay-brick-in-layers, sure: example, facts: [pieces] }',
          '{ source: block:matter/source/red-plates-in-old-glaze, sure: example }']
    note = '''A drop of the glass from the wall of the bubble, 13 thousandths of a millimetre wide. It is as clear as honey, and in it hangs a felt of
straight needles. They are mullite, which grew out of the melted clay, and they are what makes a brick strong. Between them float
small plates of haematite, deep red. The one in the middle is where the way goes on.

That mullite grows as needles in the pockets of glass of a brick is told in the source, and most of those were half a thousandth of a
millimetre long. These are longer, as they get where there is much glass. How many there are and how they lie is arranged by eye.'''
    return spec('block:matter/brick/threads', 'Needles in a drop of glass', note, 8e-6, ('#241006', '#b8773f', 1.3e-5), pieces, words, ev, ('block:matter/brick/haematite', [0, 0, 0]))
