"""Chains of a protein as they were measured: all of their atoms as balls, and one link of them as clouds."""
import math
import numpy as np
from measured import atoms_of
from sample import Look, Piece

A = 1e-10
# How large an atom is drawn, in angstroms: as far as it keeps others away, more or less.
SIZES = {"C": 1.55, "N": 1.45, "O": 1.40, "S": 1.75}
# How long a bond to hydrogen is.
TO_HYDROGEN = {"C": 1.09, "N": 1.01, "O": 0.97, "S": 1.34}


def laid_along(atoms, facing):
    """Turns a long molecule until it lies along x, and until `facing`, a place of it, looks at whoever comes down to it."""
    places = np.array([at for *_, at in atoms])
    middle = 0.5 * (places.max(axis=0) + places.min(axis=0))
    _, _, axes = np.linalg.svd(places - places.mean(axis=0), full_matrices=False)
    along = axes[0]
    ends = (places - middle) @ along
    middle = middle + along * 0.5 * (ends.max() + ends.min())
    # The middle lies on the axis of it.
    rest = places - middle
    rest = rest - np.outer(rest @ along, along)
    middle = middle + rest.mean(axis=0)
    out = facing - middle
    out = out - along * (out @ along)
    out = out / np.linalg.norm(out)
    aside = np.cross(out, along)
    # `out` goes to (0, -0.6, 0.8), and `along` to x.
    turn = np.array([along, -0.6 * out + 0.8 * aside, 0.8 * out + 0.6 * aside])
    if np.linalg.det(turn) < 0:
        turn[1:] = np.array([-0.6 * out - 0.8 * aside, 0.8 * out - 0.6 * aside])
    return [(*own, turn @ (at - middle)) for *own, at in atoms]


def balls(atoms, washes, rough=0.5, glow=None, look="soft"):
    """The atoms as balls. `washes` says for a chain and an element which colour it has, or for an element alone."""
    heaps = {}
    for chain, _, _, _, element, at in atoms:
        key = (chain, element) if (chain, element) in washes else element
        heaps.setdefault(key, []).append((element, at))
    names = {"C": "carbons", "N": "nitrogens", "O": "oxygens", "S": "sulfurs", "H": "hydrogens"}
    pieces = []
    for key in washes:
        if key not in heaps:
            continue
        element = heaps[key][0][0]
        name = names[element] if isinstance(key, str) else f"{names[element]} of chain {key[0]}"
        piece = Piece(name, A).ball((0, 0, 0), SIZES[element], Look(washes[key], rough=rough, glow=glow, look=look, wide=SIZES[element] * 2e-10))
        for _, at in heaps[key]:
            piece.place(at)
        pieces.append(piece)
    return pieces


def one_link(atoms, chain, number, before="C", after="N"):
    """One link of a chain with its hydrogens, and the two atoms of its neighbours that it is tied to: (group, element, place)."""
    own = {name: (element, at) for c, n, _, name, element, at in atoms if c == chain and n == number}
    kind = next(kind for c, n, kind, *_ in atoms if c == chain and n == number)
    near = {}
    for c, n, _, name, element, at in atoms:
        if c == chain and n == number - 1 and name == before:
            near["before"] = (element, at)
        if c == chain and n == number + 1 and name == after:
            near["after"] = (element, at)
    every = {**own, **near}
    out = [(element, element, at) for element, at in every.values()]
    # Hydrogen is too light to be seen in such a measurement. It follows from how many bonds each atom makes.
    wanted = HYDROGENS[kind]
    for name, (count, shape) in wanted.items():
        element, at = own[name]
        tied = [other - at for key, (_, other) in every.items() if key != name and np.linalg.norm(other - at) < 1.95]
        for way in hydrogens_of(tied, count, shape):
            out.append(("H", "H", at + TO_HYDROGEN[element] * way))
    return kind, out


def hydrogens_of(tied, count, shape):
    """The ways in which hydrogens stand off an atom: away from all that it is tied to."""
    ways = [one / np.linalg.norm(one) for one in tied]
    away = -np.sum(ways, axis=0)
    away = away / np.linalg.norm(away)
    if count == 1 and shape != "bent":
        return [away]
    if count == 1:
        # One bond, and a hydrogen aslant to it, as in a hydroxyl.
        side = np.cross(ways[0], [0.31, 0.22, 0.92])
        side = side / np.linalg.norm(side)
        return [ways[0] * math.cos(math.radians(109.5)) + side * math.sin(math.radians(109.5))]
    if count == 2:
        side = np.cross(ways[0], ways[1])
        side = side / np.linalg.norm(side)
        half = math.radians(54.75)
        return [away * math.cos(half) + side * math.sin(half), away * math.cos(half) - side * math.sin(half)]
    first = np.cross(ways[0], [0.31, 0.22, 0.92])
    first = first / np.linalg.norm(first)
    second = np.cross(ways[0], first)
    tilt = math.radians(109.5)
    return [ways[0] * math.cos(tilt) + math.sin(tilt) * (math.cos(turn) * first + math.sin(turn) * second) for turn in (0, 2 * math.pi / 3, 4 * math.pi / 3)]


# How many hydrogens each atom of a link holds.
HYDROGENS = {
    "TYR": {"N": (1, ""), "CA": (1, ""), "CB": (2, ""), "CD1": (1, ""), "CD2": (1, ""), "CE1": (1, ""), "CE2": (1, ""), "OH": (1, "bent")},
    "HYP": {"CA": (1, ""), "CB": (2, ""), "CG": (1, ""), "CD": (2, ""), "OD1": (1, "bent")},
}
