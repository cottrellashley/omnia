from frame import *
import random
A = 17e-6; L = 45e-6; ZB = L - A*0.6712/0.7413
PIN = [0, 0, 32.5e-6]
TRACK = [0.8192, 0, 0.5736]
HONEY = '#d68a26'
def make():
    rnd = random.Random(5)
    s = skin(HONEY, .3, glow=.05, look='zoned', wide=A)
    def half(k, h):  # a coat: the crystal k times as large, cut off at a height of h
        q = [[x*A*k, y, z*ZB*k] for x in (-1, 1) for z in (-1, 1) for y in (h, -A*k)]
        lean = L*k - h*0.6712/0.7413 if h else L*k
        # the point is cut off at the height h too: its edge there runs level
        return q + ([[0, 0, z*L*k] for z in (-1, 1)] + [[x*h, h, z*(L*k - h*0.6712/0.7413)] for x in (-1, 1) for z in (-1, 1)] if h else [[0, 0, z*L*k] for z in (-1, 1)])
    z1 = 3e-6
    upper = [[0, 0, -L]] + [[x*A, 0, -ZB] for x in (-1, 1)] + [[x*A, A, -ZB] for x in (-1, 1)] + [[x*A, 0, -z1] for x in (-1, 1)] + [[x*A, A, -z1 - A*.8] for x in (-1, 1)]
    coats = [(1, 0), (.60, 1.5e-6), (.505, 3.0e-6), (.42, 4.5e-6)]
    pieces = [piece('the crystal cut open', [solid(half(k, h), s) for k, h in coats] + [solid([[p[0]*1.0004, p[1] + (0 if p[1] else 2e-8), p[2]] for p in upper], skin('#e39a30', .07, clear=.70, glow=.02))], [crystal_place()])]
    pieces.append(piece('the older heart', [egg([.6e-6, 3.2e-6, -7.5e-6], [.2e-6, 3.4e-6, 11.5e-6], 5.3e-6, skin('#cc3f12', .12, glow=.03, look='zoned', wide=A))], [crystal_place()]))
    # drops of the melt, and a needle
    drops = [([13.4, .3, 12.5], 1.5, 1.25), ([-13.2, .2, -6.5], 1.35, 1.2), ([5.6, .3, 31.0], 1.1, 1.1), ([-12.2, .2, 20.5], 1.2, 1.3), ([-13.6, .3, 9.5], .8, 1.15), ([12.8, .2, -4.2], .9, 1)]
    f = []
    for (p, r, long) in drops:
        p = [v*1e-6 for v in p]; r *= 1e-6; d = unit([rnd.uniform(-.4, .4), 0, 1])
        f.append(egg(sub(p, mul(d, r*long)), add(p, mul(d, r*long)), r, skin('#8c2210', .08, glow=.02, look='zoned', wide=A)))
    pieces.append(piece('drops of the melt that it grew in', f, [crystal_place()]))
    d = unit([-.30, 0, .95]); side = unit([d[2], 0, -d[0]]); up = [0, 1, 0]
    c = [12.6e-6, .4e-6, 1.5e-6]; r = .85e-6; h = 8.5e-6; cs = []
    for k in range(6):
        t = math.radians(60*k); o = add(mul(side, r*math.cos(t)), mul(up, r*math.sin(t)))
        cs += [add(add(c, o), mul(d, h)), add(add(c, o), mul(d, -h))]
    cs += [add(c, mul(d, h + 1.1e-6)), add(c, mul(d, -h - 1.1e-6))]
    pieces.append(piece('a needle of apatite', [solid(cs, skin('#9cc7bd', .10))], [crystal_place()]))
    # tracks
    spots = [(PIN, TRACK)]
    more = [((-3.4, 34.2), (.62, -.78)), ((-13.4, 14), (.35, .94)), ((13.2, 21), (-.35, .94)), ((-13.2, -2), (-.22, .97)), ((8.6, 28), (.75, -.66)), ((-8.8, 27.5), (.92, .39)), ((-13.6, 4), (.42, -.9)), ((2.2, 37.6), (-.8, .6)), ((-13, 21), (.3, -.95)), ((13.4, 4), (.2, .98))]
    for (x, z), (a, b) in more: spots.append(([x*1e-6, 0, z*1e-6], [a, 0, b]))
    pl = []
    for p, w in spots:
        ax, ang = turned_to(w); pl.append(placed(out(add(p, [0, .05e-6, 0])), ax, ang))
    pieces.append(piece('tracks of atoms that have burst', [rod([0, 0, (-5.5 + 11*k/8)*1e-6], [0, 0, (-5.5 + 11*(k + 1)/8)*1e-6], .07e-6, skin('#ffe0a0', .4, glow=1.5, look='raced', wide=5.5e-6)) for k in range(8)], pl))
    # the red stone that it lies in
    reds = ['#8e1218', '#a01a1c', '#7c0f1a']
    nest = [([6, -25, -31], 12, 0), ([-9, -27, -12], 13, 1), ([9, -29, 7], 14, 2), ([-6, -27, 25], 12.5, 0), ([17, -20, -14], 9.5, 1), ([20, -19, 16], 10.5, 0), ([15, -17, 33], 8, 2), ([-18, -21, 9], 7.5, 0), ([-17, -20, -24], 7, 2), ([24, -8, -7], 8, 1), ([23.5, -9, 15], 9, 0), ([21, -12, -27], 8, 2)]
    for i, (p, r, c) in enumerate(nest):
        st = ragged_stone(rnd, r*1e-6, (1.05, .85, 1.1), 13)
        pieces.append(piece(f'red stone {i + 1}', [solid(st, skin(reds[c], .12, look='gemmed'))], [placed(out(mul(p, 1e-6)), *TURN)]))
    for k in range(3):
        st = ragged_stone(rnd, 1.5e-6, (1.2, .6, .9), 9)
        pieces.append(piece(f'chips of the red stone {k + 1}', [solid(st, skin(reds[k], .12, look='gemmed'))], copies=[f'crowd: {{ count: 14, box: [1.16e-4, 1.16e-4, 1.16e-4], apart: 1.3e-5, free: 4.4e-5, seed: {k + 3} }}'], moves='{ stray: 2.0e-6, rock: { by: 40 } }', way='makes way'))
    note = '''One crystal of zircon, 90 micrometres long and 34 thick, with four sides and a point at each end. It is cut open, and one end is left
whole and clear. One sees how it grew: coat on coat, with a fine line of light at the end of each band, as they show when such a
crystal is lit with a beam of electrons. In the middle lies an older heart, which was worn round before the rest grew on it. The
crystal holds drops of the melt that it grew in, a needle of apatite, and the tracks of uranium atoms that have burst. Round it is
the red garnet that it lies in. On each beat every track is made anew.

The oldest piece of the Earth that anybody has found is such a crystal, from the Jack Hills in Australia: 4,374 million years old.
This is not that one. Crystals of this length are common, and so are the bands, the drops, the needles and an older heart. The angles of its sides follow from its
frame of atoms. How the bands, the coats, the drops and the tracks lie was arranged by eye. The tracks are drawn some 17 times too
wide, because nobody could see them otherwise, and the colours are made up.'''
    words = [word('"An older heart"', out([.4e-6, 7.5e-6, 2e-6]), 3.5e-5, 1.3e-4), word('"The end of one coat"', out([.6*A, 1.5e-6, 9e-6]), 3.5e-5, 1.3e-4), word('"A drop of the melt"', out([-12.2e-6, 1.2e-6, 20.5e-6]), 2.5e-5, 1.0e-4), word('"Garnet"', out([-17e-6, -26e-6, 7e-6]), 5e-5, 1.4e-4)]
    ev = ['{ source: block:matter/source/oldest-zircon, sure: measured, facts: [names] }', '{ source: block:matter/source/zircon-structure, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/zircons-of-jack-hills, sure: example, facts: [pieces] }', '{ source: block:matter/source/what-zircons-hold, sure: measured, facts: [pieces] }', '{ source: block:matter/source/heart-of-a-zircon, sure: example, facts: [pieces] }', '{ source: block:matter/source/what-zircons-hold, sure: example }']
    return spec('block:matter/rock/zircon', '"Zircon, the oldest crystal of the Earth"', note, 6e-5, ('#170706', '#7c3322'), pieces, words, ev, ('block:matter/rock/track', out(PIN)))
