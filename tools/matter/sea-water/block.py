# ---------------------------------------------------------------- a block of the sea
R1 = 0.17
HALF = (115.0, 100.0, 75.0)
PIN1 = (0.0, -89.0, 3.0)
def krill_at(at, F, D, size): 
    fr = frame(pic(*F), pic(*D)); return put(S(at, MM), fr[0], fr[1], size=size)
def block():
    k = MM; P = lambda *p: S(p, k); pieces = []
    rng = random.Random(21)
    herd = [krill_at((-50, -56, 14), (-.90, .36, .22), (.32, .86, .30), 1.0), krill_at((56, 8, 26), (.90, .30, .20), (-.25, .90, .35), .92), krill_at((-40, 30, -36), (.93, .10, -.25), (-.05, .92, .38), .86)]
    red, flesh = skin('#f0361a', .3, glow=.30), skin('#ff8a66', .3, glow=.26, look='soft', wide=6 * k)
    dark = skin('#07090c', .05)
    # krill: what is in them
    back = [(0, .2, 3.6), (-4.6, .1, 3.45), (-9.1, -.4, 3.2), (-13.4, -1.3, 2.9), (-17.4, -2.6, 2.5), (-21.0, -4.2, 2.05)]
    inner = []
    inner.append(thread([P(8.5, 0, .5), P(2.0, 0, .7), P(-6.6, 0, .1), P(-14.4, 0, -1.4), P(-22.2, 0, -4.4)], 2.35 * k, flesh, end=1.0 * k))
    inner += [egg(P(17.5, 0, 1.0), P(9.5, 0, 1.2), 2.3 * k, skin('#7aa32a', .3, glow=.16, look='soft', wide=5 * k)), ball(P(7.4, 0, 2.6), 1.15 * k, skin('#ffd9c8', .3, glow=.16)),
              thread([P(9, 0, 1.7), P(-9, 0, 1.6), P(-22, 0, -3.6)], .55 * k, skin('#53741c', .4, glow=.08), end=.35 * k)]
    for sg in (-1, 1):
        inner += [ball(P(21.6, sg * 2.5, .9), 1.55 * k, dark), rod(P(19.6, sg * 1.1, .5), P(21.0, sg * 2.0, .8), .75 * k, red),
                  thread([P(22, sg * .8, 1.3), P(33, sg * 4.4, 4.6), P(45, sg * 8.5, 3.4)], .36 * k, red, end=.09 * k), thread([P(22, sg * 1.3, -.5), P(32, sg * 7.5, .5), P(41, sg * 16, -4)], .34 * k, red, end=.09 * k),
                  ball(P(-.6, sg * 2.6, -3.0), .42 * k, skin('#8fe6ff', .2, glow=.9)), ball(P(-9.4, sg * 2.2, -3.2), .38 * k, skin('#8fe6ff', .2, glow=.9)), ball(P(-17.6, sg * 1.7, -4.7), .34 * k, skin('#8fe6ff', .2, glow=.9))]
    pieces.append(piece('what is in the krill', inner, herd, moves='{ stray: %s, rock: { by: 3 }, in step: true }' % num(2.2 * k)))
    # the basket of legs under the chest
    leg = []; limbs = skin('#ff7a58', .3, glow=.24)
    for sg in (-1, 1):
        a, b, c = (0, sg * 1.5, -3.2), (3.0, sg * 3.9, -9.4), (-.8, sg * 1.9, -14.6)
        leg += [rod(P(*a), P(*b), .30 * k, limbs, end=.21 * k), rod(P(*b), P(*c), .20 * k, limbs, end=.07 * k)]
        for i in range(6):
            p = lerp(b, c, .06 + .15 * i); leg.append(rod(P(*p), P(p[0] + 3.4, p[1] - sg * .5, p[2] - 1.0 - .2 * i), .05 * k, limbs, end=.02 * k))
    six = 'places:\n' + '\n'.join('          - ' + place(P(18.0 - 2.7 * i, 0, 0), size=1 - .05 * abs(i - 2)) for i in range(6))
    pieces.append(piece('the basket of their legs', leg, copies=['places:\n' + '\n'.join('          - ' + h for h in herd), six], moves='{ rock: { by: 5, about: [0, 1, 0] } }'))
    paddle = []
    for sg in (-1, 1): paddle += [rod(P(0, sg * 1.4, 0), P(-1.0, sg * 2.0, -3.4), .46 * k, limbs, end=.34 * k), egg(P(-.8, sg * 2.0, -3.1), P(-3.6, sg * 2.7, -8.8), .52 * k, limbs), egg(P(-.9, sg * 1.8, -3.1), P(-2.4, sg * 1.5, -8.4), .46 * k, limbs)]
    five = 'places:\n' + '\n'.join('          - ' + place(P(x, 0, z - r * .72)) for x, z, r in back[:5])
    pieces.append(piece('the paddles that they swim with', paddle, copies=['places:\n' + '\n'.join('          - ' + h for h in herd), five], moves='{ rock: { by: 24, about: [0, 1, 0] } }'))
    # a moon jelly
    J, tilt = (62, -50, -34), put((0, 0, 0), pic(.94, .26, .20), pic(-.2, .55, -.8))
    jz = unit(pic(.30, .88, .30)); jx = unit(sub(pic(1, 0, .2), mul(jz, dot(pic(1, 0, .2), jz))))
    jy = cross(jz, jx); jelly = put(S(J, k), jx, jy, size=.95)
    here = 'places:\n          - ' + jelly
    pulse = '{ swell: 0.05, rock: { by: 3 }, in step: true }'
    pink = skin('#f08cc4', .25, glow=.30)
    pieces.append(piece('four rings in the jellyfish', [thread([P(10.2 + 5.3 * math.cos(math.radians(a)), 6.0 * math.sin(math.radians(a)), .6) for a in (145, 75, 0, -75, -145)], 1.25 * k, pink)], copies=[here, 'ring: { count: 4, radius: 0 }'], moves=pulse))
    pieces.append(piece('its fine canals', [rod(P(3, 0, -.4), P(25.2, 0, -1.2), .12 * k, skin('#d9f7ff', .3, glow=.16))], copies=[here, 'ring: { count: 20, radius: 0 }'], moves=pulse))
    pieces.append(piece('its fringe', [thread([P(26, 0, -1.4), P(27.2, .8, -8), P(25.6, -.5, -17)], .20 * k, skin('#c9f3ff', .3, glow=.26), end=.05 * k)], copies=[here, 'ring: { count: 44, radius: 0 }'], moves='{ swell: 0.05, wave: { toward: [1, 0.3, 0], aside: %s, long: %s, runs: 2 }, in step: true }' % (num(1.6 * k), num(16 * k))))
    pieces.append(piece('its arms', [thread([P(2.2, 0, -2), P(5.0, 1.8, -12), P(2.4, -1.4, -23), P(6.6, .8, -34)], 1.25 * k, skin('#e9d3f2', .3, glow=.22), end=.35 * k)], copies=[here, 'ring: { count: 4, radius: 0 }'], moves='{ swell: 0.05, wave: { toward: [1, 0.4, 0], aside: %s, long: %s, runs: 1 }, in step: true }' % (num(2.4 * k), num(26 * k))))
    pieces.append(piece('its edge', [thread([P(26 * math.cos(a), 26 * math.sin(a), -1.0) for a in [2 * math.pi * i / 8 for i in range(8)]], .62 * k, skin('#d2fbff', .2, glow=.55), closed=True)], copies=[here], moves=pulse))
    # a cloud of tiny copepods, and flecks that sink
    tiny = [egg(P(-1.35, 0, 0), P(1.35, 0, 0), .46 * k, skin('#ffa04a', .25, glow=.5)), rod(P(-1.2, 0, 0), P(-2.1, 0, -.05), .12 * k, red, end=.06 * k), rod(P(1.1, 0, 0), P(.3, 2.6, .1), .075 * k, red, end=.03 * k), rod(P(1.1, 0, 0), P(.3, -2.6, .1), .075 * k, red, end=.03 * k), ball(P(1.12, 0, .24), .14 * k, dark)]
    cloud = []
    while len(cloud) < 74:
        p = (rng.gauss(4, 46), rng.uniform(-88, 88), rng.gauss(4, 27))
        if abs(p[0]) > 106 or abs(p[2]) > 60 or norm(sub(p, PIN1)) < 13: continue
        cloud.append(place(S(p, k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 360), size=rng.uniform(.6, 1.15)))
    pieces.append(piece('a cloud of copepods', tiny, cloud, moves='{ stray: %s, rock: { by: 25 } }' % num(5 * k)))
    snow = [ball((0, 0, 0), .42 * k, skin('#dfe5d3', .8, glow=.06))]
    for i in range(9):
        d = mul(unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(.5, 1.25)); snow.append(ball(P(*d), rng.uniform(.14, .34) * k, skin('#dfe5d3' if i % 3 else '#b9b46a', .8, glow=.06)))
    fall = [place(P(rng.uniform(-108, 108), rng.uniform(-94, 94), rng.uniform(-70, 50)), (rng.random(), 1, rng.random()), rng.uniform(0, 360), size=rng.uniform(.5, 1.5)) for _ in range(34)]
    pieces.append(piece('flakes that sink', snow, fall, moves='{ stray: %s, rock: { by: 20 } }' % num(4 * k)))
    air = []
    while len(air) < 64:
        g = (rng.gauss(-46, 24), rng.uniform(-92, 60)) if len(air) < 34 else (rng.gauss(66, 22), rng.uniform(-92, 80))
        if abs(g[0]) > 108: continue
        s = .45 + 2.0 * rng.random() ** 3
        air.append(place(P(g[0], g[1], 60 - s * 1.0 - rng.expovariate(1 / 9)), (1, .3, .2), rng.uniform(0, 90), size=s))
    pieces.append(piece('bubbles under the waves', [ball((0, 0, 0), 1.0 * k, skin('#eefaff', .06, glow=.30))], air, moves='{ stray: %s }' % num(1.2 * k)))
    # the copepod in the middle of the front, as the next one shows it
    pieces += copepod(add(PIN1, COPE_AT), k, COPE, small=True, s=BIG)
    # what is clear in them
    shell = skin('#f0583c', .15, clear=.90, look='shelled', wide=3.6 * k)
    clear = [egg(P(x + 3.7, 0, z + .35), P(x - 3.5, 0, z - .5), r * k, shell) for x, z, r in back][::-1]
    clear += [egg(P(24.0, 0, .4), P(-1.5, 0, .5), 4.35 * k, shell), rod(P(-23.0, 0, -5.0), P(-29.5, 0, -8.2), .85 * k, shell, end=.2 * k)]
    for sg in (-1, 1): clear += [egg(P(-22.6, sg * 1.0, -5.0), P(-30.6, sg * 3.6, -8.4), 1.25 * k, shell), egg(P(-22.6, sg * .8, -5.2), P(-29.6, sg * 6.4, -8.0), 1.15 * k, shell), egg(P(21.8, sg * 1.5, -.9), P(27.2, sg * 2.7, -.6), .85 * k, shell)]
    pieces.append(piece('the clear shells of the krill', clear, herd, moves='{ stray: %s, rock: { by: 3 }, in step: true }' % num(2.2 * k)))
    pieces.append(piece('the bell of the jellyfish', [egg(P(0, 0, -8.5), P(0, 0, 9.5), 26 * k, skin('#cdf4fb', .1, clear=.90, look='rimmed')), egg(P(0, 0, -9), P(0, 0, 3.5), 21 * k, skin('#cdf4fb', .1, clear=.95, look='rimmed'))], copies=[here], moves=pulse))
    pieces.append(piece('water', [solid([P(x * HALF[0], y * HALF[1], z * HALF[2]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], skin('#30a9ad', .1, clear=.95, look='briny', wide=.01))]))
    note = """Sea water, as if a block had been sawn out of the sea. On top are its waves with a little foam, and beams of light slant down from
them. Red light is lost first on the way down, and blue goes deepest, so the water is green above and blue below. In it swim krill,
a moon jelly, and a cloud of copepods. Flakes sink from above, and bubbles hang under the waves.
Krill grow to about 6 cm, and these are 4.5 to 5 cm long. They are clear with red spots, have a green gut and large black eyes,
and carry lamps of their own along their bellies. In such a block of the true sea the colours would not differ so much, and it
would hold less life. How many of each there are, and where they are, was arranged by eye."""
    ev = ['{ source: block:matter/source/krill, sure: measured, facts: [pieces] }', '{ source: block:matter/source/lights-of-krill, sure: measured, facts: [pieces] }', '{ source: block:matter/source/red-is-lost-first, sure: measured, facts: [pieces] }', '{ source: block:matter/source/copepods-of-the-ocean, sure: measured, facts: [pieces] }', '{ source: block:matter/source/krill, sure: example }']
    words = [word('Krill', P(-50, -56, 34), wide=.36, narrow=.09), word('A moon jelly', P(62, -50, -4), wide=.36, narrow=.09), word('A copepod', P(0, -89, 12), wide=.12, narrow=.014)]
    t = spec('block:matter/sea/block', 'Sea water', note, R1, ('#021a26', '#256f80'), pieces, words, ev, nxt=('block:matter/sea/swarm', S(PIN1, k)))
    return t.replace(f'reach: {num(R1)}\n', f'reach: {num(R1)}\ntop: {num(.0675)}\nsurface: {{ wash: "#30a9ad", rough: 0.2, look: briny, wide: 0.01 }}\n')
