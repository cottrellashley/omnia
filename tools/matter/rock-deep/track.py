from frame import *
from zircon import A, PIN, TRACK, HONEY
import random
R = 7.4e-6
def make():
    rnd = random.Random(11)
    x0, z0 = PIN[0], PIN[2]
    hx, hz, deep, top = 4.9e-6, 4.7e-6, 4.6e-6, .22e-6
    b = []
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y in (-deep, top):
                k = 1 if y > 0 else .9
                b.append([x0 + sx*hx*k, y, z0 + sz*hz*k])
    # one of its corners has broken off
    b = [p for p in b if not (p[0] < x0 and p[2] > z0 and p[1] > 0)]
    b += [[x0 - hx, top, z0 + hz - 2.4e-6], [x0 - hx + 1.9e-6, top, z0 + hz], [x0 - hx*.97, top - 2.6e-6, z0 + hz*.97]]
    at = mul(out(PIN), -1)
    pieces = [piece('a piece of the crystal', [solid(b, skin(HONEY, .22, glow=.07, look='tracked', wide=A))], [crystal_place(at)])]
    # the track in the middle, and two others at the same side
    pl = []
    for p, w in [((0, 0), (TRACK[0], TRACK[2]))]:
        ax, ang = turned_to([w[0], 0, w[1]]); pl.append(placed(out([p[0]*1e-6, top + 4e-9, p[1]*1e-6]), ax, ang, 1 if p == (0, 0) else .72))
    pieces.append(piece('the track', [rod([0, 0, (-5.5 + .5*k)*1e-6], [0, 0, (-5 + .5*k)*1e-6], 4e-9, skin('#ffe2a4', .4, glow=2.2, look='raced', wide=5.5e-6)) for k in range(22)] + [rod([0, 0, -5.5e-6], [0, 0, 5.5e-6], 12e-9, skin('#ffb648', .4, clear=.82, glow=1.3, look='raced', wide=5.5e-6))], pl))
    for k, (c, l) in enumerate((('#e9b45c', 'gemmed'), ('#a86a22', 'gemmed'))):
        st = ragged_stone(rnd, .26e-6, (1.2, .5, .9), 9)
        pieces.append(piece(f'chips {k + 1}', [solid(st, skin(c, .15, look=l))], copies=[f'crowd: {{ count: 16, box: [1.4e-5, 1.4e-5, 1.4e-5], apart: 1.6e-6, free: 6.4e-6, seed: {k + 8} }}'], moves='{ stray: 3.0e-7, rock: { by: 40 } }', way='makes way'))
    note = '''A piece out of the cut, 10 micrometres wide, with five or six bands of growth. A track runs through them. Here an atom of uranium
burst into two halves, which flew apart and tore a straight line of disorder through the crystal. It is 11 micrometres long and
only some 8 nanometres wide. On each beat it is drawn anew, as it was made: from its middle to both ends. Other tracks lie in the
depth. One was widened with hot lye to a sharp channel, as people do to count them.

The length lies within what was measured in such crystals, from 10 to 25 micrometres, and the width too: 5 nanometres in zircon, and
up to 9 in apatite. A line that is finer than the picture can show is drawn as wide as one point of it. Where the
tracks and the bands lie, and how clear the crystal is, was arranged by eye.'''
    words = [word('"The track"', out([-2.6e-6, .3e-6, -1.8e-6]), 2.5e-6, 1.7e-5), word('"Widened with hot lye"', out([2.3e-6, .3e-6, .3e-6]), 4e-6, 1.6e-5)]
    ev = ['{ source: block:matter/source/tracks-not-etched, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/tracks-in-zircon, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/etching-of-zircon, sure: example, facts: [pieces] }', '{ source: block:matter/source/tracks-not-etched, sure: example }']
    return spec('block:matter/rock/track', '"The track of an atom that burst"', note, R, ('#1a1006', '#96692c'), pieces, words, ev, ('block:matter/rock/scar', out([0, top, 0])))
