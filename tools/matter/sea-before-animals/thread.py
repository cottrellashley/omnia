# ---------------------------------------------------------------- a short piece of one thread, in thousandths of a millimetre
R_THREAD = 4.4e-5
WIDE, CELL, CELLS = 9.5, 4.2, 17
ALONG = unit(pic(.66, -.24, .71))
OPEN = pic(21, -8, 24)
# How the bacterium of the pond lies in its own sample, and where it swims here: a little above the thread.
SWIMS = '{ about: [-0.698, 0.00676, -0.716], by: 167.3 }'
def on_thread(back, out=0.0, turn=0.0):
    """A place so far back from the open end, and so far out from the middle of the thread."""
    side = unit(cross(ALONG, pic(0, 0, 1))); front = unit(cross(side, ALONG)); a = math.radians(turn)
    return add(add(OPEN, mul(ALONG, -back)), add(mul(front, out * math.cos(a)), mul(side, out * math.sin(a))))
PIN_THREAD = on_thread(34, 14.2, 8)
GREENS = ('#1f9c7c', '#2bae84', '#178a74')
def cells(at, k, first=0, glow=.12):
    """The closed cells, as a stack of discs with a round one at the end. `at` says where the middle of it all lies."""
    P = lambda p: S(add(at, p), k); f = []
    for i in range(first, CELLS):
        mid = on_thread((i + .5) * CELL); last = i == CELLS - 1
        half = 4.6 if not last else 3.6
        f.append(egg(P(sub(mid, mul(ALONG, half))), P(add(mid, mul(ALONG, half))), WIDE * k * (1 if not last else .9), skin(GREENS[i % 3], .32, glow=glow)))
    return f
def piece_of_thread():
    k = UM; P = lambda *p: S(p, k); pieces = []; rng = random.Random(5)
    about, by = z_to(ALONG)
    lies = lambda back: 'places:\n          - ' + place(S(on_thread(back), k), about, by)
    pieces.append(piece('its closed cells', cells((0, 0, 0), k, first=2)))
    # The two cells at the open end, each told round z.
    sheet = [solid([P(x, y, z) for x in (3.9, 8.7) for y in (-.11, .11) for z in (-1.55, 1.55)], skin('#16b894', .3, glow=.22)),
             solid([P(x, y, z) for x in (5.4, 8.8) for y in (.62, .80) for z in (-1.5, 1.4)], skin('#5fc83c', .3, glow=.2))]
    two = 'places:\n' + '\n'.join('          - ' + place(S(on_thread((i + .5) * CELL), k), about, by) for i in (0, 1))
    pieces.append(piece('sheets that catch the light', sheet, copies=[two, 'ring: { count: 22, radius: 0 }']))
    pieces.append(piece('its long thread of DNA', [tangle(3.3 * k, 150 * k, .55 * k, .10 * k, 7, skin('#ffd9b0', .35, glow=.28), long=1.3 * k)], copies=[two]))
    grains = []
    for i in range(20):
        a, r = rng.uniform(0, 2 * math.pi), rng.uniform(2.2, 8.0)
        grains.append(ball(P(r * math.cos(a), r * math.sin(a), rng.choice((-1.75, 1.75))), rng.uniform(.22, .46) * k, skin('#ffb52e', .25, glow=.3)))
    pieces.append(piece('grains of what it keeps', grains, copies=[two]))
    boxes = [ball(P(2.6 * math.cos(a) + .3, 2.6 * math.sin(a), z), .42 * k, skin('#b48cff', .3, glow=.25)) for a, z in ((.5, .6), (1.9, -.5), (3.3, .4), (4.4, -.7), (5.6, .2))]
    pieces.append(piece('boxes that catch carbon', boxes, copies=[two]))
    # Others that live on what the thread gives off.
    guests = [place(S(on_thread(rng.uniform(17, 64), 11.7 + .2, rng.uniform(-75, 75)), k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 180), size=rng.uniform(.8, 1.7)) for _ in range(26)]
    pieces.append(piece('bacteria that sit on it', [rod(P(0, 0, -.5), P(0, 0, .5), .27 * k, skin('#e0b48a', .4, glow=.1))], guests))
    near = [place(S(add(PIN_THREAD, mul(unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(4, 11))), k), unit([rng.gauss(0, 1) for _ in range(3)]), rng.uniform(0, 180)) for _ in range(9)]
    near = [one for one in near]
    pieces.append(piece('bacteria near by', [rod(P(0, 0, -.3), P(0, 0, .3), .15 * k, skin('#b9b48c', .45, glow=.05))], near, moves='{ stray: %s, rock: { by: 50 } }' % num(.7 * k)))
    here = ['{ at: %s, turned: %s }' % (vec(S(PIN_THREAD, k)), SWIMS)]
    pieces.append(piece('the bacterium that opens next', [rod(P(0, 0, -.3), P(0, 0, .3), .112 * k, skin('#b9786a', .5)), thread([P(0, 0, .45), P(.03, .02, .62), P(.09, -.07, .9), P(-.06, -.1, 1.2), P(-.08, .08, 1.47)], .018 * k, skin('#d9cfae', .4), end=.012 * k)], here))
    pieces.append(piece('its clear skin', [rod(P(0, 0, -.3), P(0, 0, .3), .15 * k, skin('#d8c6a2', .42, clear=.8, look='rimmed'))], here))
    wall = skin('#8ff0cf', .16, clear=.90, look='rimmed')
    pieces.append(piece('the clear walls of the open cells', [egg(P(0, 0, -2.9), P(0, 0, 2.9), WIDE * k, wall)], copies=[two]))
    pieces.append(piece('the sleeve that it glides in', [rod(S(on_thread(2 * CELL + 6.7), k), S(on_thread(CELLS * CELL - 7), k), 11.6 * k, skin('#c9f5ee', .14, clear=.95, look='rimmed'))]))
    note = """A short piece of a thread of cells, by which such threads spread. The cells are flat discs, like coins in a roll, and each new
one comes from a disc that splits. The piece broke off at its near end, so one looks into the last two discs. Sheets that catch
sunlight stand in them like the spokes of a wheel. In the middle lie the long thread of DNA and the boxes in which carbon dioxide
is caught, and near the walls between the cells lie grains of what the cell keeps for later. Round the thread is a clear
sleeve of slime, in which it glides. Small bacteria sit on it, and live on what it gives off.
It is drawn after living cyanobacteria. Threads as wide as this one, of 4 to 20 thousandths of a millimetre, are in rocks 3,465
million years old. Whether those lived on light, and whether they are traces of life at all, is disputed. How many sheets, grains
and bacteria there are, and the colours, are arranged by eye."""
    ev = ['{ source: block:matter/source/threads-of-the-first-seas, sure: disputed, facts: [pieces] }', '{ source: block:matter/source/sheets-of-cyanobacteria, sure: measured, facts: [pieces] }', '{ source: block:matter/source/guide-to-cyanobacteria, sure: measured, facts: [pieces] }', '{ source: block:matter/source/sheets-of-cyanobacteria, sure: example }']
    words = [word('Sheets that catch light', S(add(on_thread(1), pic(9, 7, 0)), k), wide=1.1e-4, narrow=2.4e-5), word('One cell', S(on_thread(44, 13, -40), k), wide=1.1e-4, narrow=2.4e-5), word('Bacteria', S(add(PIN_THREAD, pic(0, 3, 0)), k), wide=6e-5, narrow=9e-6)]
    return spec('block:matter/sea/early-thread', 'A thread of cells that live on light', note, R_THREAD, ('#02191f', '#2b7f76'), pieces, words, ev, nxt=('block:matter/water/bacterium', S(PIN_THREAD, k)), beat=.08)
