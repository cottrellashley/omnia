from frame import *
from zircon import TRACK, HONEY
from scar import ACROSS
import random
R = 2.5e-9; a = 6.607e-10; c = 5.982e-10
def make():
    rnd = random.Random(8)
    u, v = .1839, .1797
    ZR = [(0, .75, .125), (0, .25, .875), (.5, .25, .625), (.5, .75, .375)]
    SI = [((0, .25, .375), 0), ((0, .75, .625), 1), ((.5, .75, .875), 0), ((.5, .25, .125), 1)]
    mid = ZR[0]
    def at(p, i, j, k): return [(p[0] + i - mid[0])*a, (p[1] + j - mid[1])*a, (p[2] + k - mid[2])*c]
    half = [1.46e-9, 0, 1.56e-9]; low = -1.22e-9
    def top(x): return .22e-9 if x > -.36e-9 else -.46e-9
    def inside(p, m=0): return abs(p[0]) <= half[0] + m and low - m <= p[1] <= top(p[0]) + m and abs(p[2]) <= half[2] + m
    def hurt(p):  # how far into the track, in nanometres
        d = -dot(p, ACROSS)*1e9 - .80
        return d + .28*math.sin(p[1]*9e9 + 1) + .2*math.sin(p[2]*7e9)
    zr, tet = [], [[], []]
    bonds = []
    N = 6
    for i in range(-N, N + 1):
        for j in range(-N, N + 1):
            for k in range(-N, N + 1):
                for p in ZR:
                    q = at(p, i, j, k)
                    if norm(q) < 1e-13: continue
                    if inside(q): zr.append(q)
                for p, sort in SI:
                    q = at(p, i, j, k)
                    if inside(q, .02e-9): tet[sort].append(q)
    def frayed(q):
        h = hurt(q)
        if h < 0: return q, 0, True
        k = min(1, h/.8)
        if rnd.random() < .5*k*k: return q, k, False
        return [x + rnd.gauss(0, 1)*.075e-9*k for x in q], k, True
    out_zr = [frayed(q) for q in zr]; 
    pz = [place(out(q)) for q, k, keep in out_zr if keep]
    ox = [[(0, -u*a, -v*c), (0, u*a, -v*c), (-u*a, 0, v*c), (u*a, 0, v*c)], [(0, -u*a, v*c), (0, u*a, v*c), (-u*a, 0, -v*c), (u*a, 0, -v*c)]]
    pieces = []
    for sort in (0, 1):
        pl = []
        for q in tet[sort]:
            q, k, keep = frayed(q)
            if not keep: continue
            M = [X, Y, Z]
            if k > 0:
                axis = unit([rnd.gauss(0, 1) for _ in range(3)]); deg = rnd.uniform(0, 75)*k
                M = [rot(axis, deg, m) for m in M]
            pl.append(placed(out(q), *axis_angle(M)))
        pieces.append(piece(f'silicon with its four oxygens {sort + 1}', [solid([mul(o, .97) for o in ox[sort]], skin('#e0a03c', .10, look='gemmed'))] + [ball(o, .047e-9, skin('#d2321e', .20, glow=.03)) for o in ox[sort]], pl, moves='{ stray: 4e-12, rock: { by: 2.5 } }'))
    pieces.append(piece('zirconium', [ball([0, 0, 0], .078e-9, skin('#8fb4d6', .16, glow=.02))], pz, moves='{ stray: 4e-12 }'))
    ur = [ball([0, 0, 0], .115e-9, skin('#4fd35a', .18, glow=.42)), ball([0, 0, 0], .21e-9, skin('#58ff6a', .5, clear=.999, glow=.30, look='luminous'))]
    pieces.append(piece('uranium in the place of one zirconium', ur, [place([0, 0, 0])], moves='{ stray: 7e-12, swell: 0.03 }'))
    # its eight oxygens
    near = []
    for i in range(-1, 2):
        for j in range(-2, 2):
            for k in range(-1, 2):
                for p, sort in SI:
                    q = at(p, i, j, k)
                    for o in ox[sort]:
                        w = add(q, o)
                        if norm(w) < 2.5e-10: near.append(w)
    print('oxygens round uranium', len(near), [round(norm(w)*1e12, 1) for w in near])
    pieces.append(piece('what holds it', [rod(out(mul(unit(w), .10e-9)), out(mul(w, .86)), .012e-9, skin('#b9f0a0', .3, glow=.25)) for w in near]))
    many = len(pz) + 5*sum(len(p) for p in tet)
    print('atoms about', many)
    note = f'''A block of the crystal, atom by atom, cut in two steps. Each golden pyramid is one atom of silicon in the middle of its four oxygens (red), and blue
balls are zirconium. In the middle an atom of uranium (green) sits in the place of a zirconium, and eight oxygens hold it. One side
of the block is frayed: there the track begins.

The places and the distances are as measured. The atoms are drawn small, so that one can look in between, and their colours are made
up. That the atom of uranium takes the place of a zirconium is known. Its neighbours make a little room for it, which is not drawn.
How the atoms lie in the track was made by chance.'''
    blue = min((q for q in zr if q[1] > -.05e-9 and q[0] > .3e-9), key=lambda q: abs(q[2] - .9e-9))
    words = [word('"Uranium"', [0, 0, .02e-9], .8e-9, 4.4e-9), word('"Zirconium"', out(blue), 1.2e-9, 4.4e-9)]
    ev = ['{ source: block:matter/source/zircon-structure, sure: measured, facts: [pieces] }', '{ source: block:matter/source/zircon-structure, sure: example }']
    return spec('block:matter/rock/frame', '"One atom of uranium in its cage"', note, R, ('#110c08', '#6f5832'), pieces, words, ev, ('block:matter/rock/uranium', [0, 0, 0]))
