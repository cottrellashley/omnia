"""Writes the upper half of the way into the sea: a block of it, a copepod, a drop, and a diatom."""
import math, random, sys
from lib import *
MM, UM = 1e-3, 1e-6
def S(p, k): return [x * k for x in p]
def lerp(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]

# ---------------------------------------------------------------- the box of glass
R4 = 8.4e-5
BOX_R, BOX_H, PITCH = 70.0, 25.0, 2.0
PIN4 = (-9.0 * UM, 15.588 * UM, 23.72 * UM)   # In the middle of a chamber, where the rows run along x, and as deep as half the wall is thick.
GOLD = ["#b8700c", "#9d5b06", "#cc8816"]
def in_cut(x, y, more=0.0):
    a = math.degrees(math.atan2(y, x)); return abs(a + 90) < 45 + more
def spread(rng, make, apart, tries=9000, most=999):
    kept = []
    for _ in range(tries):
        q = make()
        if q is None: continue
        if all(sum((a - b) ** 2 for a, b in zip(q[0], o[0])) > apart * apart for o in kept): kept.append(q)
        if len(kept) >= most: break
    return kept
def golden(apart=8.6, seed=5):
    """Where the golden discs lie: under the glass, all round. Each is a place and the way that it faces."""
    rng = random.Random(seed); top = BOX_H - 5.2; side = BOX_R - 5.4
    def lid(sign):
        def f():
            a, r = rng.uniform(0, 2 * math.pi), (BOX_R - 9) * math.sqrt(rng.random())
            x, y = r * math.cos(a), r * math.sin(a)
            if sign > 0 and (in_cut(x, y, 2) or min(abs(x + y), abs(x - y)) / 1.414 < 4 and y < 2 or math.hypot(x, y) < 6): return None
            return ([x, y, sign * top + rng.uniform(-.8, .8)], [rng.uniform(-.2, .2), rng.uniform(-.2, .2), sign])
        return f
    def round_():
        a = rng.uniform(0, 2 * math.pi); z = rng.uniform(-top + 7, top - 7)
        x, y = side * math.cos(a), side * math.sin(a)
        if in_cut(x, y, 4): return None
        return ([x, y, z], [math.cos(a), math.sin(a), rng.uniform(-.2, .2)])
    return spread(rng, lid(1), apart) + spread(rng, round_, apart) + spread(rng, lid(-1), apart)
def box_corners(k, sides=30):
    return [S((BOX_R / math.cos(math.pi / sides) * math.cos(2 * math.pi * (n + .5) / sides), BOX_R / math.cos(math.pi / sides) * math.sin(2 * math.pi * (n + .5) / sides), z), k) for n in range(sides) for z in (-BOX_H, BOX_H)]
def arc(r, z, a, b, n): return [(r * math.cos(math.radians(a + (b - a) * i / (n - 1))), r * math.sin(math.radians(a + (b - a) * i / (n - 1))), z) for i in range(n)]
def box_pieces(at=(0, 0, 0), k=UM, small=False):
    """The diatom, round a place, as one piece each for its discs, its middle and its glass."""
    rng = random.Random(11); pieces = []
    discs = golden(10.4 if small else 8.7)
    for n, wash in enumerate(GOLD[:1] if small else GOLD):
        own = [d for i, d in enumerate(discs) if small or i % 3 == n]
        f = [egg((0, 0, -1.25 * k), (0, 0, 1.25 * k), (3.7 if not small else 4.3) * k, skin(wash if not small else '#d88e14', .28, glow=.12 if not small else .30, look='soft', wide=2.4 * k))]
        if not small: f.append(egg((.4 * k, .3 * k, -.75 * k), (.4 * k, .3 * k, 1.62 * k), 1.5 * k, skin(shade(wash, .72), .4, glow=.05)))
        pl = [place(add(at, S(p, k)), *z_to(d), size=rng.uniform(.84, 1.12)) for p, d in own]
        pieces.append(piece(f'golden discs {n + 1}' if not small else 'golden discs in the box', f, pl, moves=None if small else f'{{ stray: {num(.22 * k)}, rock: {{ by: 4 }} }}'))
    mid = []
    nuc = (0, -1.5, -1.0)
    c = lambda p: S(p, k)
    mid.append(ball(c(nuc), 7.6 * k, skin('#8f9fe6', .3, glow=.12, look='soft', wide=9 * k)))
    mid.append(ball(c(add(nuc, (-1.5, -3.6, 3.6))), 3.0 * k, skin('#5a68c8', .3, glow=.12)))
    for i in range(6 if small else 14):
        a = math.radians(rng.uniform(0, 360)); up = rng.uniform(-.75, .8)
        far = 1.0
        d = unit((math.cos(a), math.sin(a), up * .55))
        reach = min((BOX_R - 6) / max(math.hypot(d[0], d[1]), .01), (BOX_H - 5) / max(abs(d[2]), .001))
        end = add(nuc, S(d, reach))
        if in_cut(end[0], end[1], 3) and end[2] > -BOX_H + 9: end[2] = -BOX_H + 5.5
        half = add(lerp(nuc, end, .5), (rng.uniform(-8, 8), rng.uniform(-8, 8), rng.uniform(-3, 7)))
        mid.append(thread([c(nuc), c(half), c(end)] if not small else [c(nuc), c(end)], (.95 if not small else 1.1) * k, skin('#d9c583', .4, glow=.05), end=.32 * k))
        if not small and i % 2 == 0: mid.append(ball(c(add(half, (0, 0, .6))), rng.uniform(1.2, 2.1) * k, skin('#f29a2e', .12, glow=.2)))
    pieces.append(piece('its nucleus on threads', mid, [place(at)]))
    glass = skin('#d8fbf0', .2, glow=.12, look='rimmed')
    rim = []
    n = 13 if not small else 8
    rim.append(thread([c(p) for p in arc(BOX_R, BOX_H - .4, -45, 225, n)], 1.05 * k, glass))
    rim.append(thread([c(p) for p in arc(BOX_R, -BOX_H + .4, 0, 360, n + 1)[:-1]], 1.05 * k, glass, closed=True))
    if not small:
        rim.append(thread([c(p) for p in arc(BOX_R + .1, .08 * BOX_H, -45, 225, n)], .6 * k, glass))
    for a in (-45, -135):
        u = (math.cos(math.radians(a)), math.sin(math.radians(a)))
        rim.append(rod(c((0, 0, BOX_H - .5)), c((BOX_R * u[0], BOX_R * u[1], BOX_H - .5)), .55 * k, glass))
        rim.append(rod(c((BOX_R * u[0], BOX_R * u[1], BOX_H - .4)), c((BOX_R * u[0], BOX_R * u[1], -BOX_H + .4)), .6 * k, glass))
    pieces.append(piece('the rims of its glass', rim, [place(at)]))
    if not small:
        pegs = []
        for i in range(34):
            a = -40 + 260 * i / 33
            u = (math.cos(math.radians(a)), math.sin(math.radians(a)))
            pegs.append(place(add(at, c((BOX_R * u[0] * .955, BOX_R * u[1] * .955, BOX_H)))))
        pieces.append(piece('small tubes along its rim', [rod((0, 0, 0), (0, 0, 1.5 * k), .45 * k, skin('#d8fbf0', .15, glow=.4), end=.75 * k)], pegs))
    pieces.append(piece('its two lids of glass', [solid(box_corners(k), skin('#bff3e4', .1, clear=.9, look='lidded', wide=PITCH * k))], [place(at)]))
    return pieces
def diatom():
    note = """A diatom, a single cell that lives in a box of glass. It has two lids, one over the other, like a box for a cheese. Six-sided
chambers cover them, in rows that run out from the middle. Here a quarter is cut out, so that one sees what lives in it:
golden discs that catch the light, and the nucleus, which hangs on threads in the middle of a clear hollow.
The box is a Coscinodiscus. They are 40 to 500 thousandths of a millimetre wide, and this one is 140. From the middle of one
chamber to the next it is 2 thousandths of a millimetre, as was measured. How thick the glass is drawn, how many discs there
are, how high the box is, the cut and the colours are arranged by eye. Thin layers of glass do shimmer, and here a little more."""
    ev = ['{ source: block:matter/source/layers-of-coscinodiscus, sure: measured, facts: [pieces] }',
          '{ source: block:matter/source/coscinodiscus-granii, sure: measured, facts: [pieces] }',
          '{ source: block:matter/source/coscinodiscus-in-light, sure: measured, facts: [reach] }',
          '{ source: block:matter/source/coscinodiscus-granii, sure: example }']
    words = [word('Golden discs that catch light', (-30 * UM, 38 * UM, 20 * UM), wide=1.9e-4, narrow=6e-5), word('Its nucleus', (0, -1.5 * UM, 7 * UM), wide=1.5e-4, narrow=4.5e-5), word('Chambers of glass', (22 * UM, 26 * UM, 25 * UM), wide=1.0e-4, narrow=1.4e-5)]
    return spec('block:matter/sea/diatom', 'A box of glass that lives', note, R4, ('#07282e', '#3f9a8c'), box_pieces(), words, ev, nxt=(NEXT4, PIN4))
NEXT4 = 'block:matter/sea/shell'
