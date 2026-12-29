# ---------------------------------------------------------------- a block of the early sea, in millimetres
R_BLOCK = 0.17
HALF = (115.0, 100.0, 75.0)
PIN_BLOCK = (4.0, -89.0, 0.0)
def sheet_at(u, v, behind=0.0):
    """A place on the mat: u runs along it from -1 to 1, and v down it from 0 to 1."""
    x = -4 + 84 * u - 7 * math.sin(2.4 * v + u)
    y = -34 + 25 * math.sin(1.9 * u + .5) + 17 * v * math.cos(1.6 * u - .4) + behind
    z = 27 - 62 * v + 9 * math.sin(2.3 * u + 1.7 * v) + 5 * math.sin(5.2 * u + 3 * v)
    return (x, y, z)
def early_block():
    k = MM; P = lambda *p: S(p, k); pieces = []; rng = random.Random(9)
    def layer(many, colours, behind, r, frm, to):
        f = []
        for i in range(many):
            v = frm + (to - frm) * (i + rng.uniform(-.3, .3)) / (many - 1)
            a, b = -1 + rng.uniform(0, .10) + .22 * abs(v - .45) * rng.random(), 1 - rng.uniform(0, .12) - .3 * abs(v - .5) * rng.random()
            line = [sheet_at(a + (b - a) * j / 7, v + .012 * math.sin(2.1 * i + 1.7 * j), behind) for j in range(8)]
            f.append(thread([P(*p) for p in line], r * rng.uniform(.8, 1.25) * k, skin(colours[rng.randrange(len(colours))], .45, glow=.17, look='stranded', wide=.6 * k), end=.25 * k))
        return f
    sway = '{ wave: { toward: [0, 1, 0.3], aside: %s, long: %s, runs: 1 }, in step: true }' % (num(2.2 * k), num(90 * k))
    pieces.append(piece('a mat of green threads', layer(46, FELT, 0, .92, 0, 1), moves=sway))
    pieces.append(piece('the purple threads under it', layer(28, PLUM, 2.6, .95, .06, 1.07), moves=sway))
    hang = []
    for i in range(26):
        u = -.88 + 1.76 * i / 25 + rng.uniform(-.03, .03); top = sheet_at(u, 1.0); long = rng.uniform(12, 30)
        hang.append(thread([P(top[0] + rng.gauss(0, 1.5) * j, top[1] + rng.gauss(0, 1.5) * j, max(-71, top[2] - long * j / 3)) for j in range(4)], .34 * k, skin(FELT[i % 3] if i % 3 else PLUM[0], .4, glow=.16), end=.07 * k))
    pieces.append(piece('threads that hang from it', hang, moves='{ wave: { toward: [1, 0.4, 0], aside: %s, long: %s, runs: 1 }, in step: true }' % (num(2.6 * k), num(24 * k))))
    held_air = []
    for _ in range(44):
        u, v, r = rng.uniform(-.9, .9), rng.random() ** 1.3, .5 + 1.7 * rng.random() ** 2.4
        p = sheet_at(u, v); held_air.append(place(P(p[0], p[1] - .8 - r * .8, p[2]), size=r))
    pieces.append(piece('oxygen that lifts it', [ball((0, 0, 0), 1.0 * k, skin('#c4ecf2', .04, glow=.10))], held_air, moves='{ stray: %s, in step: true }' % num(.9 * k)))
    crumb = [thread([P(*p) for p in curl(rng, [-2.4 + rng.gauss(0, .5), rng.gauss(0, .6), rng.gauss(0, .6)], (1, rng.gauss(0, .4), rng.gauss(0, .4)), 5.0, .35)], .19 * k, skin(FELT[i % 3], .42, glow=.16), end=.06 * k) for i in range(9)]
    adrift = []
    while len(adrift) < 40:
        p = (rng.uniform(-106, 106), rng.uniform(-92, 92), rng.uniform(-68, 48))
        if norm(sub(p, PIN_BLOCK)) < 16: continue
        adrift.append(place(S(p, k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 360), size=rng.uniform(.45, 1.35)))
    pieces.append(piece('scraps of it', crumb, adrift, moves='{ stray: %s, rock: { by: 22 } }' % num(4 * k)))
    rust = [ball((0, 0, 0), .40 * k, skin('#d0702c', .85, glow=.1))]
    for i in range(9):
        d = mul(unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(.4, 1.1)); rust.append(ball(P(*d), rng.uniform(.14, .32) * k, skin('#d0702c' if i % 3 else '#9c4a1e', .85, glow=.08)))
    sinks = [place(P(rng.uniform(-108, 108), rng.uniform(-94, 94), rng.uniform(-70, 40)), (rng.random(), 1, rng.random()), rng.uniform(0, 360), size=rng.uniform(.5, 1.5)) for _ in range(44)]
    pieces.append(piece('flakes of rust that sink', rust, sinks, moves='{ stray: %s, rock: { by: 20 } }' % num(4 * k)))
    air = []
    while len(air) < 64:
        g = (rng.gauss(-46, 24), rng.uniform(-92, 60)) if len(air) < 34 else (rng.gauss(66, 22), rng.uniform(-92, 80))
        if abs(g[0]) > 108: continue
        s = .45 + 2.0 * rng.random() ** 3
        air.append(place(P(g[0], g[1], 60 - s * 1.0 - rng.expovariate(1 / 9)), (1, .3, .2), rng.uniform(0, 90), size=s))
    pieces.append(piece('bubbles under the waves', [ball((0, 0, 0), 1.0 * k, skin('#eefaff', .06, glow=.30))], air, moves='{ stray: %s }' % num(1.2 * k)))
    # The scrap that opens next, as that shows it.
    ropes, loose = strands(PIN_BLOCK, k, many=.36)
    pieces.append(piece('the scrap that opens next', ropes + [ball(S(add(PIN_BLOCK, p), k), r * k, skin('#eefcff', .05, glow=.3)) for p, r in BUBBLES[:4]]))
    pieces.append(piece('single threads of that scrap', loose))
    pieces.append(piece('water', [solid([P(x * HALF[0], y * HALF[1], z * HALF[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], skin('#30a9ad', .1, clear=.95, look='briny', wide=.01))]))
    note = """Sea water of the time before there were animals, as if a block had been sawn out of the sea near a coast. For some three billion
years the felt that threads of cells make together was nearly all the life in it that one could have seen. It lay on shallow
ground as a mat. Here a piece of one has come loose and drifts, held up by bubbles of its own oxygen. It is green above, and
purple below, where others live on the light that is left. Scraps of it drift by, and flakes of rust sink, because there was iron
in that water. The waves, the foam and the light are those of the sea today.
The oldest jellyfish that surely swam is from the middle of the Cambrian, some 505 million years ago. What lived in the sea before
some 3,500 million years ago nobody knows. Mats like this one grow today where no animal eats them. That one floats here, how
large it is, and how much rust there is, was arranged by eye."""
    ev = ['{ source: block:matter/source/red-is-lost-first, sure: measured, facts: [pieces] }', '{ source: block:matter/source/bubbles-on-mats, sure: measured, facts: [pieces] }', '{ source: block:matter/source/threads-of-the-first-seas, sure: disputed, facts: [pieces] }', '{ source: block:matter/source/first-jellyfish, sure: measured, facts: [pieces] }', '{ source: block:matter/source/bubbles-on-mats, sure: example }']
    words = [word('A mat of living threads', P(-4, -40, 46), wide=.36, narrow=.09), word('Bubbles of oxygen', P(40, -30, -20), wide=.36, narrow=.09), word('A scrap of the mat', S(add(PIN_BLOCK, (0, 0, 4)), k), wide=.12, narrow=.007)]
    t = spec('block:matter/sea/early-block', 'The sea before there were animals', note, R_BLOCK, ('#021a26', '#256f80'), pieces, words, ev, nxt=('block:matter/sea/early-scrap', S(PIN_BLOCK, k)))
    return t.replace(f'reach: {num(R_BLOCK)}\n', f'reach: {num(R_BLOCK)}\ntop: {num(.0675)}\nsurface: {{ wash: "#30a9ad", rough: 0.2, look: briny, wide: 0.01 }}\n')
