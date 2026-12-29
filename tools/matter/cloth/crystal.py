"""One of the fine threads: chains of cellulose side by side in flat sheets, atom by atom."""
import math
import numpy as np
from sample import Look, Piece
import cellulose

A = 1e-10
# How many chains lie in each sheet, from the uppermost down.
SHEETS = (3, 4, 5, 5, 5, 5, 5, 5, 4, 3)
BALLS = {"C": 0.82, "O": 0.78, "H": 0.50}
LOOKS = {"C": Look("#c9b37e", rough=0.42), "O": Look("#4f86d8", rough=0.42), "H": Look("#efe8d6", rough=0.5)}


def laid(at):
    """From the axes of the crystal to those of the sample: the chains run along y, and the sheets lie flat."""
    return np.array([at[1], -at[2], at[0]])


def crystal():
    """Tells the pieces, and where a link of a chain lies that the way goes on into, with its atoms."""
    here, atoms, _, _ = cellulose.chains()
    cell = [(element, at) for _, element, at in atoms]
    cell += [(element, np.array([-at[0], -at[1], at[2] + cellulose.C / 2])) for element, at in cell]
    piece = Piece("one link of a chain", A)
    for element, at in cell:
        piece.ball(laid(at), BALLS[element], LOOKS[element])
    rng = np.random.default_rng(7)
    rows = len(SHEETS)
    chosen = None
    for sheet, count in enumerate(SHEETS):
        in_middle = sheet % 2
        level = (rows - 1) / 2 - sheet
        for nth in range(count):
            # Which chain of the crystal that is, counted from its middle.
            beside = nth - (count - 1) / 2
            shift = 0.5 * in_middle - (0.5 if (count - 1) % 2 else 0)
            place = level * cellulose.ALONG_A / 2 + (beside + shift * 0) * cellulose.ALONG_B
            # Chains of two sheets that lie on each other stand half a step beside each other.
            off = ((beside * 2 + in_middle) % 2) / 2
            place = place + (0 if off == 0 else 0.5) * cellulose.ALONG_B - 0.25 * cellulose.ALONG_B
            along = cellulose.SHIFT if in_middle else 0.0
            is_outside = sheet == 0 or nth in (0, count - 1)
            # The upper sheets begin further back, so that one sees into them.
            front = 4 - (2 if sheet < 2 else 1 if sheet < 5 else 0) - int(rng.integers(2))
            steps = range(-4, front + 1) if is_outside else range(front - 1, front + 1)
            for step in steps:
                at = laid(place + np.array([0, 0, along + step * cellulose.C]))
                piece.place(at)
                if sheet == 0 and nth == count // 2 and step == 0:
                    chosen = at
    # The wall is wet. Water lies on the outside of the crystal.
    water = Piece("water", A, moves="{ stray: 5.0e-11, rock: { by: 40 } }")
    water.ball((0, 0, 0), 0.92, LOOKS["O"]).ball((0.76, 0.59, 0), 0.52, LOOKS["H"]).ball((-0.76, 0.59, 0), 0.52, LOOKS["H"])
    for nth in range(46):
        angle = rng.uniform(-0.35, math.pi + 0.35)
        far = np.array([math.cos(angle) * 24.5, 0, math.sin(angle) * 22.5])
        far = far * rng.uniform(1.0, 1.12)
        axis = rng.normal(size=3)
        water.place(far + np.array([0, rng.uniform(-32, 40), 0]), about=axis / np.linalg.norm(axis), by=rng.uniform(0, 180))
    return [piece, water], chosen, cell
