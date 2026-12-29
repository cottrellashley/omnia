"""The cut through the layers of a leaf: its skins, its green cells and a vein. And one of the green cells, opened."""
import math
import numpy as np
from sample import Look, Piece, Sample, UM, turn_between
from leaf_spread import cells_of, drawn_in, relaxed, without_short_sides

# All in thousandths of a millimetre. The leaf is 298 thick, and the green cells take 215 of that.
WIDE, DEEP, TOP = 222.0, 146.0, 149.0
UPPER, ROWS, LOOSE, LOWER = 107.0, 47.0, -13.0, -110.0
VEIN = (112.0, 0.0, 34.0)  # Where it runs along y: x, z and its radius.
PEELED = -DEEP + 46  # Before this the upper skin is taken off.
CELL = (6.35, 23.4)  # The radius of an upright cell, and half of its length without its round ends.

SKIN = Look("#84b248", rough=0.2, glow=0.02, look="soft", wide=1.4e-4)
UNDER = Look("#93b36a", rough=0.45, look="soft", wide=5.0e-5)
UPRIGHT = [Look(wash, rough=0.5, look="beaded", wide=3.9e-4) for wash in ("#74b833", "#67a92c", "#82c43f")]
LOOSE_ONES = [Look(wash, rough=0.55, look="beaded", wide=3.9e-4) for wash in ("#86b84e", "#95c45c")]
GUARD = Look("#6aa93c", rough=0.5, look="beaded", wide=2.4e-4)
CORE = Look("#131f0b", rough=1.0)
SHEATH = Look("#d5e0ab", rough=0.35, look="soft", wide=3.0e-5)
WOOD = Look("#e8cf98", rough=0.45, look="wound", wide=1.1e-4)
HOLLOW = Look("#2a1f10", rough=1.0)
SIEVE = Look("#efe6c0", rough=0.45, look="soft", wide=2.0e-5)


def in_vein(x, z, more=0.0):
    return (x - VEIN[0]) ** 2 + (z - VEIN[1]) ** 2 < (VEIN[2] + more) ** 2


class Leaf:
    """All that has been laid out, so that the next sample finds the same cells round the one it opens."""

    def __init__(self):
        self.upright = []
        self.loose = []


def upright_cells(leaf):
    for nth, (high, low, seed) in enumerate(((UPPER, ROWS, 21), (ROWS, LOOSE, 22))):
        own = np.random.default_rng(seed)
        count = int(4 * WIDE * DEEP / (0.866 * 14.2**2))
        places = relaxed(count, WIDE - 0.4, DEEP - 0.4, own, 34)
        for x, y in places:
            if min(WIDE - abs(x), DEEP - abs(y)) > (74 if nth == 0 and y < 0 else 40):
                continue
            z = 0.5 * (high + low) + own.uniform(-1.4, 1.4)
            if in_vein(x, z - 20, 5) or in_vein(x, z, 5):
                continue
            lean = own.normal(0, 1.8, 2)
            axis, by = turn_between((0, 0, 1), (math.sin(math.radians(lean[0])), math.sin(math.radians(lean[1])), 1))
            leaf.upright.append((int(own.integers(3)), np.array([x, y, z]), axis, by, own.uniform(0.95, 1.03)))


def pieces_of_upright(cells):
    some = [Piece(f"upright cells {letter}", UM).rod((0, 0, -CELL[1]), (0, 0, CELL[1]), CELL[0], look) for letter, look in zip("abc", UPRIGHT)]
    for which, at, axis, by, size in cells:
        some[which].place(at, axis, by, size)
    return [piece for piece in some if piece.copies]


def layers(leaf):
    pieces = []
    # A core that nobody sees into: the cells are laid only so deep as an eye can look between them.
    core = Piece("the dark between", UM).block((WIDE - 34, DEEP - 34, 0.5 * (UPPER - LOWER) - 16), 6, CORE)
    core.place((0, 0, 0.5 * (UPPER + LOWER) - 4))
    pieces.append(core)

    def skin(name, look, low, high, count, seed, outside, holes=(), peeled=None, rim=None):
        own = np.random.default_rng(seed)
        places = relaxed(count, WIDE, DEEP, own, 40, holes)
        piece = Piece(name, UM)
        for nth, corners in enumerate(cells_of(places, WIDE, DEEP)):
            if nth < len(holes) or (peeled is not None and places[nth][1] < peeled + own.uniform(-6, 6)):
                continue
            inland = min(WIDE - abs(corners[:, 0]).max(), DEEP - abs(corners[:, 1]).max())
            if rim is not None and inland > rim:
                continue
            corners = without_short_sides(corners, 5.0)
            thick = high - low
            inner, outer = (low, high) if outside > 0 else (high, low)
            bulge = own.uniform(0.0, 2.0)
            rings = [(1.6, inner), (0.4, inner + outside * 2.5), (0.4, outer - outside * 8.5), (3.2, outer - outside * (3.6 - bulge)), (8.5, outer - outside * (2.0 - bulge))]
            if inland > 1 and peeled is not None and places[nth][1] > peeled + 40:
                # Nobody sees the lower part of a cell that has others all round it.
                rings = [(0.4, outer - outside * 15), (3.0, outer - outside * (3.4 - bulge)), (8.5, outer - outside * (1.8 - bulge))]
            elif rim is not None:
                # Of the lower skin the upper side and the rim are seen, and never the lower side.
                rings = [(0.4, inner), (0.4, outer - outside * 5), (3.4, outer)]
            elif len(corners) > 6:
                del rings[3]
            piece.solid([(x, y, z) for by, z in rings for x, y in drawn_in(corners, by)], look)
        return piece

    pieces.append(skin("the upper skin", SKIN, UPPER, TOP, 118, 11, 1, peeled=PEELED))
    pieces += pieces_of_upright(leaf.upright)

    # The loose cells below them, with arms that touch, and air between.
    own = np.random.default_rng(31)
    arms = []
    for letter, look in zip("ab", LOOSE_ONES):
        piece = Piece(f"loose cells {letter}", UM).ball((0, 0, 0), 7.2, look)
        for way in np.linalg.qr(own.normal(size=(3, 3)))[0]:
            side = own.choice([-1, 1])
            piece.rod((0, 0, 0), tuple(side * way * own.uniform(8.5, 11.0)), 5.4, look, 4.6)
        arms.append(piece)
    kept = []
    for _ in range(60000):
        x, y = own.uniform([-WIDE + 9, -DEEP + 9], [WIDE - 9, DEEP - 9])
        z = own.uniform(LOWER + 8, LOOSE - 6)
        if min(WIDE - abs(x), DEEP - abs(y)) > 46 or in_vein(x, z, 10):
            continue
        at = np.array([x, y, z])
        if kept and np.min(np.sum((np.array(kept) - at) ** 2, axis=1)) < 16.8**2:
            continue
        kept.append(at)
    for at in kept:
        way = own.normal(size=3)
        arms[own.integers(2)].place(at, way / np.linalg.norm(way), own.uniform(0, 180), own.uniform(0.85, 1.1))
    pieces += arms

    # The lower skin has the pores, each between two cells that open and close it.
    pores = np.random.default_rng(41).uniform([-WIDE + 24, -DEEP + 20], [WIDE - 24, DEEP - 20], (400, 2))
    chosen = [np.array([-74.0, -DEEP + 16])]
    for at in pores:
        if len(chosen) < 29 and min(np.linalg.norm(at - other) for other in chosen) > 46:
            chosen.append(at)
    # Nobody ever sees a sample from below, so only the rim of the lower skin is laid.
    pieces.append(skin("the lower skin", UNDER, -TOP, LOWER, 150, 12, -1, chosen, rim=30))
    guards = Piece("the lips of the pores", UM)
    for side in (-1, 1):
        guards.thread([(side * 2.0, -12.0, 0), (side * 6.6, -6.4, 0), (side * 7.6, 0, 0), (side * 6.6, 6.4, 0), (side * 2.0, 12.0, 0)], 5.0, GUARD)
    for nth, (x, y) in enumerate(chosen):
        if min(WIDE - abs(x), DEEP - abs(y)) > 50:
            continue
        guards.place((x, y, -TOP + 7), (0, 0, 1), 0 if nth == 0 else own.uniform(0, 180))
    pieces.append(guards)

    # A vein: a sheath of clear cells, in it tubes that bring water, with rings of wood, and below them those that lead sugar away.
    x0, z0, radius = VEIN
    sheath = Piece("the sheath of the vein", UM).rod((0, -11, 0), (0, 11, 0), 8.4, SHEATH)
    for nth in range(13):
        turn = 2 * math.pi * nth / 13
        for step in range(10):
            y = -DEEP + 19.6 + 30.5 * step + (6 if nth % 2 else 0)
            if y + 19 < DEEP + 4:
                sheath.place((x0 + radius * math.cos(turn), y, z0 + radius * math.sin(turn)))
    pieces.append(sheath)
    # Each stands along z in its piece, because the rings run round that axis. A turn lays it along y.
    ring = [(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)]
    tube = Piece("tubes of wood", UM)
    tube.solid([(5 * a, 5 * b, z_) for a, b in ring for z_ in (-(DEEP - 1), DEEP - 1)], WOOD)
    tube.solid([(3.6 * a, 3.6 * b, z_) for a, b in ring for z_ in (-(DEEP - 0.5), DEEP - 0.5)], HOLLOW)
    for x, z in ((-10, 15), (1, 18.5), (12, 14.5), (-17.5, 6), (-6, 5.5), (5.2, 7), (16, 4.5)):
        tube.place((x0 + x, 0, z0 + z), (1, 0, 0), 90)
    pieces.append(tube)
    sieve = Piece("tubes for sugar", UM).rod((0, -DEEP + 3, 0), (0, DEEP - 3, 0), 2.7, SIEVE)
    bed = []
    while len(bed) < 34:
        turn, far = math.pi + math.pi * own.uniform(0.0, 1.0), 22.5 * math.sqrt(own.uniform(0.0, 1))
        at = np.array([far * math.cos(turn), -1.5 + far * math.sin(turn)])
        if len(bed) and min(np.linalg.norm(at - other) for other in bed) < 4.1:
            if own.uniform() > 0.004:
                continue
        bed.append(at)
    for x, z in bed:
        sieve.place((x0 + x, own.uniform(-2, 2), z0 + z))
    pieces.append(sieve)
    return pieces


# One cell, opened.
GRAIN = (2.25, 1.05)  # Half as wide, and half as thick, as a green grain.
WALL = Look("#d8efb0", rough=0.12, clear=0.88, look="rimmed")
ROOM = Look("#cfe6e0", rough=0.1, clear=0.95)
GREEN = [Look(wash, rough=0.5, look="beaded", wide=3.4e-5) for wash in ("#5fae2b", "#54a026", "#6cba36")]
KERNEL = Look("#b9a3c4", rough=0.5, look="soft", wide=6.0e-6)
POWER = Look("#d98a4a", rough=0.5, look="soft", wide=1.5e-6)
STRAND = Look("#dff0c4", rough=0.3, clear=0.55)


def chosen_cell(leaf):
    """The upright cell in the front row whose top the eye goes to."""
    front = [cell for cell in leaf.upright if cell[1][1] < -DEEP + 9 and cell[1][2] > ROWS]
    return min(front, key=lambda cell: abs(cell[1][0] + 28))


def cell(leaf):
    chosen = chosen_cell(leaf)
    own = np.random.default_rng(51)
    radius, half = CELL
    pieces = pieces_of_upright([(which, at - chosen[1], axis, by, size) for which, at, axis, by, size in leaf.upright if at is not chosen[1] and np.linalg.norm((at - chosen[1])[:2]) < 27 and abs(at[2] - chosen[1][2]) < 66])
    pieces.append(Piece("its wall", UM).rod((0, 0, -half), (0, 0, half), radius, WALL))
    pieces.append(Piece("its water", UM, moves="{ swell: 0.02 }").rod((0, 0, -half + 3), (0, 0, half - 3), 3.1, ROOM))
    # The green grains lie flat against the wall.
    far = radius - GRAIN[1] - 0.45
    long = 2 * half + 4
    # In an aspen about 39 million of them lie in the upright cells below a square centimetre, which is some 34 to a cell.
    places = relaxed(41, math.pi * far, long / 2, own, 60)
    grains = [Piece(f"green grains {letter}", UM, moves="{ stray: 1.6e-7, rock: { by: 4 } }").egg((0, 0, -GRAIN[1]), (0, 0, GRAIN[1]), GRAIN[0], look) for letter, look in zip("abc", GREEN)]
    pin = np.array([0.7, -1.5, half + radius - GRAIN[1] - 1.05])
    kernel_at = np.array([3.4, -1.6, 6.0])
    laid, beside = [], []
    for around, z in places:
        turn = around / far
        out = np.array([math.sin(turn), -math.cos(turn), 0])
        at = out * far + np.array([0, 0, z])
        if abs(z) > half:
            # In the round ends they lean over.
            up = min((abs(z) - half) / 5.0, 0.8)
            out = out * math.sqrt(1 - up * up) + np.array([0, 0, math.copysign(up, z)])
            at = out * far + np.array([0, 0, math.copysign(half, z)])
        if np.linalg.norm(at - pin) < 3.9 or np.linalg.norm(at - kernel_at) < 3.5:
            continue
        laid.append((at, out))
    for at, out in laid:
        axis, by = turn_between((0, 0, 1), out)
        size = own.uniform(0.88, 1.08)
        grains[own.integers(3)].place(at, axis, by, size)
        if np.linalg.norm(at - pin) < 6.4:
            beside.append((at - pin, axis, by, size))
    print("green grains in the cell:", len(laid) + 1)
    pieces += grains
    here = Piece("the green grain that opens", UM).egg((0, 0, -GRAIN[1]), (0, 0, GRAIN[1]), GRAIN[0], GREEN[0])
    here.place(pin)
    pieces.append(here)
    pieces.append(Piece("its kernel", UM).ball((0, 0, 0), 2.2, KERNEL).place(kernel_at))
    power = Piece("its power stations", UM, moves="{ stray: 3.0e-7, rock: { by: 15 } }").rod((0, 0, -0.55), (0, 0, 0.55), 0.3, POWER)
    for _ in range(48):
        turn, z = own.uniform(0, 2 * math.pi), own.uniform(-half, half)
        way = own.normal(size=3)
        power.place((4.1 * math.sin(turn), -4.1 * math.cos(turn), z), way / np.linalg.norm(way), own.uniform(0, 180))
    pieces.append(power)
    strands = Piece("strands across it", UM)
    for z in (-15, -4, 9, 17):
        turn = own.uniform(0, math.pi)
        a = np.array([math.cos(turn), math.sin(turn), 0]) * 4.4
        strands.thread([a + (0, 0, z), (own.normal(0, 0.5), own.normal(0, 0.5), z + own.uniform(-1, 1)), -a + (0, 0, z + own.uniform(-3, 3))], 0.16, STRAND)
    pieces.append(strands)
    return pieces, pin, beside
