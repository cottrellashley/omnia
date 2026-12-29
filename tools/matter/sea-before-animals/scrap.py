# ---------------------------------------------------------------- a scrap of the mat, in millimetres
R_SCRAP = 2.6e-3
PIN_SCRAP = pic(.10, -.16, 1.02)
FELT = ('#1c8a6b', '#2fa36a', '#6d9a34', '#157468')
PLUM = ('#8f3f86', '#6e3277')
def curl(rng, start, way, long, bend, n=5):
    """A thread that wanders on from a place, as a list of places."""
    p, d, got = list(start), unit(way), [list(start)]
    for _ in range(n - 1):
        d = unit(add(d, mul(unit([rng.gauss(0, 1) for _ in range(3)]), bend))); p = add(p, mul(d, long / (n - 1))); got.append(p)
    return got
def strands(at, k, size=1.0, many=1.0):
    """The ropes of threads that the scrap is made of, and the single threads that stick out of it."""
    rng = random.Random(12); P = lambda p: S(add(at, S(p, size)), k); ropes, loose = [], []
    for i in range(round(74 * many)):
        low = i % 4 == 0
        across, up, deep = rng.uniform(-1.05, 1.05), rng.gauss(-.25 if low else .12, .36), rng.gauss(-.35 if low else .0, .32)
        way = pic(1, rng.gauss(.10, .30), rng.gauss(0, .22)); long = rng.uniform(1.7, 2.9)
        start = add(pic(across * .55, up, deep), mul(unit(way), -long / 2))
        line = [p for p in curl(rng, start, way, long, .30) if norm(p) < 2.25]
        if len(line) < 3: continue
        colour = PLUM[i % 2] if low else FELT[rng.randrange(4)]
        ropes.append(thread([P(p) for p in line], rng.uniform(.026, .052) * size * k, skin(colour, .42, glow=.08, look='stranded', wide=.022 * size * k), end=.014 * size * k))
    for i in range(round(46 * many)):
        a = rng.uniform(0, 2 * math.pi); out = pic(math.cos(a), .62 * math.sin(a), rng.uniform(-.2, .5))
        line = [p for p in curl(rng, mul(out, rng.uniform(.5, .9)), out, rng.uniform(.8, 1.5), .42) if norm(p) < 2.42]
        if len(line) < 3: continue
        loose.append(thread([P(p) for p in line], .0095 * size * k, skin(FELT[i % 3], .4, glow=.22), end=.0075 * size * k))
    return ropes, loose
BUBBLES = [(pic(-.62, .92, .34), .47), (pic(.42, .98, .30), .27), (pic(1.05, .58, .50), .16), (pic(-1.32, .36, .52), .14), (pic(.02, .72, .74), .11), (pic(-.12, 1.42, .10), .09), (pic(1.38, .98, .12), .08)]
def scrap():
    k = MM; P = lambda *p: S(p, k); pieces = []; rng = random.Random(3)
    ropes, loose = strands((0, 0, 0), k)
    pieces.append(piece('ropes of threads', ropes, moves='{ wave: { toward: [0, 0.6, 1], aside: %s, long: %s, runs: 1 }, in step: true }' % (num(.03 * k), num(1.6 * k))))
    pieces.append(piece('threads that glide out of it', loose, moves='{ wave: { toward: [0.2, 0.7, 1], aside: %s, long: %s, runs: 1 }, in step: true }' % (num(.07 * k), num(.8 * k))))
    rust = [place(S(p, k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 360), size=rng.uniform(.5, 1.5)) for p in (pic(rng.gauss(0, .85), rng.gauss(0, .5), rng.gauss(.25, .45)) for _ in range(46)) if norm(p) < 2.1 and norm(sub(p, PIN_SCRAP)) > .22]
    pieces.append(piece('grains of rust', [ball((0, 0, 0), .030 * k, skin('#d06a24', .75, glow=.1, look='rusted', wide=.03 * k)), ball(P(.028, .012, .006), .021 * k, skin('#a8481a', .8, glow=.06)), ball(P(-.018, .024, -.01), .018 * k, skin('#e08a3a', .8, glow=.1))], rust))
    pieces.append(piece('the piece of thread that opens next', cells(S(PIN_SCRAP, 1000), k / 1000)))
    fly = [place(S(p, k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 360), size=rng.uniform(.6, 1.5)) for p in (pic(rng.uniform(-2.2, 2.2), rng.uniform(-2.2, 2.2), rng.uniform(-1.6, 1.8)) for _ in range(90)) if 1.2 < norm(p) < 2.3]
    pieces.append(piece('cells that drift by', [ball((0, 0, 0), .011 * k, skin('#8fe07a', .3, glow=.5)), ball(P(.017, .004, 0), .009 * k, skin('#8fe07a', .3, glow=.5))], fly, moves='{ stray: %s, rock: { by: 40 } }' % num(.08 * k)))
    air = skin('#e6fbff', .05, clear=.88, look='rimmed')
    pieces.append(piece('bubbles of oxygen', [ball(S(p, k), r * k, air) for p, r in BUBBLES], moves='{ stray: %s, in step: true }' % num(.02 * k)))
    note = """A scrap of the mat. Long threads of cells lie in it side by side, many of them together as ropes, and single ones glide out of it.
The green ones live on light and give off oxygen, which hangs on them in bubbles. The purple ones below live on the light that
the green ones let through. The iron that was in the sea then rusts where it meets the oxygen, and stays in the felt as grains.
Such bubbles are up to a millimetre wide on mats that live today. How many ropes there are, how they lie, and the colours are
arranged by eye."""
    ev = ['{ source: block:matter/source/bubbles-on-mats, sure: measured, facts: [pieces] }', '{ source: block:matter/source/threads-of-the-first-seas, sure: disputed, facts: [pieces] }', '{ source: block:matter/source/bubbles-on-mats, sure: example }']
    words = [word('A bubble of oxygen', S(add(BUBBLES[0][0], pic(0, .62, 0)), k), wide=5.8e-3, narrow=1.6e-3), word('Rust', S(pic(1.1, -.75, .5), k), wide=5.8e-3, narrow=1.6e-3), word('A thread of cells', S(add(PIN_SCRAP, pic(0, -.09, 0)), k), wide=2e-3, narrow=2.2e-4)]
    return spec('block:matter/sea/early-scrap', 'A scrap of a mat of threads', note, R_SCRAP, ('#021a22', '#2a7a7c'), pieces, words, ev, nxt=('block:matter/sea/early-thread', S(PIN_SCRAP, k)))
