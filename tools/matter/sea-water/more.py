# ---------------------------------------------------------------- one drop
R3 = 6.8e-4
DROP = 575.0
FAR = 1.42
RIGHT, UPW, TOW = (1, 0, 0), (0, .70711, .70711), (0, -.70711, .70711)
def pic(a, b, c):
    return [a * RIGHT[i] + b * UPW[i] + c * TOW[i] for i in range(3)]
def basis_turn(X, Y):
    """The turn that takes x to X and y to Y, as an axis and degrees."""
    X = unit(X); Y = unit(sub(Y, mul(X, dot(X, Y)))); Z = cross(X, Y)
    m = [[X[i], Y[i], Z[i]] for i in range(3)]
    t = m[0][0] + m[1][1] + m[2][2]
    ang = math.acos(max(-1, min(1, (t - 1) / 2)))
    if ang < 1e-6: return [0, 0, 1], 0
    if abs(ang - math.pi) < 1e-4:
        a = [math.sqrt(max(0, (m[i][i] + 1) / 2)) for i in range(3)]
        if a[0] > .1: a[1] = math.copysign(a[1], m[0][1]); a[2] = math.copysign(a[2], m[0][2])
        elif a[1] > .1: a[2] = math.copysign(a[2], m[1][2])
        return unit(a), 180.0
    k = 1 / (2 * math.sin(ang))
    return [(m[2][1] - m[1][2]) * k, (m[0][2] - m[2][0]) * k, (m[1][0] - m[0][1]) * k], math.degrees(ang)
def put(at, X, Y, size=1): return place(at, *basis_turn(X, Y), size=size)
PIN3 = S(pic(4, -8, 80), UM)
AMBER = '#c8882a'
def drop():
    k = UM; P = lambda *p: S(p, k)
    pieces = []
    # What is solid comes first, and what is clear after it.
    gold = lambda w='#c98a1e', g=.12: skin(w, .32, glow=g, look='soft', wide=9 * k)
    bristle = skin('#f6e8b8', .3, glow=.36)
    # chains of cells with long bristles
    cell, wall = [], []
    cell += [egg(P(-9, 4.6, 1.5), P(9, 4.6, 1.5), 5.2 * k, gold('#d08a14', .2)), egg(P(-9, -4.6, -1.5), P(9, -4.6, -1.5), 5.2 * k, gold('#b5700a', .2)), ball(P(0, 0, 7.4), 2.6 * k, skin('#a9b7e8', .3, glow=.1))]
    for sx in (-1, 1):
        for sy in (-1, 1):
            cell.append(thread([P(8.5 * sx, 9 * sy, 0), P(15 * sx + 5, 44 * sy, 12 * sx), P(34 * sx + 34, 142 * sy, 62 * sx)], .95 * k, bristle, end=.30 * k))
    wall.append(rod(P(-6.4, 0, 0), P(6.4, 0, 0), 11.6 * k, skin('#e4f6df', .12, clear=.88, look='rimmed')))
    chains = []
    def chain(mid, way, up, n, turn):
        way = unit(way)
        for i in range(n):
            s = (i - (n - 1) / 2) * 28.5 * 1.45
            bow = pic(0, .0004 * s * s, 0)
            at = add(add(mid, mul(way, s)), bow)
            w = unit(add(way, mul(pic(0, 1, 0), .0008 * s)))
            Y = rot(w, turn * i, up)
            chains.append(put(S(at, k), w, Y, size=1.45 if 0 < i < n - 1 else 1.4))
    chain(pic(-150, 235, -110), pic(.88, .40, .15), pic(-.4, .85, .3), 11, 9)
    chain(pic(120, -330, -20), pic(.93, -.10, -.25), pic(.2, .9, .4), 8, -11)
    # an anchor in armour
    arm = lambda w=AMBER, g=.07: skin(w, .34, glow=g, look='beaded', wide=2.6e-4)
    ridge = skin('#f0c565', .3, glow=.14)
    cer = [egg(P(0, -30, 0), P(0, 34, 0), 34 * k, arm()),
           thread([P(0, 22, 0), P(4, 92, 0), P(-2, 196, -8)], 12.5 * k, arm(), end=4.2 * k),
           thread([P(-17, -12, 0), P(-60, -34, 0), P(-98, 2, 4), P(-101, 66, 10)], 12.5 * k, arm('#bd7d22'), end=3.4 * k),
           thread([P(17, -14, 0), P(55, -40, 0), P(91, -8, 4), P(97, 48, 10)], 11.5 * k, arm('#bd7d22'), end=3.4 * k)]
    for y, r in ((5.5, 34.2), (-4.5, 34.6)):
        cer.append(thread([P(r * math.cos(a), y + 3 * math.cos(a), r * math.sin(a)) for a in [2 * math.pi * i / 6 for i in range(6)]], 2.1 * k, ridge, closed=True))
    for a in (20, 65, 110, 155):
        c_, s_ = math.cos(math.radians(a)), math.sin(math.radians(a))
        cer.append(thread([P(33.5 * c_, 6, 33.5 * s_), P(26.5 * c_, 21, 26.5 * s_), P(12.5 * c_, 40, 12.5 * s_)], 1.15 * k, ridge))
        cer.append(thread([P(33.5 * c_, -7, 33.5 * s_), P(27 * c_, -19, 27 * s_), P(12 * c_, -28.6, 12 * s_)], 1.15 * k, ridge))
    anchors = [put(S(pic(300, 60, 30), k), pic(.93, .32, -.12), pic(-.30, .92, .16), size=1.35), put(S(pic(-300, -190, -60), k), pic(.80, -.52, .30), pic(.45, .80, .25), size=1.1)]
    whip = piece('the whips of the anchors', [thread([P(2, -8, 34), P(6, -60, 44), P(-6, -130, 40), P(10, -190, 30)], 1.3 * k, bristle, end=.7 * k)], anchors, moves='{ rock: { by: 5 }, wave: { toward: [1, 0, 0.3], aside: %s, long: %s, runs: 6 }, in step: true }' % (num(7 * k), num(70 * k)))
    # stars of rods
    star = [egg(P(9, 0, 0), P(46, 0, .3), 2.5 * k, gold('#c98a1e', .16)), egg(P(48, 0, .2), P(78, 0, 0), 2.1 * k, gold('#b5760f', .14)), ball(P(47, 0, 1), 2.0 * k, skin('#a9b7e8', .3, glow=.1))]
    star_wall = [rod(P(8, 0, 0), P(82, 0, 0), 3.9 * k, skin('#e4f6df', .12, clear=.88, look='rimmed'), end=2.9 * k)]
    stars = [put(S(pic(-330, 40, 150), k), pic(.9, .3, .3), pic(-.2, .9, -.35), size=1.25), put(S(pic(130, 380, -60), k), pic(.8, -.5, .3), pic(.5, .8, .2), size=1.15)]
    # balls that are clad in round plates
    at_balls = [(pic(150, -110, 200), 1.1), (pic(-130, -170, 200), 1.0), (pic(-110, 110, 220), .9), (pic(430, -130, 80), 1.05), (pic(-60, -400, 60), 1.0), (pic(-460, -60, -20), .95), (pic(190, 200, 130), .85), (pic(-250, -350, 50), .9), (pic(-330, 330, 90), .9)]
    chalk = [egg(P(0, 0, -.7), P(0, 0, .7), 5.9 * k, skin('#f1efe2', .5, glow=.05)), egg(P(0, 0, .35), P(0, 0, 1.55), 3.5 * k, skin('#fffaf0', .45, glow=.05)), egg(P(0, 0, 1.2), P(0, 0, 1.85), 1.35 * k, skin('#9c8f6c', .6))]
    balls = [place(S(p, k), (.3, .5, .8), 37 * i, size=1.15 * s) for i, (p, s) in enumerate(at_balls)]
    # small green swimmers
    rng = random.Random(4)
    green = [egg(P(0, 0, -7.5), P(0, 0, 7.5), 5.2 * k, skin('#5fae2b', .3, glow=.14, look='soft', wide=8 * k)), ball(P(3.6, 0, 3.0), 1.3 * k, skin('#e2502c', .3, glow=.3)),
             rod(P(1, 0, 7), P(7, 3, 19), .55 * k, bristle), rod(P(-1, 0, 7), P(-7, 2, 19), .55 * k, bristle)]
    swim = []
    spots = [(-40, -190, 120), (150, -140, 130), (260, 160, 40), (-130, 20, 190), (40, 130, 170), (-290, 110, 20), (190, -40, 190), (-60, 290, -40), (10, -110, 190), (-190, -20, 170), (330, 40, -60)]
    for p in spots: swim.append(put(S(pic(*S(p, FAR)), k), unit([rng.gauss(0, 1) for _ in range(3)]), unit([rng.gauss(0, 1) for _ in range(3)]), size=rng.uniform(1.0, 1.5)))
    drift = '{ stray: %s, rock: { by: 5 }, in step: true }' % num(5 * k)
    # a bell animal in a vase of glass, with a crown of hairs, and stars with a frame of glass
    vase = [put(S(pic(378, -232, 40), k), pic(.86, .42, .28), pic(-.42, .90, .05), size=1.2)]
    bell = [egg(P(0, -34, 0), P(0, 46, 0), 21 * k, skin('#e8a07c', .3, glow=.14, look='soft', wide=16 * k)), egg(P(0, 34, 0), P(0, 52, 0), 24 * k, skin('#f0b894', .3, glow=.14)), ball(P(6, -4, 14), 7 * k, skin('#d08a14', .3, glow=.2)), ball(P(-7, 12, 15), 6 * k, skin('#6fae2a', .3, glow=.2)), ball(P(-3, -18, 13), 5.4 * k, skin('#d08a14', .3, glow=.2)), ball(P(8, 16, 14), 4.6 * k, skin('#8f9fe6', .3, glow=.2)), rod(P(0, -62, 0), P(0, -98, 0), 2.6 * k, bristle, end=.6 * k)]
    crown = [thread([P(20, 50, 0), P(33, 68, 5), P(36, 92, 14)], 1.5 * k, bristle, end=.5 * k)]
    frames = [put(S(pic(-452, 176, 60), k), pic(.9, .3, .3), pic(-.3, .8, -.5), size=1.35), put(S(pic(-16, -258, 170), k), pic(.8, -.5, .3), pic(.5, .8, .2), size=1.2), put(S(pic(352, 270, -30), k), pic(.7, .6, .4), pic(-.6, .8, .1), size=1.3)]
    bars = skin('#dff6ee', .15, glow=.30)
    star6 = [ball(P(0, 0, 0), 12.5 * k, skin('#b98a1a', .3, glow=.16, look='soft', wide=9 * k))]
    ring6 = [(17.5 * math.cos(math.radians(60 * i)), 17.5 * math.sin(math.radians(60 * i))) for i in range(6)]
    for i in range(6):
        a_, b_ = ring6[i], ring6[(i + 1) % 6]; out = 1.95 if i % 3 == 0 else 1.6
        star6 += [rod(P(*a_, 0), P(*b_, 0), 1.35 * k, bars), rod(P(*a_, 0), P(a_[0] * out, a_[1] * out, 0), 1.35 * k, bars, end=.35 * k), rod(P(*a_, 0), P(a_[0] * .42, a_[1] * .42, 14.5), 1.1 * k, bars), rod(P(a_[0] * .42, a_[1] * .42, 14.5), P(b_[0] * .42, b_[1] * .42, 14.5), 1.1 * k, bars)]
    pieces.append(piece('chains of cells with bristles', cell, chains, moves='{ rock: { by: 1.5 } }'))
    pieces.append(piece('anchors in armour', cer, anchors, moves='{ rock: { by: 5 }, in step: true }'))
    pieces.append(whip)
    pieces.append(piece('stars of rods', star, None, copies=['places:\n' + '\n'.join('          - ' + s for s in stars), 'ring: { count: 9, radius: 0 }'], moves=drift))
    pieces.append(piece('balls clad in chalk', chalk, None, copies=['places:\n' + '\n'.join('          - ' + s for s in balls), 'over: { count: 24, radius: %s }' % num(11.5 * k)], moves=drift))
    pieces.append(piece('what the chalk clads', [ball((0, 0, 0), 11.3 * k, skin('#b9903a', .5, glow=.06))], balls, moves=drift))
    pieces.append(piece('a bell animal', bell, vase, moves=drift))
    pieces.append(piece('its crown of hairs', crown, copies=['places:\n          - ' + vase[0], 'places:\n' + '\n'.join('          - ' + place((0, 0, 0), (0, 1, 0), 360 * i / 16) for i in range(16))], moves='{ rock: { by: 13, about: [0, 0, 1] } }'))
    pieces.append(piece('stars in a frame of glass', star6, frames, moves='{ stray: %s, rock: { by: 14 } }' % num(8 * k)))
    pieces.append(piece('small green swimmers', green, swim, moves='{ stray: %s, rock: { by: 40 } }' % num(16 * k)))
    pieces.append(piece('glass of the stars', star_wall, None, copies=['places:\n' + '\n'.join('          - ' + s for s in stars), 'ring: { count: 9, radius: 0 }'], moves=drift))
    pieces.append(piece('glass of the chains', wall, chains, moves='{ rock: { by: 1.5 } }'))
    pieces.append(piece('the vase of the bell animal', [egg(P(0, -66, 0), P(0, 62, 0), 31 * k, skin('#dff3ee', .12, clear=.90, look='rimmed'))], vase, moves=drift))
    pieces += box_pieces(PIN3, k, small=True)
    pieces.append(piece('the skin of the drop', [ball((0, 0, 0), DROP * k, skin('#bfe9ee', .16, clear=.94, look='rimmed'))]))
    note = """One drop of the sea with what is green in it, few and large, so that each is seen. All of them are single cells and live on
light, but for one: the bell animal, which sits in a glass vase and hunts the others with a wreath of hairs. In the middle is a
round box of glass, a Coscinodiscus. The chains with long bristles are Chaetoceros, the large stars Thalassionema, and the
anchors in armour Tripos, which has two whips. The small balls are clad in round plates of chalk, and the small stars stand each
in a frame of glass.
The anchors are 0.25 to 0.3 of a millimetre long, the round box is 0.14 wide, and a plate of chalk is about 12 thousandths. How
large the vase, the small stars and the green swimmers are, how many of each there are, where they lie, and that the drop hangs
free are arranged by eye. In the open sea they are much further apart."""
    ev = ['{ source: block:matter/source/tripos-in-the-baltic, sure: measured, facts: [pieces] }', '{ source: block:matter/source/bristles-of-chaetoceros, sure: measured, facts: [pieces] }',
          '{ source: block:matter/source/coscinodiscus-granii, sure: measured, facts: [pieces] }', '{ source: block:matter/source/plates-of-chalk, sure: measured, facts: [pieces] }',
          '{ source: block:matter/source/bristles-of-chaetoceros, sure: example }']
    words = [word('Cells in a chain with bristles', S(pic(-180, 330, -60), k), wide=1.5e-3, narrow=5e-4), word('A cell in armour', S(pic(300, -60, 40), k), wide=1.5e-3, narrow=5e-4), word('A star of glass rods', S(pic(-330, -72, 150), k), wide=1.4e-3, narrow=5e-4), word('A round box of glass', S(pic(4, -100, 80), k), wide=9e-4, narrow=2.2e-4)]
    return spec('block:matter/sea/drop', 'Life in one drop', note, R3, ('#03263a', '#2f93a4'), pieces, words, ev, nxt=('block:matter/sea/diatom', PIN3))

# ---------------------------------------------------------------- a copepod
R2 = 5.6e-3
def frame(F, D):
    """x to the head, y to its side, z to its back, as the picture sees them."""
    F = unit(F); D = unit(sub(D, mul(F, dot(F, D)))); return F, cross(D, F), D
def lean(psi):
    F = unit((-.76, .60, .20))
    et = unit(sub((0, 0, 1), mul(F, F[2])))
    ep = cross(et, F)
    if ep[1] < 0: ep = mul(ep, -1)
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    return F, sub(mul(ep, c), mul(et, s))
_F, _D = lean(40)
COPE = frame(pic(*_F), pic(*_D))
COPE_AT = pic(.30, .25, -.1)
BIG = 1.24   # How large it is beside the measures below.
HELD = (.30 * BIG, 0, -.94 * BIG)   # Where it holds the drop, along its own axes.
def of(fr, p): return [fr[0][i] * p[0] + fr[1][i] * p[1] + fr[2][i] * p[2] for i in range(3)]
PIN2 = S(add(COPE_AT, of(COPE, HELD)), MM)
FINE = skin('#ffa66e', .5)   # Fine hairs give no light of their own, or they would stand dark before what is brighter.
def feather(base, way, long, aside, n, r, s, hair=.16, k=1.0, bend=(0, 0, 0)):
    """A bristle with fine hairs to both sides."""
    way = unit(way); aside = unit(sub(aside, mul(way, dot(way, aside)))); f = []
    tip = add(add(base, mul(way, long)), bend)
    f.append(rod(S(base, k), S(tip, k), r * k, s, end=r * .4 * k))
    for i in range(n):
        t = .12 + .82 * i / max(n - 1, 1); p = lerp(base, tip, t); h = hair * (1 - .55 * t)
        for sg in (-1, 1): f.append(rod(S(p, k), S(add(p, add(mul(aside, sg * h), mul(way, h * .8))), k), r * .36 * k, FINE))
    return f
def copepod(at, k, fr, small=False, s=1.0):
    """A copepod about 4 long in all, from its head to the end of its tail. Told in thousandths of a metre by k."""
    turn = lambda: put(S(at, k), fr[0], fr[1])
    whole, k = k, k * s
    P = lambda *p: S(p, k); pieces = []
    there = lambda p: S(add(at, of(fr, S(p, s))), whole)
    flesh = lambda w, g=.1, r=.35: skin(w, r, glow=g)
    red, limb, tip = skin('#ff4a26', .3, glow=.40), skin('#ffc08e', .25, glow=.50), skin('#ff8446', .3, glow=.70)
    hairs = skin('#ffe6c8', .5)
    oil = skin('#ff8a0a', .07, glow=.40)
    if small: limb, tip, oil = skin('#ffc08a', .3, glow=.55), skin('#ff6a2c', .3, glow=.6), skin('#ff8a0a', .1, glow=.7)
    inner = [egg(P(-1.02, 0, .10) if small else P(-.86, 0, .10), P(.62, 0, .13) if small else P(.46, 0, .13), (.182 if small else .115) * k, oil if small else skin('#ffb43c', .2, glow=.45)), ball(P(-1.12, .06, .02), .055 * k, oil),
             ball(P(1.40, .040, .05), .062 * k, skin('#f0100a', .08, glow=.7)), ball(P(1.40, -.040, .05), .062 * k, skin('#f0100a', .08, glow=.7))]
    gut = [P(1.02, 0, -.27), P(.80, 0, -.10), P(.05, 0, -.13), P(-1.0, 0, -.08), P(-1.62, 0, -.02)]
    inner.append(thread(gut if not small else [gut[0], gut[2], gut[4]], .092 * k, skin('#8fbb2c', .4, glow=.40, look='beaded', wide=7 * k), end=.045 * k))
    if not small:
        inner += [ball(P(1.44, 0, -.02), .045 * k, skin('#f0100a', .08, glow=.7)), ball(P(1.12, 0, .13), .075 * k, flesh('#f2c3b4'))]
        for i in range(6):
            x = .62 - i * .31
            for sg in (-1, 1): inner.append(rod(P(x, sg * .25, .10), P(x - .22, sg * .20, -.26), .017 * k, flesh('#e8917c', .04), end=.012 * k))
        for i in range(9): inner.append(ball(P(.42 - i * .12, .10 * math.sin(i * 2.1), .305 - .0007 * i * i), .046 * k, flesh('#dcc7f0', .1)))
        for i in range(5): inner.append(ball(P(-.7 + .33 * i, .16 * (-1) ** i, .02), .026 * k, oil))
        # the tail: rings one behind the other, and two forks
        inner.append(rod(P(-1.55, 0, 0), P(-2.28, 0, -.01), .036 * k, skin('#8fbb2c', .4, glow=.35), end=.024 * k))
    # rings where the parts of its body meet
    hoop = skin('#bfe8e2', .2, glow=.10)
    for x in ((-.02, -.36, -.68, -.97, -1.22) if not small else (-.05, -.6, -1.1)):
        r = .432 * math.sqrt(max(0, 1 - (x / 1.56) ** 2)) + .004
        inner.append(thread([P(x - .035 * math.cos(2 * a), r * math.sin(a), r * .97 * math.cos(a)) for a in [2 * math.pi * i / 6 for i in range(6)]], (.0075 if not small else .012) * k, hoop, closed=True))
    for sg in (-1, 1):
        inner.append(rod(P(-2.26, sg * .05, -.01), P(-2.44, sg * .085, -.02), .040 * k, limb, end=.030 * k))
        fan = [(-.52, .62), (-.27, .86), (.02, .95), (.30, .80)] if not small else [(-.3, .85), (.2, .9)]
        for a, long in fan:
            way = (-math.cos(a), sg * (math.sin(a) + .16), .05 - .1 * a)
            inner += feather((-2.43, sg * .085, -.02), way, long, (0, 1, 0), 9 if not small else 0, .0125, tip, hair=.13, k=k)
    pieces.append(piece('what is in a copepod' if not small else 'what is in the copepod', inner, [turn()], moves='{ rock: { by: 2, about: [0, 1, 0] }, in step: true }'))
    # its two feelers
    feel = [thread([P(0, 0, 0), P(.09, .50, .0), P(.03, 1.45, .0), P(-.22, 2.45, 0), P(-.58, 3.25, 0)] if not small else [P(0, 0, 0), P(.03, 1.45, 0), P(-.58, 3.25, 0)], (.040 if not small else .070) * k, limb, end=(.013 if not small else .03) * k)]
    if not small:
        for i in range(17):
            t = (i + 1) / 18; y = 3.2 * t; x = .10 * math.sin(math.pi * min(1, t * 2.2)) - .62 * t ** 2.1
            feel.append(rod(P(x, y, 0), P(x + .20 + .05 * (i % 3), y + .10, 0), .0046 * k, hairs))
            if i % 3 == 0: feel.append(ball(P(x, y, 0), (.050 - .032 * t) * k, red))
        feel += feather((-.55, 3.2, 0), (-1, .35, 0), 1.0, (0, 1, 0), 11, .013, tip, hair=.15, k=k)
        feel += feather((-.46, 3.02, 0), (-1, .05, 0), .85, (0, 1, 0), 10, .012, tip, hair=.13, k=k)
    else:
        feel.append(rod(P(-.55, 3.2, 0), P(-1.5, 3.5, 0), .014 * k, tip))
    base = there((1.04, 0, -.06))
    pieces.append(piece('its feelers' if not small else 'the feelers of the copepod', feel, [put(base, fr[0], fr[1]), put(base, fr[0], mul(fr[1], -1))], moves='{ rock: { by: 7, about: [0, 0, 1] }, in step: true }'))
    # its legs: each parts in two and ends in bristles
    leg = [rod(P(0, 0, .06), P(-.02, .03, -.20), .037 * k, limb, end=.028 * k), rod(P(-.02, .03, -.20), P(-.10, .12, -.46), .025 * k, limb, end=.013 * k), rod(P(-.02, .03, -.20), P(-.06, -.02, -.44), .022 * k, limb, end=.012 * k)]
    for i in range(5 if not small else 2):
        a = -.75 + .38 * i if not small else -.4 + .7 * i
        leg += feather((-.10, .12, -.46), (math.sin(a) - .25, .25, -math.cos(a)), .40, (1, 0, .2), 4 if not small else 0, .0085, tip, hair=.07, k=k)
        if not small: leg += feather((-.06, -.02, -.44), (math.sin(a) - .15, -.1, -math.cos(a)), .34, (1, 0, .2), 0, .0085, hairs, k=k)
    at_legs = []
    for x, sway, size, wide in [(1.02, 24, .92, .20), (.82, 14, 1.0, .24), (-.28, -16, .95, .20), (-.52, -24, 1.0, .19), (-.76, -31, 1.0, .18), (-.99, -38, .92, .15)] if not small else [(.95, 20, 1, .22), (-.3, -18, 1, .2), (-.85, -34, 1, .17)]:
        for sg in (-1, 1):
            z = -.40 * math.sqrt(max(0, 1 - (x / 1.56) ** 2)) + .04
            X = rot((0, 1, 0), -sway, (1, 0, 0)); Y = (0, sg, 0)
            Y = rot(X, 16 * sg if sg > 0 else -16, Y)
            at_legs.append(put(there((x, sg * wide, z)), of(fr, X), of(fr, Y), size=size))
    pieces.append(piece('its legs' if not small else 'the legs of the copepod', leg, at_legs, moves='{ rock: { by: 11, about: [0, 1, 0] } }'))
    # its clear shell
    clear = skin('#f0b9a0', .2, clear=.93, look='shelled', wide=.42 * k) if not small else skin('#dff8f4', .2, clear=.84, glow=.25, look='rimmed')
    shell = []
    for x0, x1, r in ((-1.52, -1.72, .125), (-1.70, -1.92, .115), (-1.90, -2.10, .105), (-2.08, -2.30, .095)): shell.append(egg(P(x0 + .05, 0, 0), P(x1 - .05, 0, 0), r * k, clear))
    if not small: shell.insert(0, egg(P(-1.06, 0, .10), P(.66, 0, .13), .195 * k, skin('#ff7a00', .05, clear=.38, glow=.25)))
    shell.append(egg(P(-1.58, 0, 0), P(1.55, 0, 0), .435 * k, clear))
    pieces.append(piece('its clear shell' if not small else 'the clear shell of the copepod', shell if not small else shell[-1:], [turn()], moves='{ rock: { by: 2, about: [0, 1, 0] }, in step: true }'))
    return pieces
def held(at, k, n=1.0):
    """What it holds: the drop that opens next, with its largest living things."""
    f = []; P = lambda *p: S(add(at, S(p, UM / MM * n)), k); u = UM / MM * k * n
    amber, gold, green = skin('#c8882a', .34, glow=.1), skin('#d69a34', .3, glow=.14), skin('#5fae2b', .3, glow=.14)
    box = S(PIN3, 1 / UM)
    f.append(egg(P(*add(box, (0, 0, -30))), P(*add(box, (0, 0, 30))), 70 * u, gold))
    for mid, X, Y, s in ((pic(300, 60, 30), pic(.93, .32, -.12), pic(-.30, .92, .16), 1.35), (pic(-300, -190, -60), pic(.80, -.52, .30), pic(.45, .80, .25), 1.1)):
        X = unit(X); Y = unit(sub(Y, mul(X, dot(X, Y)))); q = lambda x, y: P(*add(mid, add(mul(X, x * s), mul(Y, y * s))))
        f += [ball(q(0, 0), 36 * s * u, amber), rod(q(0, 20), q(0, 196), 12 * s * u, amber, end=5 * s * u), rod(q(-12, -14), q(-88, -22), 12 * s * u, amber, end=8 * s * u), rod(q(-88, -22), q(-101, 64), 8 * s * u, amber, end=4 * s * u), rod(q(12, -14), q(82, -26), 12 * s * u, amber, end=8 * s * u), rod(q(82, -26), q(97, 48), 8 * s * u, amber, end=4 * s * u)]
    for mid, way, half in ((pic(-150, 235, -110), pic(.88, .40, .15), 205), (pic(120, -330, -20), pic(.93, -.10, -.25), 150)):
        way = unit(way); f.append(rod(P(*add(mid, mul(way, -half))), P(*add(mid, mul(way, half))), 15 * u, gold))
    for p in (pic(-330, 40, 150), pic(130, 380, -60)): f.append(ball(P(*p), 26 * u, gold))
    for p in (pic(150, -110, 200), pic(-130, -170, 200), pic(-110, 110, 220), pic(430, -130, 80), pic(-60, -400, 60), pic(190, 200, 130)): f.append(ball(P(*p), 17 * u, skin('#f4f1e6', .5, glow=.08)))
    for p in (pic(-57, -270, 170), pic(212, -200, 184), pic(-410, 156, 28), pic(57, 184, 240)): f.append(ball(P(*p), 13 * u, green))
    return f
def swarm():
    k = MM; P = lambda *p: S(p, k); pieces = []
    pieces += copepod(COPE_AT, k, COPE, s=BIG)
    drop_at = S(PIN2, 1 / MM)
    pieces.insert(0, piece('what is in the drop', held(drop_at, k)))
    # the egg of a fish, with a young one in it
    E = pic(4.25, 1.25, -.5)
    egg_fr = [pic(1, 0, 0), pic(0, 1, 0), pic(0, 0, 1)]
    q = lambda a, r, z=0: S(add(E, of(egg_fr, (r * math.cos(a), r * math.sin(a), z))), k)
    silver, dark = skin('#e8edf2', .2, glow=.12), skin('#0b1116', .06)
    young = [thread([q(math.radians(a), r, z) for a, r, z in ((205, .33, .16), (150, .37, .20), (90, .385, .20), (30, .385, .16), (-30, .385, .10), (-80, .37, .05))], .085 * k, skin('#f1e6cf', .28, glow=.14), end=.022 * k),
             ball(q(math.radians(212), .325, .17), .118 * k, skin('#f1e6cf', .28, glow=.14)), ball(q(math.radians(207), .345, .275), .060 * k, silver), ball(q(math.radians(207), .347, .305), .043 * k, dark),
             ball(q(math.radians(222), .245, .215), .055 * k, silver), ball(q(math.radians(222), .245, .243), .039 * k, dark),
             ball(q(math.radians(-60), .16, .10), .10 * k, skin('#f7a325', .07, glow=.22))]
    for i in range(16): young.append(ball(q(math.radians(170 - 13.5 * i), .385 + .02 * (-1) ** i, .245 - .010 * i), .013 * k, dark))
    pieces.append(piece('a young fish in its egg', young, moves='{ rock: { by: 3 }, in step: true }'))
    # a foraminifer: chambers of chalk, each larger than the last, with long spines
    G = pic(-3.55, -2.35, .5)
    chalk = skin('#f6e2cf', .5, glow=.06, look='beaded', wide=4.2 * k)
    foram, spots = [], []
    for i in range(7):
        a = i * 1.55 + .4; r = .062 * 1.27 ** i; d = r * 1.16
        foram.append(ball(S(add(G, pic(d * math.cos(a) * 1.05, d * math.sin(a) * 1.05, .02 * i - .05)), k), r * k, chalk))
    pieces.append(piece('a shell of chalk', foram, moves='{ rock: { by: 3 }, in step: true }'))
    pieces.append(piece('its spines', [rod(P(0, 0, .16), P(0, 0, 1.12), .0065 * k, skin('#fff3e2', .3, glow=.45), end=.003 * k), ball(P(.012, 0, .62), .019 * k, skin('#e0a02c', .3, glow=.2)), ball(P(-.012, .01, .40), .017 * k, skin('#e0a02c', .3, glow=.2))], copies=['places:\n          - { at: %s }' % vec(S(G, k)), 'over: { count: 84, radius: %s }' % num(.10 * k)], moves='{ rock: { by: 3 }, in step: true }'))
    # a radiolarian: two balls of glass lace, one in the other, with spikes
    H = [(pic(3.25, -2.55, .7), 1.0), (pic(-1.55, 4.15, -.9), .78)]
    glass = skin('#e9fbff', .15, glow=.14, look='rimmed')
    spikes = [rod(P(0, 0, .13), P(0, 0, .40), .013 * k, glass), rod(P(0, 0, .40), P(0, 0, .82), .022 * k, glass, end=.002 * k)]
    here = ['places:\n' + '\n'.join('          - ' + place(S(p, k), (.3, .6, .7), 40 * i, size=s) for i, (p, s) in enumerate(H))]
    pieces.append(piece('spikes of glass', spikes, copies=here + ['over: { count: 14, radius: %s }' % num(.01 * k)], moves='{ rock: { by: 6 }, in step: true }'))
    pieces.append(piece('its living middle', [ball((0, 0, 0), .150 * k, skin('#ff7a1c', .3, glow=.30, look='soft', wide=.2 * k))], copies=here, moves='{ rock: { by: 6 }, in step: true }'))
    # part of an arrow worm
    A, B = pic(1.9, -4.35, -2.3), pic(-4.35, -3.15, -2.6)
    w = unit(sub(B, A)); side = unit(cross(w, pic(0, 0, 1)))
    wq = lambda x, y=0, z=0: S(add(add(A, mul(w, x)), add(mul(side, y), mul(pic(0, 0, 1), z))), k)
    L = norm(sub(B, A))
    worm = [rod(wq(.30), wq(L * .72), .055 * k, skin('#e58a4a', .4, glow=.12), end=.03 * k), ball(wq(.02, .10, .12), .045 * k, dark), ball(wq(.02, -.10, .12), .045 * k, dark)]
    for sg in (-1, 1):
        for i in range(6): worm.append(thread([wq(-.02 - .05 * i, sg * (.20 - .012 * i), .10), wq(-.30 - .05 * i, sg * (.27 - .02 * i), .10), wq(-.50 - .03 * i, sg * (.09 - .01 * i), .10)], .017 * k, skin('#c96a24', .2, glow=.12), end=.004 * k))
    pieces.append(piece('in an arrow worm', worm, moves='{ rock: { by: 1.5 }, in step: true }'))
    # far flecks
    rng = random.Random(8); flecks = []
    for _ in range(60):
        p = [rng.uniform(-4.6, 4.6) for _ in range(3)]
        if norm(p) < 4.9 and norm(sub(p, COPE_AT)) > 1.6: flecks.append(place(S(p, k), (rng.random(), rng.random(), 1), rng.uniform(0, 360), size=rng.uniform(.5, 1.3)))
    pieces.append(piece('flecks of green', [rod(P(-.07, 0, 0), P(.07, .01, 0), .014 * k, skin('#e2b445', .3, glow=.55)), ball(P(.02, .05, .03), .016 * k, skin('#86cf4a', .3, glow=.55))], flecks, moves='{ stray: %s, rock: { by: 40 } }' % num(.12 * k)))
    # what is clear
    body = skin('#cfeef2', .16, clear=.93, look='rimmed')
    pieces.append(piece('an arrow worm', [egg(wq(-.35), wq(L * 1.02), .30 * k, body), egg(wq(-.12), wq(.42), .235 * k, body), egg(wq(L * .30, .20), wq(L * .62, .20), .24 * k, body), egg(wq(L * .30, -.20), wq(L * .62, -.20), .24 * k, body)], moves='{ rock: { by: 1.5 }, in step: true }'))
    lace = lambda c, h: skin('#dff6ff', .15, clear=c, look='laced', wide=h * k)
    pieces.append(piece('balls of glass lace', [ball((0, 0, 0), .215 * k, lace(.92, .10)), ball((0, 0, 0), .40 * k, lace(.92, .155))], copies=here, moves='{ rock: { by: 6 }, in step: true }'))
    pieces.append(piece('the egg of a fish', [ball(S(add(E, of(egg_fr, (.02, -.02, 0))), k), .30 * k, skin('#f3e3b0', .12, clear=.90, look='rimmed')), ball(S(E, k), .55 * k, skin('#d4f3f6', .1, clear=.93, look='rimmed')), ball(S(E, k), .515 * k, skin('#d4f3f6', .1, clear=.96, look='rimmed'))]))
    pieces.append(piece('the drop that it holds', [ball(PIN2, DROP * UM, skin('#bfe9ee', .16, clear=.94, look='rimmed'))]))
    note = """A copepod. They are the most common animals that one can see. This one is a Calanus. Those of the North Atlantic are mostly 2 to
3 mm long without the tail, and this one is drawn larger, at nearly 4 mm. It hangs in the water with its two feelers held out, and
rows with them. In it lie a store of orange oil, a green gut, and the one red eye.
Between its feathered legs it holds a drop full of what it eats. Beside it are the egg of a fish with a young one in it, a
foraminifer with its spines, two radiolarians, which are balls of glass lace, and part of an arrow worm.
Most copepods are 1 to 10 mm long, and radiolarians are some tenths of a millimetre wide, though a few reach a whole one. That
it holds a drop, how large the egg is, how many of each there are, where they are, and the colours are arranged by eye. In truth
they are far apart."""
    ev = ['{ source: block:matter/source/copepods-of-the-ocean, sure: measured, facts: [pieces] }', '{ source: block:matter/source/oil-in-calanus, sure: measured, facts: [pieces] }', '{ source: block:matter/source/size-of-calanus, sure: measured, facts: [pieces] }', '{ source: block:matter/source/radiolarians-of-today, sure: measured, facts: [pieces] }', '{ source: block:matter/source/copepods-of-the-ocean, sure: example }']
    E1, G1, H1 = S(add(E, pic(0, -.75, 0)), k), S(add(G, pic(0, -1.3, 0)), k), S(add(H[0][0], pic(0, -1.0, 0)), k)
    words = [word('One red eye', S(add(COPE_AT, of(COPE, S((1.45, 0, .35), BIG))), k), wide=9e-3, narrow=2.4e-3), word('A store of oil', S(add(COPE_AT, of(COPE, S((-.6, 0, .62), BIG))), k), wide=9e-3, narrow=2.4e-3), word('A fish in its egg', E1, wide=1.23e-2, narrow=4e-3), word('A shell with spines', G1, wide=1.23e-2, narrow=4e-3), word('A ball of glass lace', H1, wide=1.23e-2, narrow=4e-3)]
    return spec('block:matter/sea/swarm', 'A copepod', note, R2, ('#02212f', '#2b8b9b', 2.6e-2), pieces, words, ev, nxt=('block:matter/sea/drop', PIN2))
