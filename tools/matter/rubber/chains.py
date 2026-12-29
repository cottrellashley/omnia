"""The chains of rubber on a grain of soot, and one tie of sulphur between two of them."""
import math
import numpy as np
from sample import Look, Piece

A = 1e-10
REACH = 54.0  # How far the sample goes, in angstroms.
SOOT = 146.0  # Half as thick as a grain of soot is.
TOP = -16.0  # How high the soot reaches in the middle of the sample.
BOND, DOUBLE = 1.53, 1.34
APART = 4.1  # Two atoms that are not of one piece of a chain lie at least so far apart.


def height(x, y):
    """How high the grain of soot lies at a place."""
    return TOP - SOOT + np.sqrt(np.maximum(SOOT**2 - x * x - y * y, 0))


def tie():
    """One tie: 14 heavy atoms and their hydrogens, laid by the usual lengths and angles. (element, place), and the ends."""
    from rdkit import Chem
    from rdkit.Chem import AllChem

    # A piece of one chain, two atoms of sulphur, and a piece of another chain with an oxygen on it.
    mol = Chem.AddHs(Chem.MolFromSmiles("C/C=C\\C(SSC(C)/C=C\\C(=O)C)C"))
    best = None
    for nth in AllChem.EmbedMultipleConfs(mol, 120, randomSeed=11):
        AllChem.MMFFOptimizeMolecule(mol, confId=nth, maxIters=4000)
        energy = AllChem.MMFFGetMoleculeForceField(mol, AllChem.MMFFGetMoleculeProperties(mol), confId=nth).CalcEnergy()
        places = mol.GetConformer(nth).GetPositions()
        # Both chains should lead away from each other, so that both are seen.
        ends = [atom.GetIdx() for atom in mol.GetAtoms() if atom.GetSymbol() == "C" and sum(near.GetSymbol() == "C" for near in atom.GetNeighbors()) == 1]
        spread = np.linalg.svd(places - places.mean(axis=0), compute_uv=False)
        score = energy + 12.0 * float(spread[2] / spread[0])
        if best is None or score < best[0]:
            best = (score, places.copy(), ends)
    _, places, ends = best
    heavy = np.array([atom.GetSymbol() != "H" for atom in mol.GetAtoms()])
    middle = places[heavy].mean(axis=0)
    _, _, axes = np.linalg.svd(places[heavy] - middle, full_matrices=False)
    turn = np.array([axes[0], axes[1], np.cross(axes[0], axes[1])])
    laid = (turn @ (places - middle).T).T
    # It looks at whoever comes down to it, with its flat side.
    lean = math.radians(40)
    lean = np.array([[1, 0, 0], [0, math.cos(lean), -math.sin(lean)], [0, math.sin(lean), math.cos(lean)]])
    laid = (lean @ laid.T).T
    tied = [tuple(near.GetIdx() for near in atom.GetNeighbors()) for atom in mol.GetAtoms()]
    return [atom.GetSymbol() for atom in mol.GetAtoms()], laid, ends, tied


def turned(way, axis, by):
    """A way, turned about an axis by so many degrees."""
    a = math.radians(by)
    return way * math.cos(a) + np.cross(axis, way) * math.sin(a) + axis * (axis @ way) * (1 - math.cos(a))


def unit(way):
    return way / np.linalg.norm(way)


def after(before, last, here, bond, angle, twist):
    """Where the next atom of a chain lies, from the last three."""
    back = unit(last - here)
    side = np.cross(before - last, back)
    side = unit(side) if np.linalg.norm(side) > 1e-6 else unit(np.cross(back, [0.3, 0.5, 0.8]))
    return here + bond * unit(turned(turned(back, side, -angle), back, twist))


# One link of four carbons: how long the bond to each is, the angle at the atom before it, and by how much it may be turned.
STEPS = [
    (BOND, 112.5, (180, 65, -65)),
    (1.50, 112.0, (120, -120, 180)),
    (DOUBLE, 126.5, (120, -120, 5)),
    (1.50, 126.5, (0, 180)),
]


class Crowd:
    """All atoms that have a place so far."""

    def __init__(self, seed, eye_on):
        self.rng = np.random.default_rng(seed)
        self.places = np.zeros((0, 3))
        self.eye_on = eye_on

    def has_room(self, at, own):
        x, y, z = at
        if np.linalg.norm(at) > REACH - 2.5 or z < height(x, y) + 3.3:
            return False
        # Nothing stands before the tie, where the way goes on.
        away = at - self.eye_on
        toward = away @ np.array([0, -math.sqrt(0.5), math.sqrt(0.5)])
        if toward > 3.5 and np.linalg.norm(away - toward * np.array([0, -math.sqrt(0.5), math.sqrt(0.5)])) < 7.5 + 0.35 * toward:
            return False
        if len(self.places) and np.min(np.linalg.norm(self.places - at, axis=1)) < APART:
            return False
        far = own[:-3]
        return not len(far) or np.min(np.linalg.norm(np.array(far) - at, axis=1)) > APART

    def grown(self, start, long, phase=0, pull=None):
        """A chain that goes on from three atoms. It turns back where it finds no room, and ends where it never does."""
        chain, rings, tries = list(start), [], 0
        best = list(chain)
        while len(chain) < long and tries < 260:
            nth = (len(chain) - len(start) + phase) % 4
            bond, angle, twists = STEPS[nth]
            options = []
            for twist in self.rng.permutation(twists):
                at = after(chain[-3], chain[-2], chain[-1], bond, angle, twist + self.rng.normal(0, 9))
                if self.has_room(at, chain):
                    options.append(at)
            if options:
                if pull is not None:
                    # It lies along the soot for a while.
                    options.sort(key=lambda at: abs(at[2] - height(at[0], at[1]) - 3.9) * pull + self.rng.uniform(0, 1))
                chain.append(options[0])
                if len(chain) > len(best):
                    best = list(chain)
            else:
                tries += 1
                back = int(min(len(chain) - len(start), self.rng.integers(3, 22)))
                chain = chain[: len(chain) - back]
        self.places = np.vstack([self.places, np.array(best)])
        return best


def with_rings(chain, crowd, share):
    """Some links carry a ring of six carbons, which comes from styrene."""
    rings = []
    for nth in range(4, len(chain) - 4, 4):
        if crowd.rng.uniform() > share:
            continue
        here = chain[nth]
        out = unit(unit(here - chain[nth - 1]) + unit(here - chain[nth + 1]))
        flat = unit(np.cross(out, chain[nth + 1] - chain[nth - 1]))
        for side in (1, -1):
            way = unit(out + 0.75 * side * flat)
            across = unit(np.cross(way, crowd.rng.normal(size=3)))
            middle = here + (1.51 + 1.395) * way
            ring = [middle + 1.395 * (math.cos(t) * way + math.sin(t) * across) for t in np.linspace(0, 2 * math.pi, 7)[:-1]]
            others = np.array([at for at in crowd.places if np.linalg.norm(at - here) > 2.7])
            if all(np.min(np.linalg.norm(others - at, axis=1)) > 3.2 and np.linalg.norm(at) < REACH - 2 and at[2] > height(at[0], at[1]) + 3 for at in ring):
                rings += ring
                crowd.places = np.vstack([crowd.places, np.array(ring)])
                break
    return rings


def sheet(rng, wide, deep):
    """A sheet of graphite with a ragged edge: its atoms, and the oxygens that stand at its edge."""
    side = 1.42
    atoms = []
    for i in range(-14, 15):
        for j in range(-14, 15):
            for more in (0, 1):
                x = side * math.sqrt(3) * (i + 0.5 * j)
                y = side * (1.5 * j + more)
                atoms.append((x, y))
    atoms = np.array(atoms)
    turn = np.arctan2(atoms[:, 1] / deep, atoms[:, 0] / wide)
    own = rng.uniform(0, 6.28, 3)
    edge = 1 + 0.07 * np.sin(3 * turn + own[0]) + 0.06 * np.sin(5 * turn + own[1])
    far = (np.abs(atoms[:, 0] / wide) ** 3.2 + np.abs(atoms[:, 1] / deep) ** 3.2) ** (1 / 3.2)
    kept = atoms[far < edge]
    # An atom with a single neighbour would hang loose.
    for _ in range(3):
        near = np.array([np.sum(np.linalg.norm(kept - at, axis=1) < 1.6) - 1 for at in kept])
        kept = kept[near >= 2]
    near = np.array([np.sum(np.linalg.norm(kept - at, axis=1) < 1.6) - 1 for at in kept])
    edges = kept[near == 2]
    oxygens = []
    for at in edges[rng.permutation(len(edges))]:
        beside = kept[(np.linalg.norm(kept - at, axis=1) < 1.6) & (np.linalg.norm(kept - at, axis=1) > 0.1)]
        out = at - beside.mean(axis=0)
        place = at + 1.30 * out / np.linalg.norm(out)
        if all(np.linalg.norm(place - other) > 6 for other in oxygens):
            oxygens.append(place)
        if len(oxygens) == 3:
            break
    return kept, np.array(oxygens)


def chains():
    """The pieces of the sample, the middle of the tie in it, and the atoms of the tie counted from there."""
    names, places, ends, tied = tie()
    middle = np.array([1.0, -9.0, 9.0])
    places = places + middle
    crowd = Crowd(5, middle)
    heavy = [nth for nth, name in enumerate(names) if name != "H"]
    crowd.places = places[heavy]
    left_out, long_ones = [], []
    for nth, end in enumerate(ends):
        # The chain goes on where one of the hydrogens of its last carbon would be.
        before = next(o for o in tied[end] if names[o] != "H")
        further = next(o for o in tied[before] if names[o] != "H" and o != end)
        hydrogens = [o for o in tied[end] if names[o] == "H"]
        outward = places[end] - middle
        gone = max(hydrogens, key=lambda o: unit(places[o] - places[end]) @ unit(outward))
        left_out.append(gone)
        first = places[end] + BOND * unit(places[gone] - places[end])
        others = crowd.places
        near = np.linalg.norm(others - places[end], axis=1) < 3.2
        crowd.places = others[~near]
        long_ones.append(crowd.grown([places[before], places[end], first], 95, phase=1)[2:])
        crowd.places = np.vstack([crowd.places, others[near]])
    wholes = []
    # Others lie along the soot, or go through the rest of the room.
    for nth in range(90):
        if len(wholes) == 17:
            break
        lies = nth % 2 == 0
        x, y = crowd.rng.uniform(-41, 41, 2)
        z = height(x, y) + 3.9 if lies else crowd.rng.uniform(-4, 42)
        at = np.array([x, y, z])
        way = unit(crowd.rng.normal(size=3) * [1, 1, 0.25])
        side = unit(np.cross(way, crowd.rng.normal(size=3)))
        start = [at, at + BOND * way, at + BOND * way + BOND * unit(way * 0.4 + side)]
        if not all(crowd.has_room(one, []) for one in start):
            continue
        made = crowd.grown(start, 130, pull=2.5 if lies else None)
        if len(made) < 45:
            crowd.places = crowd.places[: len(crowd.places) - len(made)]
            continue
        wholes.append(made)
    print("chains", [len(one) for one in long_ones], [len(one) for one in wholes])
    return names, places, middle, left_out, long_ones, wholes, crowd


def pieces_of(names, places, left_out, long_ones, wholes, crowd):
    washes = ("#dba65c", "#c98d49", "#e8c287", "#b87a3f")
    size = 1.55
    pieces = [Piece(f"chains {nth + 1}", A).ball((0, 0, 0), size, Look(wash, rough=0.5, look="soft", wide=3.1e-10)) for nth, wash in enumerate(washes)]
    own = [nth for nth, name in enumerate(names) if name == "C"]
    first = set(own[:5])
    count = 0
    for nth in own:
        pieces[0 if nth in first else 1].place(places[nth])
    for nth, chain in enumerate(long_ones):
        for at in chain:
            pieces[0 if nth in (0, 3) else 1].place(at)
    for nth, chain in enumerate(wholes):
        for at in chain + with_rings(chain, crowd, 0.2):
            pieces[nth % 4].place(at)
    sulphur = Piece("sulfurs", A).ball((0, 0, 0), 1.8, Look("#f0d848", rough=0.45, look="soft", wide=3.6e-10))
    oxygen = Piece("oxygens", A).ball((0, 0, 0), 1.4, Look("#5b93e8", rough=0.5, look="soft", wide=2.8e-10))
    for nth, name in enumerate(names):
        if name == "S":
            sulphur.place(places[nth])
        if name == "O":
            oxygen.place(places[nth])
    # The soot: stacks of four or five sheets, each turned its own way.
    rng = np.random.default_rng(8)
    sheets = []
    for nth, wash in enumerate(("#474b53", "#3b3f47", "#545861")):
        kept, oxygens = sheet(rng, 10.0, 12.5)
        piece = Piece(f"sheets of soot {nth + 1}", A)
        for x, y in kept:
            piece.ball((x, y, 0), 1.5, Look(wash, rough=0.42, look="soft", wide=3.0e-10))
        for x, y in oxygens:
            piece.ball((x, y, 0), 1.4, Look("#5b93e8", rough=0.5, look="soft", wide=2.8e-10))
        sheets.append(piece)
    laid = 0
    for row in range(-3, 4):
        for column in range(-3, 4):
            x = 21.5 * column + (10.5 if row % 2 else 0) + rng.uniform(-1.2, 1.2)
            y = 17.0 * row + 2 + rng.uniform(-1.2, 1.2)
            if math.hypot(x, y) > 46:
                continue
            turn = rng.uniform(0, 360)
            tilt = np.array([rng.normal(0, 0.07), rng.normal(0, 0.07)])
            out = unit(np.array([x / SOOT + tilt[0], y / SOOT + tilt[1], 1.0]))
            is_rim = y < -26 or abs(x) > 32
            for deep in range(5 if is_rim else 2):
                at = np.array([x, y, float(height(x, y)) - rng.uniform(0, 1.2)]) - out * 3.55 * deep
                if np.linalg.norm(at) > REACH + 3:
                    continue
                # Upright first, then turned about its own axis: told as one turn.
                from sample import about_from, matrix_of, turn_between
                about, by = turn_between((0, 0, 1), out)
                whole = matrix_of(about, by) @ matrix_of((0, 0, 1), turn + rng.uniform(-40, 40))
                about, by = about_from(whole)
                sheets[int(rng.integers(3))].place(at, about=about, by=by)
                laid += 1
    print("sheets", laid, "atoms of chains", sum(len(piece.copies) for piece in pieces))
    return pieces + [sulphur, oxygen] + sheets


if __name__ == "__main__":
    made = chains()
    names, places, middle, left_out, long_ones, wholes, crowd = made
    pieces_of(names, places, left_out, long_ones, wholes, crowd)
