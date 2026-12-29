"""The atoms of cellulose in the crystal that was measured in cell walls.

The shape of glucose is worked out from the usual lengths and angles of its bonds. How a chain of it lies then follows from what
was measured: it turns by half a round and goes on by half a cell with each unit, two chains go through each cell, and all of
them lie in flat sheets.
"""
import math
import numpy as np
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

RDLogger.DisableLog("rdApp.*")
A, B, C, GAMMA = 7.784, 8.201, 10.380, math.radians(96.5)
SHIFT = 0.266 * C  # How far the chain in the middle of the cell is moved along the others.


def glucose():
    """The atoms of one unit by their usual names, O1 among them, and no hydrogens yet."""
    mol = Chem.AddHs(Chem.MolFromSmiles("OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O"))
    best = None
    for seed in range(40):
        AllChem.EmbedMolecule(mol, randomSeed=seed)
        AllChem.MMFFOptimizeMolecule(mol, maxIters=2000)
        energy = AllChem.MMFFGetMoleculeForceField(mol, AllChem.MMFFGetMoleculeProperties(mol)).CalcEnergy()
        if best is None or energy < best[0]:
            best = energy, mol.GetConformer().GetPositions().copy()
    at = best[1]
    ring = next(iter(mol.GetRingInfo().AtomRings()))
    o5 = next(n for n in ring if mol.GetAtomWithIdx(n).GetSymbol() == "O")
    near = lambda n, symbol, no=(): [one.GetIdx() for one in mol.GetAtomWithIdx(n).GetNeighbors() if one.GetSymbol() == symbol and one.GetIdx() not in no]
    sides = near(o5, "C")
    c1 = next(n for n in sides if len(near(n, "O")) == 2)
    c5 = next(n for n in sides if n != c1)
    names = {"O5": o5, "C1": c1, "C5": c5}
    names["O1"] = near(c1, "O", (o5,))[0]
    names["C2"] = near(c1, "C")[0]
    names["O2"] = near(names["C2"], "O")[0]
    names["C3"] = near(names["C2"], "C", (c1,))[0]
    names["O3"] = near(names["C3"], "O")[0]
    names["C4"] = near(names["C3"], "C", (names["C2"],))[0]
    names["O4"] = near(names["C4"], "O")[0]
    names["C6"] = near(c5, "C", (names["C4"],))[0]
    names["O6"] = near(names["C6"], "O")[0]
    return {name: at[n] for name, n in names.items()}


def angle(a, b, c):
    u, v = a - b, c - b
    return math.degrees(math.acos(u @ v / np.linalg.norm(u) / np.linalg.norm(v)))


def twist(a, b, c, d):
    u, v, w = b - a, c - b, d - c
    m, n = np.cross(u, v), np.cross(v, w)
    return math.degrees(math.atan2(np.linalg.norm(v) * (u @ n), m @ n))


def put(a, b, c, long, bend, turn):
    """The place of an atom that is bound to c: how long the bond is, and the angles it makes with b and round c-b from a."""
    v = (c - b) / np.linalg.norm(c - b)
    n = np.cross(b - a, v)
    n /= np.linalg.norm(n)
    m = np.cross(n, v)
    bend, turn = math.radians(bend), math.radians(turn)
    return c + long * (-math.cos(bend) * v + math.sin(bend) * (math.cos(turn) * m + math.sin(turn) * n))


def screw(places, times):
    """The next unit of a chain: half a round about its line, and half a cell further on."""
    sign = -1 if times % 2 else 1
    return {name: np.array([sign * at[0], sign * at[1], at[2] + times * C / 2]) for name, at in places.items()}


def laid_in_chain():
    unit = glucose()
    found = []
    for trial in range(300):
        rng = np.random.default_rng(trial)

        def placed(given):
            turn = Rotation.from_rotvec(given[:3]).as_matrix()
            return {name: turn @ at + np.array([given[3], given[4], 0]) for name, at in unit.items()}

        def off(given):
            here = placed(given)
            after = screw(here, 1)
            # The lengths and angles of the link between two units, and the bridge of hydrogen that runs beside it.
            return [
                30 * (np.linalg.norm(here["C1"] - after["O4"]) - 1.42),
                0.25 * (angle(here["C1"], after["O4"], after["C4"]) - 116.5),
                0.20 * (angle(here["O5"], here["C1"], after["O4"]) - 107.5),
                0.20 * (angle(here["C2"], here["C1"], after["O4"]) - 108.5),
                5.0 * (np.linalg.norm(here["O5"] - after["O3"]) - 2.72),
                0.2 * given[4],
            ]

        fit = least_squares(off, [*rng.normal(size=3) * 1.5, *rng.normal(size=2)])
        here = placed(fit.x)
        after = screw(here, 1)
        if fit.cost > 3 or here["C1"][2] < here["C4"][2]:
            continue
        phi = twist(here["O5"], here["C1"], after["O4"], after["C4"])
        psi = twist(here["C1"], after["O4"], after["C4"], after["C5"])
        found.append((abs(phi + 93.6) + abs(psi + 144.7), phi, psi, fit.cost, here))
    found.sort(key=lambda one: one[0])
    return found[0]


def turned(places, by):
    turn = Rotation.from_euler("z", by, degrees=True).as_matrix()
    return {name: turn @ at for name, at in places.items()}


# The ways from one chain to the next in a sheet, and from one sheet to the next but one.
ALONG_B = np.array([0, B, 0])
ALONG_A = A * np.array([math.sin(GAMMA), math.cos(GAMMA), 0])


def in_sheet():
    """The atoms of one unit, turned so that a chain and its neighbour in the sheet hold each other by a bridge of hydrogen."""
    _, phi, psi, _, here = laid_in_chain()
    # The side arm lies as it does in every wall of a plant.
    best = min(range(360), key=lambda turn: abs((twist(here["O5"], here["C5"], here["C6"], put(here["O5"], here["C5"], here["C6"], 1.42, 111, turn)) - 167 + 180) % 360 - 180))
    here["O6"] = put(here["O5"], here["C5"], here["C6"], 1.42, 111, best)
    found = []
    for by in np.arange(0, 360, 0.5):
        one = turned(here, by)
        gap = 1e9
        for times in range(-2, 3):
            for side in (-1, 1):
                other = {name: at + side * ALONG_B for name, at in screw(one, times).items()}
                gap = min(gap, *(np.linalg.norm(p - q) for p in one.values() for q in other.values()))
                if side == 1 and times == 0:
                    pass
        bridge = min(np.linalg.norm(one["O6"] - (screw(one, times)["O3"] + side * ALONG_B)) for times in range(-2, 3) for side in (-1, 1))
        flat = max(abs(at[0]) for at in one.values())
        found.append((abs(bridge - 2.8) + 4 * max(0, 2.6 - gap), by, bridge, gap, flat))
    found.sort()
    print("turned by", found[:3])
    return turned(here, found[0][1]), phi, psi


def with_hydrogens(one):
    """All atoms of one unit in a chain, as (name, element, place). O1 belongs to the next unit, where it is O4."""
    names = ["C1", "C2", "C3", "C4", "C5", "C6", "O2", "O3", "O4", "O5", "O6"]
    after, before = screw(one, 1), screw(one, -1)
    out = [(name, name[0], one[name]) for name in names]
    bound = {"C1": ("C2", "O5", after["O4"]), "C2": ("C1", "C3", "O2"), "C3": ("C2", "C4", "O3"), "C4": ("C3", "C5", "O4"), "C5": ("C4", "C6", "O5")}
    get = lambda which: one[which] if isinstance(which, str) else which
    for name, near in bound.items():
        ways = [(get(other) - one[name]) / np.linalg.norm(get(other) - one[name]) for other in near]
        away = -sum(ways)
        out.append(("H" + name[1], "H", one[name] + 1.09 * away / np.linalg.norm(away)))
    # The two hydrogens of the side arm.
    u = one["C5"] - one["C6"]
    v = one["O6"] - one["C6"]
    u, v = u / np.linalg.norm(u), v / np.linalg.norm(v)
    back, side = -(u + v) / np.linalg.norm(u + v), np.cross(u, v)
    side /= np.linalg.norm(side)
    for nth, sign in enumerate((-1, 1)):
        out.append((f"H6{'ab'[nth]}", "H", one["C6"] + 1.09 * (0.58 * back + sign * 0.815 * side)))
    # Each of the others points at the oxygen that it holds on to.
    neighbours = [{name: at + side * ALONG_B for name, at in screw(one, times).items()} for side in (-1, 1) for times in range(-2, 3)]
    wants = {
        "O2": [after["O6"], before["O6"]],
        "O3": [before["O5"], after["O5"]],
        "O6": [other["O3"] for other in neighbours] + [other["O2"] for other in neighbours],
    }
    carbon = {"O2": ("C1", "C2"), "O3": ("C2", "C3"), "O6": ("C5", "C6")}
    for name, goals in wants.items():
        a, b = (one[part] for part in carbon[name])
        tries = [put(a, b, one[name], 0.97, 108, turn) for turn in range(0, 360, 5)]
        nearest = min(tries, key=lambda at: min(np.linalg.norm(at - goal) for goal in goals))
        out.append(("H" + name, "H", nearest))
    return out


def chains():
    """The atoms of one unit in the chain at the corner of the cell, and in the one in its middle."""
    one, phi, psi = in_sheet()
    return one, with_hydrogens(one), phi, psi


if __name__ == "__main__":
    here, atoms, phi, psi = chains()
    after = screw(here, 1)
    print("phi", round(phi, 1), "psi", round(psi, 1))
    print("C1-O4", np.linalg.norm(here["C1"] - after["O4"]), "angle", angle(here["C1"], after["O4"], after["C4"]))
    print("O3...O5'", np.linalg.norm(after["O3"] - here["O5"]), "angles", angle(here["O5"], here["C1"], after["O4"]), angle(here["C2"], here["C1"], after["O4"]), "O2...O6'", min(np.linalg.norm(here["O6"] - screw(here, t)["O2"]) for t in (-1, 1)))
    print("side arm", twist(here["O5"], here["C5"], here["C6"], here["O6"]), twist(here["C4"], here["C5"], here["C6"], here["O6"]))
    for name, element, at in atoms:
        print(name, np.round(at, 2))
    # The least way between two atoms of the two sheets that lie on each other.
    middle = [at + 0.5 * (ALONG_A + ALONG_B) + np.array([0, 0, SHIFT]) for _, _, at in atoms]
    first = [screw({"x": at + 0 * ALONG_B}, times)["x"] + n * ALONG_B for _, _, at in atoms for times in range(-2, 4) for n in (0, 1)]
    print("between the sheets", min(np.linalg.norm(p - q) for p in middle for q in first))
