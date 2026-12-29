from frame import *
import random
def near_oxygens():
    a, c, u, v = 6.607e-10, 5.982e-10, .1839, .1797
    got = [(0, .3161, .0703), (0, -.3161, .0703), (.3161, 0, -.0703), (-.3161, 0, -.0703)]
    # the four that are nearer lie to the sides, the four others above and below along the long axis
    far = [(0, .1839, -.3203), (0, -.1839, -.3203), (.1839, 0, .3203), (-.1839, 0, .3203)]
    return [out([p[0]*a, p[1]*a, p[2]*c]) for p in got + far]
def uranium():
    f = []
    # radius in pm, number of the shell, dots, colour, glow. Sums: 2, 8, 18, 32, 20, 8 and the four that it has given away.
    shells = [(.43, 1, 250, '#fff6dc', .40), (2.41, 2, 800, '#ffe9b0', .36), (6.4, 3, 2000, '#ffd06a', .34), (15.2, 4, 5600, '#ffb43a', .36), (37, 5, 11000, '#c3dc3c', .50), (80, 6, 9000, '#4fd45e', .56), (150, 7, 2600, '#2fae7a', .50)]
    for i, (r, n, k, col, g) in enumerate(shells):
        f.append(dots(k, [0, 0, 0], skin(col, .5, glow=g), shell=(r*1e-12, n), pixels=1.45, seed=20 + i))
    haze = [(6.4, 90, '#ffb648', 50, .006), (15.2, 120, '#e8a030', 64, .005), (40, 170, '#5aae38', 84, .0045), (82, 170, '#1f8a48', 100, .0032)]
    h = [dots(k, [0, 0, 0], skin(col, .5, glow=g), shell=(r*1e-12, 5), pixels=px, seed=50 + i) for i, (r, k, col, px, g) in enumerate(haze)]
    ox = near_oxygens()
    o = [dots(200, [0, 0, 0], skin('#ffe0cc', .5, glow=.60), shell=(6.9e-12, 1), pixels=1.4, seed=80), dots(2000, [0, 0, 0], skin('#ff6a3c', .5, glow=.48), shell=(4.74e-11, 2), pixels=1.45, seed=81), dots(26, [0, 0, 0], skin('#c8401c', .5, glow=.006), shell=(3.6e-11, 2), pixels=70, seed=82)]
    mist = [ball([0, 0, 0], 1.75e-10, skin('#1f8a3c', .55, clear=.999, glow=.34, look='luminous')), ball([0, 0, 0], .95e-10, skin('#7fae24', .45, clear=.999, glow=.42, look='luminous')), ball([0, 0, 0], .36e-10, skin('#ffa42c', .3, clear=.999, glow=.55, look='luminous'))]
    heart = [dots(40, [0, 0, 0], skin('#ffe9c0', .5, glow=.10), within=1e-14, pixels=6, seed=70), dots(40, [0, 0, 0], skin('#ffc070', .5, glow=.008), within=1e-14, pixels=44, seed=71)]
    pieces = [piece('its electrons', f), piece('a mist where they are most', mist, moves='{ rock: { by: 60 }, swell: 0.03 }'), piece('its core as a point of light', heart), piece('the eight oxygens that hold it', o, [place(w) for w in ox])]
    note = '''One atom of uranium (green and gold), and the eight oxygens that hold it (red). Each dot is a place where an electron may be found,
and a mist lies where they are most. The atom has 92 electrons, in seven shells: 2 close
to the core, then 8, 18, 32, 21, 9 and 2. In the crystal it has given the outermost four to its neighbours.

The oxygens lie where they were measured, 213 and 227 picometres away. How far each shell lies from the core is worked out by rule
for the inner ones, and was calculated by others for the outermost. The
colours are made up: pale and golden within, green outside.'''
    words = [word('"A haze of 92 electrons"', [0, -5e-11, 5e-11], 9e-11, 6.5e-10), word('"The core, far too small to see here"', [0, 0, -4e-12], 1.2e-11, 9e-11)]
    ev = ['{ source: block:matter/source/zircon-structure, sure: measured, facts: [pieces] }', '{ source: block:matter/source/shells-of-uranium, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/shells-by-rule, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/shells-of-uranium, sure: example }']
    return spec('block:matter/rock/uranium', '"An atom of uranium"', note, 3e-10, ('#080c07', '#3a5631'), pieces, words, ev, ('block:matter/rock/uranium-core', [0, 0, 0]))
def core():
    R = 5e-12; f = []
    for i, (r, n, k, col, g) in enumerate([(2.41, 2, 10000, '#a9dc52', .50), (.43, 1, 5200, '#ffc24a', .30), (.16, 1, 3000, '#ffd474', .30), (.06, 1, 2600, '#ffe0a0', .32), (.024, 1, 2200, '#fff0cc', .34), (.0105, 1, 1600, '#ffdcb0', .38)]):
        f.append(dots(k, [0, 0, 0], skin(col, .5, glow=g), shell=(r*1e-12, n), pixels=1.45, seed=30 + i))
    h = [dots(k, [0, 0, 0], skin(col, .5, glow=g), shell=(r*1e-12, 2), pixels=60, seed=60 + i) for i, (r, k, col, g) in enumerate([(2.3, 200, '#6fa03a', .006), (.42, 120, '#e09a30', .0045), (.1, 90, '#f0b050', .005), (.03, 90, '#f0c080', .007)])]
    mist = [ball([0, 0, 0], 4.6e-12, skin('#4f8f2a', .7, clear=.999, glow=.36, look='luminous')), *[ball([0, 0, 0], r*1e-12, skin(col, ro, clear=.999, glow=g, look='luminous')) for r, col, ro, g in [(1.05, '#ff7a14', .5, .42), (.68, '#ff9420', .3, .42), (.42, '#ffb03a', .2, .5), (.17, '#ff8c1a', .3, .5)]]]
    heart = [dots(40, [0, 0, 0], skin('#ffd9a0', .5, glow=.16), within=4e-15, pixels=8, seed=48), dots(40, [0, 0, 0], skin('#ff9c50', .5, glow=.012), within=4e-15, pixels=60, seed=49), dots(40, [0, 0, 0], skin('#8fa0ff', .5, glow=.0022), within=4e-15, pixels=260, seed=50)]
    pieces = [piece('the ten innermost electrons', f), piece('a mist where they are most', mist, moves='{ rock: { by: 60 }, swell: 0.03 }'), piece('the core as a point of light', heart)]
    note = '''Deep inside the atom: the two innermost electrons (golden), 0.43 picometres from the core, and round them the next eight (green). The
core pulls on them so hard that they run at two thirds of the speed of light. At the middle is a point of light, the core. It is 15
femtometres wide, so the point is drawn far too large.

The distance of the two innermost is worked out after Dirac, for so heavy a core. To have something to see closer in, the clouds at 0.16, 0.06,
0.024 and 0.01 picometres hold many more dots than their share.'''
    words = [word('"The two innermost electrons"', [3.2e-13, 0, 3.4e-13], 4e-13, 4.5e-12), word('"The core"', [0, 0, -3e-14], 9e-14, 1.2e-12)]
    ev = ['{ source: block:matter/source/shells-by-rule, sure: worked out, facts: [pieces] }', '{ source: block:matter/source/size-of-uranium-core, sure: measured, facts: [pieces] }', '{ source: block:matter/source/shells-by-rule, sure: example }']
    return spec('block:matter/rock/uranium-core', '"Deep inside the atom of uranium"', note, R, ('#04070a', '#1e2f28'), pieces, words, ev, ('block:matter/rock/uranium-nucleus', [0, 0, 0]))
def nucleus():
    R = 2e-14; rnd = random.Random(4); RN = 7.44e-15 - .62e-15; n = 238
    pts = []
    while len(pts) < n:
        p = [rnd.uniform(-1, 1) for _ in range(3)]
        if norm(p) < 1: pts.append(mul(p, RN))
    import numpy as np
    P = np.array(pts)/1e-15; rn = RN/1e-15
    for step in range(500):
        D = P[:, None] - P[None]; d = np.sqrt((D**2).sum(-1)) + np.eye(n)*99
        want = 1.92
        push = np.clip(want - d, 0, None)[:, :, None]*D/d[:, :, None]
        P = P + .32*push.sum(1)
        r = np.sqrt((P**2).sum(1)); far = r > rn
        P[far] *= (rn/r[far])[:, None]
    D = P[:, None] - P[None]; d = np.sqrt((D**2).sum(-1)) + np.eye(n)*99
    print('nearest nucleons', d.min().round(2), d.min(1).mean().round(2), 'spread', np.sqrt((P**2).sum(1).mean()).round(2))
    # the proton of the pin: the outermost toward the visitor
    e = np.array(EYE); order = np.argsort(-(P@e)); pin = order[0]
    leaves = np.array([.80, -.36, .48]); leaves /= np.linalg.norm(leaves)
    gone = [i for i in np.argsort(-(P@leaves)) if i != pin][:3]
    rest = [i for i in range(n) if i != pin]
    rnd.shuffle(rest)
    prot = set(rest[:91])
    # neighbours of the same sort are mended a little, so that the two sorts are well mixed
    for it in range(4000):
        i, j = rnd.sample(rest, 2)
        if (i in prot) == (j in prot): continue
        def same(k, s): return sum(1 for m in np.where(d[k] < 2.6)[0] if ((m in prot) or m == pin) == s)
        a = same(i, i in prot) + same(j, j in prot); b = same(i, not (i in prot)) + same(j, not (j in prot))
        if b < a:
            if i in prot: prot.discard(i); prot.add(j)
            else: prot.discard(j); prot.add(i)
    amber = [ball([0, 0, 0], .98e-15, skin('#f08a3c', .30, glow=.10, look='luminous'))]
    blue = [ball([0, 0, 0], .98e-15, skin('#4f78d8', .30, glow=.09, look='luminous'))]
    def at(i): return place([float(v)*1e-15 for v in P[i]])
    mv = '{ stray: 1.5e-16, swell: 0.04 }'
    pieces = [piece('protons', amber, [at(i) for i in rest if i in prot], moves=mv), piece('neutrons', blue, [at(i) for i in rest if i not in prot], moves=mv)]
    pp = [float(v)*1e-15 for v in P[pin]]
    pieces.append(piece('the proton of the pin', [ball([0, 0, 0], .85e-15, skin('#ffa25c', .55, clear=.999, glow=.3, look='luminous')), ball([0, 0, 0], 1.36e-15, skin('#8c3418', .7, clear=.999, glow=.55, look='luminous')), dots(2500, [0, 0, 0], skin('#ffd2a0', .5, glow=.5), shell=(4.854e-16, 1), pixels=1.2, seed=61)], [place(pp)]))
    pieces.append(piece('two protons and two neutrons that tear loose', [ball([0, 0, 0], 2e-14, skin('#ffb060', .5, clear=.999, glow=1, look='thrown_out'))]))
    pieces.append(piece('what flies about', [dots(3200, [0, 0, 0], skin('#7f9ce0', .5, glow=.36), within=2.6e-14, pixels=1.2, seed=72)]))
    note = '''The core of an atom of uranium: 92 protons (amber) and 146 neutrons (blue), packed in a drop 15 femtometres wide that never rests. On
each beat two protons and two neutrons tear loose, shoot out and are gone. Then the drop is one of thorium, and the picture begins
again with another atom. Half of all such atoms do this in 4,468 million years, about the age of the Earth. No single one can be
foretold. But a crystal holds so many that they keep time, and so people know how old the oldest rocks are.

The numbers of both sorts and the size of the drop are true. They are no hard balls, and the colours are made up. Where each one lies
was packed by a program.'''
    words = [word('"A proton"', [float(v)*1.12 for v in pp], 5e-15, 3.4e-14), word('"Two protons and two neutrons leave"', mul([.80, -.36, .48], 9.5e-15), 1.4e-14, 4.2e-14)]
    ev = ['{ source: block:matter/source/size-of-uranium-core, sure: measured, facts: [pieces] }', '{ source: block:matter/source/clock-of-uranium, sure: measured, facts: [names, pieces] }', '{ source: block:matter/source/size-of-uranium-core, sure: example }']
    return spec('block:matter/rock/uranium-nucleus', '"A clock that ticks once"', note, R, ('#04030a', '#1c1420'), pieces, words, ev, ('block:matter/shared/proton', pp))
