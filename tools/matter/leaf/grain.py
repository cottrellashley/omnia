"""A green grain, a stack of the discs in it, and a bit of their skins."""
import math
import numpy as np
from sample import Look, Piece, UM, NM, turn_between, matrix_of, about_from

# --- a green grain, in thousandths of a millimetre
WIDE, THICK = 2.25, 1.05
STEP = 0.0243  # From one disc of a stack to the next: a disc is 0.0211 thick, and 0.0032 lie between two.
DISC = 0.232  # Half as wide as a disc.

OUTER = Look("#cfe9a4", rough=0.42, clear=0.87, look="rimmed")
INNER = Look("#d6ecb4", rough=0.42, clear=0.95, look="rimmed")
DISCS = [Look(wash, rough=0.42, look="soft", wide=6.0e-7) for wash in ("#3f8f1a", "#4a9e22", "#377f16")]
SHEETS = Look("#7fbb46", rough=0.45, look="soft", wide=6.0e-7)
STARCH = Look("#f1eee2", rough=0.3, look="soft", wide=1.6e-6)
OIL = Look("#e8b13c", rough=0.2)
THREADS = Look("#9fb7e6", rough=0.5)
NEIGHBOURS = Look("#5fae2b", rough=0.5, look="beaded", wide=3.4e-5)


class Grain:
    def __init__(self):
        own = np.random.default_rng(61)
        self.starch = [(np.array([-0.95, 0.62, 0.05]), (0.52, 0.3), 24), (np.array([0.98, 0.35, -0.22]), (0.44, 0.27), -38)]
        self.stacks = []
        # The one that opens stands near the front, high up.
        first = np.array([0.18, -0.92, 0.52])
        self.stacks.append((first, 10, (0, 0, 1), 0.0))
        for _ in range(40000):
            if len(self.stacks) > 66:
                break
            count = int(np.clip(round(own.gamma(5.0, 2.1)), 4, 20))
            at = own.uniform([-WIDE, -WIDE, -THICK], [WIDE, WIDE, THICK])
            half = count * STEP / 2
            far = math.hypot(at[0], at[1]) + DISC * 1.15
            if (far / WIDE) ** 2 + ((abs(at[2]) + half) / THICK) ** 2 > 0.93:
                continue
            if any(np.linalg.norm((at - s)[:2]) < size[0] + DISC + 0.03 and abs(at[2] - s[2]) < size[1] + half for s, size, _ in self.starch):
                continue
            if any(np.linalg.norm((at - other)[:2]) < 2.1 * DISC and abs(at[2] - other[2]) < half + n * STEP / 2 + 0.05 for other, n, _, _ in self.stacks):
                continue
            lean = own.normal(0, 7, 2)
            axis, by = turn_between((0, 0, 1), (math.sin(math.radians(lean[0])), math.sin(math.radians(lean[1])), 1))
            self.stacks.append((at, count, axis, by))
        self.own = own


def grain(told, others):
    """`others` are the grains round this one, as the sample before it has them: where each lies from here, and how."""
    own = np.random.default_rng(62)
    pieces = [
        Piece("its outer skin", UM).egg((0, 0, -THICK), (0, 0, THICK), WIDE, OUTER),
        Piece("its inner skin", UM).egg((0, 0, -THICK * 0.965), (0, 0, THICK * 0.965), WIDE * 0.985, INNER),
    ]
    for count in sorted({n for _, n, _, _ in told.stacks}):
        stack = Piece(f"stacks of {count} discs", UM)
        look = DISCS[count % 3]
        for nth in range(count):
            z = (nth - (count - 1) / 2) * STEP
            aside = own.normal(0, 0.006, 2)
            wide = DISC * own.uniform(0.95, 1.03)
            stack.egg((aside[0], aside[1], z - 0.0112), (aside[0], aside[1], z + 0.0112), wide, look)
        for at, n, axis, by in told.stacks:
            if n == count:
                stack.place(at, axis, by)
        pieces.append(stack)
    # Sheets run from stack to stack, each at the height of one of the discs.
    sheets = Piece("the sheets between them", UM, digits=5)
    made = 0
    for i, (a, na, *_ ) in enumerate(told.stacks):
        near = sorted(range(len(told.stacks)), key=lambda j: np.linalg.norm(told.stacks[j][0] - a))[1:5]
        for j in near:
            if j < i:
                continue
            b, nb, *_ = told.stacks[j]
            low, high = max(a[2] - na * STEP / 2, b[2] - nb * STEP / 2), min(a[2] + na * STEP / 2, b[2] + nb * STEP / 2)
            level = np.linalg.norm((b - a)[:2])
            if level > 1.05 or level < 0.3:
                continue
            many = 2 if high - low > 0.09 else 1
            for _ in range(many):
                za = own.uniform(a[2] - 0.42 * na * STEP, a[2] + 0.42 * na * STEP)
                zb = own.uniform(b[2] - 0.42 * nb * STEP, b[2] + 0.42 * nb * STEP)
                if abs(za - zb) > 0.3 * level:
                    zb = za + math.copysign(0.3 * level, zb - za)
                along = (b - a)[:2] / level
                aside = np.array([-along[1], along[0]])
                wa, wb = own.uniform(0.09, 0.19, 2)
                corners = []
                for end, z, w in ((a[:2] + along * 0.12, za, wa), (b[:2] - along * 0.12, zb, wb)):
                    for side in (-1, 1):
                        for up in (-0.0075, 0.0075):
                            corners.append((*(end + side * w * aside), z + up))
                sheets.solid(corners, SHEETS)
                made += 1
    pieces.append(sheets)
    starch = Piece("starch", UM)
    for at, (wide, half), turn in told.starch:
        a = math.radians(turn)
        way = np.array([0.25 * math.cos(a), 0.25 * math.sin(a), 1.0])
        way = way / np.linalg.norm(way) * half
        starch.egg(at - way, at + way, wide, STARCH)
    pieces.append(starch)
    oil = Piece("drops of oil", UM, moves="{ stray: 2.5e-8 }").ball((0, 0, 0), 0.05, OIL)
    placed = 0
    while placed < 26:
        at = own.uniform([-WIDE, -WIDE, -THICK], [WIDE, WIDE, THICK])
        if (math.hypot(at[0], at[1]) / WIDE) ** 2 + (at[2] / THICK) ** 2 > 0.8:
            continue
        if any(np.linalg.norm((at - s)[:2]) < 0.29 and abs(at[2] - s[2]) < n * STEP / 2 + 0.05 for s, n, _, _ in told.stacks):
            continue
        oil.place(at, size=own.uniform(0.7, 1.5))
        placed += 1
    pieces.append(oil)
    dna = Piece("threads that hold its plan", UM)
    for nth, at in enumerate(((-0.35, -0.95, -0.42), (0.95, -0.55, 0.3), (-1.25, -0.35, 0.28), (0.2, 0.9, 0.35))):
        dna.tangle(0.13, 2.6, 0.05, 0.006, THREADS, seed=nth + 3)
        break
    for at in ((-0.35, -0.95, -0.42), (0.95, -0.55, 0.3), (-1.25, -0.35, 0.28), (0.2, 0.9, 0.35)):
        dna.place(at)
    pieces.append(dna)
    if others:
        beside = Piece("the grains beside it", UM, way="makes way").egg((0, 0, -THICK), (0, 0, THICK), WIDE, NEIGHBOURS)
        for at, axis, by, size in others:
            beside.place(at, axis, by, size)
        pieces.append(beside)
    return pieces


# --- a stack of discs, in millionths of a millimetre
RADIUS, HALF = 217.0, 10.55
LAYER = 24.3
MEMBRANE = 5.1
FACE = [Look(wash, rough=0.45, look="beaded", wide=1.7e-6) for wash in ("#5aa82c", "#62b233", "#529d27")]
RIM = Look("#79bd45", rough=0.4, look="beaded", wide=1.0e-6)
CUT = Look("#cfe58c", rough=0.5, look="beaded", wide=3.4e-7)
FRET = Look("#86c24f", rough=0.45, look="beaded", wide=1.7e-6)
WHEEL = Look("#e3a77a", rough=0.5, look="soft", wide=2.0e-8)
FIRST = Look("#2f8f6a", rough=0.5, look="soft", wide=2.2e-8)
MESSENGER = Look("#5c8fe0", rough=0.4)
SPLITTER = Look("#c98d5a", rough=0.5, look="soft", wide=5.0e-9)


def arc(radius, start, end, count):
    return [(radius * math.cos(t), radius * math.sin(t)) for t in np.linspace(start, end, count)]


def cut_ring(radius, front, count):
    """The rim of a disc behind a straight cut at y = front, from its right end round the back to the left one."""
    start = math.asin(front / radius)
    return arc(radius, start, math.pi - start, count)


def stack():
    own = np.random.default_rng(71)
    pieces = []
    count = 10
    # The upper discs are cut away in steps, so that one looks into them. The way goes on where the first whole one lies open.
    # The upper skin of the second is cut further back than its lower one. So one sees the inner side of that.
    cuts = {9: (75.0, 75.0), 8: (4.0, -92.0), 7: (-158.0, -158.0)}
    whole = Piece("whole discs", NM)
    turns = np.linspace(0, 2 * math.pi, 26, endpoint=False)
    whole.solid([(RADIUS * math.cos(t), RADIUS * math.sin(t), z) for t in turns for z in (-HALF, HALF)], FACE[0])
    whole.thread([(RADIUS * math.cos(t), RADIUS * math.sin(t), 0) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)], HALF, RIM, closed=True)
    for nth in range(7):
        aside = own.normal(0, 4, 2)
        whole.place((aside[0], aside[1], (nth - 4.5) * LAYER), (0, 0, 1), own.uniform(0, 360), own.uniform(0.97, 1.03))
    pieces.append(whole)
    for nth, (upper, lower) in cuts.items():
        z0 = (nth - 4.5) * LAYER
        disc = Piece(f"disc {nth + 1} cut open", NM)
        for front, low, high, look in ((upper, HALF - MEMBRANE, HALF, FACE[nth % 3]), (lower, -HALF, -HALF + MEMBRANE, FACE[(nth + 1) % 3])):
            disc.solid([(x, y, z0 + z) for x, y in cut_ring(RADIUS, front, 22) for z in (low, high)], look)
            # The cut edges are pale, as the skins themselves are.
            far = math.sqrt(RADIUS**2 - front**2) - 1.0
            middle = (low + high) / 2
            disc.solid([(x, y, z0 + z) for x in (-far, far) for y in (front - 0.7, front + 0.5) for z in (middle - MEMBRANE / 2 + 0.25, middle + MEMBRANE / 2 - 0.25)], CUT)
        disc.thread([(x, y, z0) for x, y in cut_ring(RADIUS, upper, 16)], HALF, RIM)
        pieces.append(disc)
    messengers = Piece("messengers between the skins", NM, moves="{ stray: 6.0e-9 }").ball((0, 0, 0), 2.0, MESSENGER)
    for nth, (front, _) in cuts.items():
        far = math.sqrt(RADIUS**2 - front**2) - 14
        for x in np.arange(-far, far, 26.0):
            messengers.place((x + own.uniform(-9, 9), front + own.uniform(2, 13), (nth - 4.5) * LAYER + own.uniform(-1.4, 1.4)))
    # On the inner side of a skin the parts that split water stand out, two by two.
    splitters = Piece("parts that split water", NM)
    for side in (-1, 1):
        splitters.ball((side * 4.6, 0, 1.6), 3.1, SPLITTER).ball((side * 7.4, 1.2, 0.6), 2.2, SPLITTER)
    upper, lower = cuts[8]
    level = (8 - 4.5) * LAYER - HALF + MEMBRANE
    kept = []
    for _ in range(6000):
        x, y = own.uniform(-RADIUS, RADIUS), own.uniform(lower + 6, upper - 3)
        if math.hypot(x, y) > RADIUS - 12 or any(np.linalg.norm(np.array([x, y]) - other) < 21 for other in kept):
            continue
        kept.append(np.array([x, y]))
        splitters.place((x, y, level), (0, 0, 1), own.uniform(0, 180))
    pieces.append(splitters)
    pieces.append(messengers)
    # Sheets leave the stack for the next ones.
    frets = Piece("sheets to other stacks", NM, digits=5)
    edges = []
    for nth, turn, wide, up in ((0, 200, 120, -10), (1, 335, 105, -20), (2, 95, 130, 8), (3, 18, 110, 14), (3, 160, 115, -12), (5, 62, 120, 16), (6, 190, 110, 20), (6, 345, 95, 8), (7, 128, 115, 18), (8, 40, 105, 22)):
        a = math.radians(turn)
        out = np.array([math.cos(a), math.sin(a)])
        aside = np.array([-out[1], out[0]])
        z = (nth - 4.5) * LAYER
        near, far = out * (RADIUS * 0.86), out * 520
        corners = []
        for end, w, z_ in ((near, wide * 0.72, z), (far, wide, z + up)):
            for side in (-1, 1):
                for h in (-HALF + 0.6, HALF - 0.6):
                    corners.append((*(end + side * w * aside), z_ + h))
        frets.solid(corners, FRET)
        edges.append((near, far, aside, wide, z, up, out))
    pieces.append(frets)
    # On the sheets, and on the uppermost disc, stand the wheels that make the fuel of the cell.
    wheel = Piece("wheels that make fuel", NM).ball((0, 0, 12.5), 4.9, WHEEL).rod((0, 0, 0), (0, 0, 8), 1.2, WHEEL).rod((0, 0, -1.0), (0, 0, 1.4), 2.9, WHEEL)
    first = Piece("the first of the two light traps", NM).egg((0, 0, -4.4), (0, 0, 4.4), 7.8, FIRST)
    spots = []

    def settle(place, up):
        if any(np.linalg.norm(np.array(place) - other) < 19 for other in spots):
            return
        spots.append(np.array(place))
        if own.uniform() < 0.42:
            wheel.place(place, *turn_between((0, 0, 1), up))
        else:
            first.place(place, *turn_between((0, 0, 1), up))

    for near, far, aside, wide, z, up, out in edges:
        steep = up / (520 - RADIUS * 0.86)
        normal = np.array([-steep * out[0], -steep * out[1], 1])
        for _ in range(46):
            share, side = own.uniform(0.18, 0.98), own.uniform(-0.88, 0.88)
            w = wide * (0.72 + 0.28 * share)
            at = near + (far - near) * share + side * w * aside
            if np.linalg.norm(at) < RADIUS + 22:
                continue
            settle((at[0], at[1], z + up * share + HALF - 0.6), normal)
    for _ in range(500):
        turn, far = own.uniform(0, 2 * math.pi), 205 * math.sqrt(own.uniform())
        at = (far * math.cos(turn), far * math.sin(turn))
        if at[1] > cuts[9][0] + 10:
            settle((*at, 4.5 * LAYER + HALF), (0, 0, 1))
    pieces += [wheel, first]
    # Where the way goes on: on the inner side of the skin that lies open.
    pin = (8.0, -47.0, level - MEMBRANE / 2)
    return pieces, pin
