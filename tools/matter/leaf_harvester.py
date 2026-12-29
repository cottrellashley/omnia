"""The light harvester of a leaf, as it was measured in spinach (1RWT), the trap that it feeds (3JCU), and one chlorophyll of it."""
import math
import numpy as np
from sample import Look, Piece, NM, about_from, turn_between
from leaf_spread import relaxed
from measured import atoms_of

A = 1e-10  # An angstrom.


def heaps(places, count, seed=1):
    """Splits places into so many heaps, and tells the middle and the radius of each."""
    own = np.random.default_rng(seed)
    middles = places[own.choice(len(places), count, replace=False)]
    for _ in range(40):
        nearest = np.argmin(((places[:, None] - middles[None]) ** 2).sum(-1), axis=1)
        middles = np.array([places[nearest == n].mean(axis=0) if (nearest == n).any() else middles[n] for n in range(count)])
    out = []
    for n in range(count):
        some = places[nearest == n]
        if len(some) > 3:
            out.append((middles[n], float(np.sqrt(((some - middles[n]) ** 2).sum(axis=1).mean()) * 1.22)))
    return out


def frame(up, toward=None):
    """Axes with z along `up`, and with y as near as it can be to `toward`."""
    z = np.array(up, float) / np.linalg.norm(up)
    toward = np.array([0, 1, 0]) if toward is None else np.array(toward, float)
    y = toward - z * (toward @ z)
    y /= np.linalg.norm(y)
    return np.array([np.cross(y, z), y, z])


class Harvester:
    """Three proteins side by side, each with 14 chlorophylls. Its middle is 0, and z leads into the disc that it lies in."""

    def __init__(self, measured, before=("B", 612)):
        atoms = [one for one in atoms_of(measured) if one[0] in "BFG"]
        spine = {c: {n: at for chain, n, _, name, _, at in atoms if chain == c and name == "CA"} for c in "BFG"}
        shared = sorted(set(spine["B"]) & set(spine["F"]) & set(spine["G"]))
        three = np.array([[spine[c][n] for n in shared] for c in "BFG"])
        middle = three.mean(axis=(0, 1))
        # The axis that brings each of the three onto the next.
        p, q = three[0] - three[0].mean(axis=0), three[1] - three[1].mean(axis=0)
        u, _, vt = np.linalg.svd(p.T @ q)
        turn = (u @ np.diag([1, 1, np.sign(np.linalg.det(u @ vt))]) @ vt).T
        axis, by = about_from(turn)
        first = np.mean([spine[c][min(spine[c])] for c in "BFG"], axis=0)
        last = np.mean([spine[c][max(spine[c])] for c in "BFG"], axis=0)
        # Each begins on the outer side of the disc, and ends on the inner one.
        if (last - first) @ axis < 0:
            axis = -axis
        # The chosen chlorophyll looks at whoever comes down to it.
        ring = {name: at for chain, n, kind, name, _, at in atoms if (chain, n) == before and kind == "CLA"}
        flat = np.cross(ring["NA"] - ring["NC"], ring["NB"] - ring["ND"])
        away = ring["MG"] - middle
        flat = flat if flat @ away > 0 else -flat
        level = flat - axis * (flat @ axis)
        level = level / np.linalg.norm(level) + 0.35 * (away - axis * (away @ axis)) / np.linalg.norm(away - axis * (away @ axis))
        self.axes = frame(axis, -level)
        # The middle of the skin lies in the middle of its long helices, more or less.
        self.middle = middle
        self.atoms = [(chain, n, kind, name, element, self.axes @ (at - middle)) for chain, n, kind, name, element, at in atoms]
        self.before = before

    def pigments(self, *kinds):
        out = {}
        for chain, n, kind, name, element, at in self.atoms:
            if kind in kinds:
                out.setdefault((chain, n, kind), {})[name] = at
        return out

    def spines(self):
        for c in "BFG":
            yield [at for chain, _, kind, name, _, at in self.atoms if chain == c and name == "CA" and kind not in ("CLA", "CHL")]


# --- a bit of the skins of two discs, in millionths of a millimetre
WIDE, DEEP = 56.0, 42.0
# Where the middle of each skin lies, and whether the inside of its disc is above it or below it. The uppermost disc is cut
# open, so one looks onto the inner side of its lower skin. Below it lies one whole disc, and the upper skin of a third.
LAYERS = ((13.1, 1), (4.8, -1), (-11.1, 1), (-19.4, -1))
SKIN = Look("#d8cf93", rough=0.5, look="beaded", wide=7.2e-8)
CATCHER = [Look(wash, rough=0.5, look="soft", wide=2.4e-9) for wash in ("#4fa62e", "#5cb236", "#469a28")]
TRAP = [Look(wash, rough=0.5, look="soft", wide=2.6e-9) for wash in ("#2f8f74", "#3aa084", "#287f66")]
SPLITTER = [Look(wash, rough=0.5, look="soft", wide=2.4e-9) for wash in ("#c98d5a", "#b97b4c")]
MESSENGER = Look("#5c8fe0", rough=0.4, look="soft", wide=2.0e-9)


def of_harvester(harvester):
    """The light harvester in balls, in millionths of a millimetre."""
    out = []
    places = np.array([at for chain, _, kind, _, _, at in harvester.atoms if chain == "B" and kind != "HOH"]) / 10
    for nth, (at, radius) in enumerate(heaps(places, 11, 5)):
        for third in range(3):
            a = 2 * math.pi * third / 3
            turned = np.array([at[0] * math.cos(a) - at[1] * math.sin(a), at[0] * math.sin(a) + at[1] * math.cos(a), at[2]])
            out.append((turned, radius, third))
    return out


def of_trap(measured):
    """The trap with its two halves, and what is bound to it."""
    atoms = atoms_of(measured)
    chains = {}
    for chain, _, kind, name, _, at in atoms:
        if name == "CA" and kind not in ("CLA", "CHL"):
            chains.setdefault(chain, []).append(at)
    return chains


def skins(harvester, measured):
    own = np.random.default_rng(81)
    pieces = []
    slab = Piece("the skins", NM).block((WIDE, DEEP, 1.9), 0.35, SKIN)
    for z, side in LAYERS:
        slab.place((0, 0, z))
    pieces.append(slab)
    catcher = Piece("light harvesters", NM)
    for at, radius, which in of_harvester(harvester):
        catcher.ball(at, radius * 1.18, CATCHER[which])
    trap = Piece("traps that split water", NM)
    chains = of_trap(measured)
    whole = np.array([at for some in chains.values() for at in some])
    middle = whole.mean(axis=0)
    core = {c: np.array(some) - middle for c, some in chains.items()}
    # Its axis of symmetry stands upright in the skin. The parts that split the water stick out on the inner side.
    one, other = np.array(chains["A"]), np.array(chains["a"])
    count = min(len(one), len(other))
    p, q = one[:count] - one[:count].mean(axis=0), other[:count] - other[:count].mean(axis=0)
    u, _, vt = np.linalg.svd(p.T @ q)
    turn = (u @ np.diag([1, 1, np.sign(np.linalg.det(u @ vt))]) @ vt).T
    axis, _ = about_from(turn)
    outside = [c for c in chains if c in "OPQopq"]
    inner = np.mean([core[c].mean(axis=0) for c in outside], axis=0)
    if inner @ axis < 0:
        axis = -axis
    long = np.linalg.svd(np.array([core[c].mean(axis=0) for c in core]) @ (np.eye(3) - np.outer(axis, axis)))[2][0]
    axes = frame(axis, np.cross(axis, long))
    pivot = 0.5 * (one.mean(axis=0) + other.mean(axis=0)) - middle
    for c, some in sorted(core.items()):
        if len(some) < 60:
            continue
        places = (some - pivot) @ axes.T / 10
        kind = SPLITTER if c in "OPQopq" else CATCHER if c in "GNYgnySRsr" else TRAP
        for at, radius in heaps(places, max(1, round(len(some) / 42)), 3):
            trap.ball(at, radius * 1.16, kind[ord(c) % len(kind)])
    taken = []
    chosen = np.array([-3.0, -DEEP + 13.5])
    far = max(np.linalg.norm(at[:2]) for at in [(some - pivot).mean(axis=0) @ axes.T / 10 for some in core.values()])
    for nth, (z, side) in enumerate(LAYERS):
        rng = np.random.default_rng(90 + nth)
        traps, free = packed(rng, 13, 78, chosen if nth == 0 else None)
        for at, turn in traps:
            if nth and min(WIDE - abs(at[0]), DEEP - abs(at[1])) > 15:
                continue
            spot = (at[0], at[1], z)
            lay(trap, spot, math.degrees(turn), side)
        for at, turn in free:
            if nth and min(WIDE - abs(at[0]), DEEP - abs(at[1])) > 10:
                continue
            lay(catcher, (at[0], at[1], z), turn, side)
    pieces += [catcher, trap]
    messenger = Piece("messengers", NM, moves="{ stray: 2.0e-9 }").egg((0, 0, -1.9), (0, 0, 1.9), 1.5, MESSENGER)
    for z in (-3.1,):
        for _ in range(22):
            side = own.integers(3)
            x = own.uniform(-WIDE + 3, WIDE - 3) if side == 0 else (WIDE - 3) * own.choice([-1, 1])
            y = -DEEP + 2.5 if side == 0 else own.uniform(-DEEP + 3, DEEP - 3)
            way = own.normal(size=3)
            messenger.place((x, y, z + own.uniform(-0.6, 0.6)), way / np.linalg.norm(way), own.uniform(0, 180))
    pieces.append(messenger)
    for _ in range(7):
        messenger.place((own.uniform(-WIDE + 6, WIDE - 6), own.uniform(-DEEP + 20, DEEP - 6), own.uniform(23.5, 27)), (1, 0, 0), own.uniform(40, 120))
    pin = (chosen[0], chosen[1], LAYERS[0][0])
    return pieces, pin


def packed(rng, many, free, first):
    """So many traps and so many light harvesters in one skin, pushed apart until none lies in another."""
    reach = (-10.5, -5.0, 0.0, 5.0, 10.5)
    at = rng.uniform([-WIDE + 4, -DEEP + 5], [WIDE - 4, DEEP - 5], (many + free, 2))
    turn = rng.uniform(0, math.pi, many + free)
    if first is not None:
        at[many], turn[many] = first, 0.0
    big = np.arange(many + free) < many
    for step in range(900):
        spots, whose, wide = [], [], []
        for n in range(many + free):
            for far in reach if big[n] else (0.0,):
                spots.append(at[n] + far * np.array([math.cos(turn[n]), math.sin(turn[n])]))
                whose.append(n)
                wide.append(5.9 if big[n] else 3.75)
        spots, whose, wide = np.array(spots), np.array(whose), np.array(wide)
        apart = spots[:, None] - spots[None]
        far = np.sqrt((apart**2).sum(-1)) + 1e-9
        over = np.maximum(wide[:, None] + wide[None] - far, 0) * (whose[:, None] != whose[None])
        push = (apart / far[..., None] * over[..., None]).sum(axis=1) * 0.3
        for n in range(many + free):
            mine = whose == n
            at[n] += push[mine].sum(axis=0) / (2.0 if big[n] else 1.0)
            if big[n]:
                arms = spots[mine] - at[n]
                turn[n] += 0.012 * float((arms[:, 0] * push[mine][:, 1] - arms[:, 1] * push[mine][:, 0]).sum())
        at[:, 0] = np.clip(at[:, 0], -WIDE + 1.5, WIDE - 1.5)
        at[:, 1] = np.clip(at[:, 1], -DEEP + 1.5, DEEP - 1.5)
        if first is not None:
            at[many], turn[many] = first, 0.0
    # An angle of a trap is told in turns to the left, and that of a light harvester in degrees.
    return [(at[n], turn[n]) for n in range(many)], [(at[n], 0.0 if first is not None and n == many else rng.uniform(0, 120)) for n in range(many, many + free)]


def lay(piece, at, turn, side):
    """Lays a copy into a skin: turned about the way up, and upside down where the skin faces downward."""
    if side > 0:
        piece.place(at, (0, 0, 1), turn)
        return
    a = math.radians(turn)
    piece.place(at, (math.cos(a), math.sin(a), 0), 180)


# --- the light harvester in its skin, in angstroms
SPINE = [Look(wash, rough=0.5) for wash in ("#aeb8a8", "#c9d6cf", "#dcd2b8")]
BOND_A, BOND_B = Look("#35b04a", rough=0.4, glow=0.2), Look("#a8d63c", rough=0.4, glow=0.16)
HEART = Look("#f3ffd8", rough=0.4, glow=0.5)
TAIL_A, TAIL_B = Look("#2f7d3c", rough=0.5), Look("#7a9a34", rough=0.5)
ORANGE = Look("#f08a28", rough=0.4, glow=0.08)
HEAD = Look("#e6c78a", rough=0.5, look="soft", wide=9.0e-10)
FAT = Look("#8d8464", rough=0.6)
RING = "MG NA NB NC ND C1A C2A C3A C4A CHB C1B C2B C3B C4B CHC C1C C2C C3C C4C CHD C1D C2D C3D C4D CHA CBD CAD".split()
TAIL = "CAA CBA CGA O2A C1 C2 C3 C5 C6 C7 C8 C10 C11 C12 C13 C15 C16".split()


def fitted(places, onto):
    """The turn and the shift that lay one set of places onto another."""
    a, b = places.mean(axis=0), onto.mean(axis=0)
    u, _, vt = np.linalg.svd((places - a).T @ (onto - b))
    turn = (u @ np.diag([1, 1, np.sign(np.linalg.det(u @ vt))]) @ vt).T
    return turn, b - turn @ a


def harvest(harvester):
    pieces = []
    chlorophylls = harvester.pigments("CLA", "CHL")
    chosen = chlorophylls[(*harvester.before, "CLA")]
    pin = chosen["MG"]
    # The three proteins are alike, so one of them is laid out three times.
    three = {"arranged": ["ring: { count: 3 }"]}
    spine = np.array(next(harvester.spines()))
    protein = Piece("one of three proteins", A, **three)
    ahead = np.vstack([2 * spine[0] - spine[1], spine, 2 * spine[-1] - spine[-2]])
    line = []
    for n in range(len(spine) - 1):
        p0, p1, p2, p3 = ahead[n : n + 4]
        for t in (0.0, 0.5):
            line.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    line.append(spine[-1])
    for start, end in zip(line[:-1], line[1:]):
        protein.rod(start, end, 0.78, SPINE[0])
    pieces.append(protein)
    # One ring serves for all of them, laid onto the places that were measured.
    ring = np.array([chosen[name] for name in RING])
    ring -= ring[0]
    for kind, look, tail in (("CLA", BOND_A, TAIL_A), ("CHL", BOND_B, TAIL_B)):
        rings = Piece("chlorophyll a" if kind == "CLA" else "chlorophyll b", A, **three)
        for i in range(1, len(RING)):
            for j in range(i + 1, len(RING)):
                if np.linalg.norm(ring[i] - ring[j]) < 1.75:
                    rings.rod(ring[i], ring[j], 0.58, look)
        for i in range(1, 5):
            rings.rod(ring[0], ring[i], 0.26, look)
        rings.ball((0, 0, 0), 1.1, HEART)
        tails = Piece("tails of a" if kind == "CLA" else "tails of b", A, **three)
        for key, atoms in chlorophylls.items():
            if key[2] != kind or key[0] != "B":
                continue
            there = np.array([atoms[name] for name in RING if name in atoms])
            mine = np.array([ring[n] for n, name in enumerate(RING) if name in atoms])
            turn, shift = fitted(mine, there)
            axis, by = about_from(turn)
            rings.place(shift, axis, by)
            line = [atoms[name] for name in ["C2A"] + TAIL[1::2] if name in atoms]
            if len(line) > 1:
                tails.thread(line, 0.5, tail)
        pieces += [rings, tails]
    chains = Piece("orange pigments", A, **three)
    for key, atoms in harvester.pigments("LUT", "XAT", "NEX").items():
        if key[0] != "B":
            continue
        names = [f"C{n}" for n in (3, 5, 7, 9, 11, 13, 15, 35, 33, 31, 29, 27, 25, 23)]
        line = [atoms[name] for name in names if name in atoms]
        chains.thread(line, 0.5, ORANGE)
    pieces.append(chains)
    # The fats of the skin stand round it. In front they are left out, so that one sees into it.
    own = np.random.default_rng(101)
    inside = np.array([at for _, _, kind, _, _, at in harvester.atoms if kind not in ("HOH", "BNG", "LHG", "DGD")])
    fats = [Piece(f"fats {letter}", A) for letter in "abc"]
    for piece in fats:
        piece.ball((0, 0, 0), 2.7, HEAD)
        for side in (-1, 1):
            line = [(side * 1.6, own.normal(0, 0.4), -2.2)]
            for step in range(1, 5):
                line.append((side * 2.2 + own.normal(0, 0.7), own.normal(0, 0.7), -2.2 - 3.5 * step))
            piece.thread(line, 1.15, FAT, 0.95)
    floor = np.array([at[2] for _, _, _, name, _, at in harvester.atoms if name == "MG"])
    level = 0.5 * (floor.max() + floor.min())
    count = 0
    for side in (1, -1):
        z = level + side * 19.0
        wall = inside[np.abs(inside[:, 2] - (level + side * 11)) < 9][:, :2]
        places = relaxed(int(4 * 92 * 92 / 66.0), 92, 92, own, 14)
        for x, y in places:
            far = math.hypot(x, y)
            turn = math.degrees(math.atan2(y, x))
            if far > 88 or np.min(np.sum((wall - (x, y)) ** 2, axis=1)) < 5.4**2:
                continue
            if -165 < turn < -15 and far > 10:
                continue
            piece = fats[own.integers(3)]
            lean = own.uniform(0, 360)
            if side > 0:
                piece.place((x, y, z + own.normal(0, 0.8)), (0, 0, 1), lean)
            else:
                a = math.radians(lean)
                piece.place((x, y, z + own.normal(0, 0.8)), (math.cos(a), math.sin(a), 0), 180)
            count += 1
    pieces += fats
    print("fats", count, "level", round(level, 1), "pin", pin.round(1), "far", round(float(np.linalg.norm(pin)), 1))
    return pieces, pin
