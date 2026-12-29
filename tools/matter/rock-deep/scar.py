from frame import *
from zircon import TRACK, HONEY
import random
R = 5e-8; CELL = 6.607e-10
ACROSS = [-TRACK[2], 0, TRACK[0]]
WALL = mul(ACROSS, 4.8e-9)
def make():
    rnd = random.Random(3)
    s = skin(HONEY, .24, look='scarred', wide=CELL); n = 1e-9
    def box(x0, x1, y0, y1, z0, z1): return [[x*n, y*n, z*n] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    hx, hz, deep = 27, 32, 19
    solids = [solid(box(-hx, hx, -deep, 0, -hz, hz), s), solid(box(10, hx, 0, 3.3, -hz, -4), s), solid(box(17.5, hx, 3.3, 6.6, -hz, -17), s)]
    pieces = [piece('the crystal', solids, [crystal_place()])]
    t = 34.5e-9
    pieces.append(piece('the track', [rod(mul(TRACK, -t), mul(TRACK, t), 4e-9, s)], [crystal_place()]))
    balls, pts, tries = [], [], 0
    while len(pts) < 17 and tries < 9000:
        tries += 1
        f = rnd.random()
        if f < .62: p = [rnd.uniform(-hx + 3, hx - 3), 0, rnd.uniform(-hz + 3, hz - 3)]
        elif f < .86: p = [-hx, rnd.uniform(-deep + 3, -4), rnd.uniform(-hz + 3, hz - 3)]
        else: p = [rnd.uniform(-hx + 3, hx - 3), rnd.uniform(-deep + 3, -4), hz]
        if p[1] == 0 and p[0] > 7 and p[2] < -1: continue
        al = p[0]*TRACK[0] + p[2]*TRACK[2]; off = norm(sub(p, mul(TRACK, al)))
        if off < 9 or any(norm(sub(p, q)) < 9.5 for q in pts): continue
        pts.append(p)
    pts += [[14, 3.3, -10], [22, 6.6, -26]]
    for p in pts:
        r = rnd.uniform(2.2, 2.7); balls.append(placed(out([p[0]*n, (p[1] - .7)*n, p[2]*n]), *TURN, r/2.5))
    pieces.append(piece('small round scars', [ball([0, 0, 0], 2.5e-9, s)], balls))
    for k in range(2):
        st = ragged_stone(rnd, .9e-9, (1.2, .7, .9), 9)
        pieces.append(piece(f'chips {k + 1}', [solid(st, skin(('#e09a30', '#b8501a')[k], .15, look='gemmed'))], copies=[f'crowd: {{ count: 14, box: [9.6e-8, 9.6e-8, 9.6e-8], apart: 1.2e-8, free: 4.6e-8, seed: {k + 5} }}'], moves='{ stray: 1.8e-9, rock: { by: 40 } }', way='makes way'))
    note = '''The track from close by: a tube of disorder, 8 nanometres wide, through a crystal whose atoms stand in perfect rows. From afar
each fine line stands for one row or for some of them. From close by each bead is one place in the frame. Far more common are small round scars, some 5 nanometres wide. Each is where an atom of uranium shot
out a small nucleus and jumped back.

The rows are as far apart as was measured. A scar is as large as a ball of the 5,000 atoms that one such jump upsets. How the
scars lie and how many there are was arranged by eye. In the oldest crystals they lie closer, and run into each other.'''
    words = [word('"The track"', out(add(mul(TRACK, 19e-9), [0, 4.5e-9, 0])), 2.4e-8, 1.1e-7), word('"Here an atom jumped back"', out(next([p[0]*n, 2e-9, p[2]*n] for p in pts if p[1] == 0 and p[0] < 0 and p[2] > 0)), 2.4e-8, 1.1e-7)]
    ev = ['{ source: block:matter/source/scars-in-zircon, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/tracks-in-zircon, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/zircon-structure, sure: measured, facts: [pieces] }', '{ source: block:matter/source/scars-in-zircon, sure: example }']
    return spec('block:matter/rock/scar', '"The scar that it left"', note, R, ('#160d08', '#8a5a2c'), pieces, words, ev, ('block:matter/rock/frame', out(WALL)))
