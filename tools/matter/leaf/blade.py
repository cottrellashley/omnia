"""A piece that is cut out of the blade of a leaf, with one of its larger veins."""
import math
import numpy as np
from sample import Look, Piece, MM

WIDE, DEEP, HALF = 2.5, 1.85, 0.149
GREEN = Look("#5f8a2c", rough=0.36, look="veined", wide=1.0e-3)
HAIR = Look("#d8cfae", rough=0.6)


def line(y):
    """Where the vein runs that the look of a leaf has along y."""
    return 0.10 * y + 0.09 * math.sin(1.3 * y)


def blade():
    pieces = [Piece("the blade", MM).block((WIDE, DEEP, HALF), 0.012, GREEN, seed=3)]
    # The vein stands out below. It bends a little, so it is laid in short pieces.
    vein = Piece("a vein", MM)
    steps = np.linspace(-DEEP + 0.004, DEEP - 0.004, 9)
    ring = [(math.cos(t), math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13, endpoint=False)]
    for start, end in zip(steps[:-1], steps[1:]):
        vein.solid([(line(y) + 0.155 * a, y, -0.105 + 0.15 * b) for y in (start, end) for a, b in ring], GREEN)
    pieces.append(vein)
    return pieces
