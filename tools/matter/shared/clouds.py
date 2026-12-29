"""Atoms as clouds of the places where their electrons are found."""
import numpy as np
from sample import Look, Piece

A = 1e-10
# How far from the kernel an electron of each shell is found most often, the number of the shell, and how many there are.
SHELLS = {
    "C": [(0.092, 1, 2), (0.62, 2, 4)],
    "N": [(0.078, 1, 2), (0.53, 2, 5)],
    "O": [(0.069, 1, 2), (0.46, 2, 6)],
    "S": [(0.033, 1, 2), (0.16, 2, 8), (0.80, 3, 6)],
    "H": [(0.46, 1, 1)],
}


def middle_of(places):
    """The middle of the smallest ball that holds all of them, and its radius."""
    places = np.array(places)
    middle = 0.5 * (places.max(axis=0) + places.min(axis=0))
    for step in range(3000):
        far = places - middle
        worst = np.argmax((far**2).sum(axis=1))
        middle = middle + far[worst] / (step + 2)
    return middle, float(np.sqrt(((places - middle) ** 2).sum(axis=1).max()))


def clouds(atoms, middle, groups, dots=100, seed=40, haze=None):
    """`atoms` are (group, element, place), and `groups` say for each its name, the colours of its shells and its glow."""
    pieces = []
    for group, (name, washes, glow) in groups.items():
        chosen = [(element, at) for own, element, at in atoms if own == group]
        element = chosen[0][0]
        piece = Piece(name, A)
        for (radius, number, electrons), wash in zip(SHELLS[element], washes):
            seed += 1
            if radius < 0.1:
                piece.dots(70 * electrons, Look(wash, glow=0.36), shell=(radius, number), pixels=1.2, seed=seed)
            else:
                piece.dots(round(dots * electrons), Look(wash, glow=glow), shell=(radius, number), pixels=1.2, seed=seed)
        for _, at in chosen:
            piece.place(at - middle)
        pieces.append(piece)
    if haze:
        group, wash = haze
        veil = Piece("a haze along its rings", A).dots(14, Look(wash, glow=0.045), shell=(0.6, 2), pixels=44, seed=seed + 1)
        for own, _, at in atoms:
            if own == group:
                veil.place(at - middle)
        pieces.append(veil)
    return pieces
