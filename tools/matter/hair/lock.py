"""A lock of hair that was cut off, and one hair of it with its layers taken off."""
import math
import numpy as np
from sample import Look, Piece, UM

WASHES = ("#6e4628", "#5a371f", "#7d5432", "#643e23")
HAIRS = [Look(wash, rough=0.34, look="scaly", wide=6.5e-6) for wash in WASHES]
SCALES = Look("#6e4628", rough=0.34, look="scaly", wide=6.5e-6)
UNDER = Look("#7a5233", rough=0.38, look="scaly", wide=6.5e-6)
INSIDE = Look("#8a5a36", rough=0.55, look="stranded", wide=3.6e-6)
CELL = Look("#9a6a43", rough=0.5, look="stranded", wide=0.5e-6)
MARROW = Look("#2c1b11", rough=0.8, look="soft", wide=5e-6)


def lock():
    """The pieces, and the end of the hair where the way goes on."""
    rng = np.random.default_rng(31)
    pieces = [Piece(f"hairs {nth + 1}", UM) for nth in range(8)]
    steps = np.linspace(0, 1, 9)
    long = 5200.0
    for nth, piece in enumerate(pieces):
        phase, wide, high = rng.uniform(0, 1.4), rng.uniform(260, 420), rng.uniform(40, 130)
        path = [np.array([wide * math.sin(4.2 * s + phase), long * s, high * math.sin(6.1 * s + 2 * phase)]) for s in steps]
        path = [at - path[0] for at in path]
        piece.thread(path, float(rng.uniform(26, 37)), HAIRS[nth % 4])
    chosen = None
    for layer in range(6):
        half = 1500 * math.sqrt(1 - ((layer - 2.5) / 3.6) ** 2)
        count = round(2 * half / 84)
        for column in range(count):
            x = -half + (column + 0.5) * 2 * half / count + rng.uniform(-16, 16)
            z = (layer - 2.5) * 78 + rng.uniform(-14, 14) + 190 * (1 - (x / 1500) ** 2) - 150
            at = np.array([x, -2600 + rng.uniform(-90, 90), z])
            pieces[int(rng.integers(8))].place(at, about=(rng.normal() * 0.6, 0.15, 1), by=float(rng.normal() * 1.3))
            if layer == 5 and (chosen is None or abs(x) < abs(chosen[0])):
                chosen = at
    # A few stand off.
    for nth in range(6):
        x = rng.uniform(-1300, 1300)
        pieces[nth].place((x, -2500 + rng.uniform(-60, 60), 190 + rng.uniform(0, 80)), about=(-0.3, 0.1, 1), by=float(rng.uniform(5, 12) * rng.choice([-1, 1])))
    return pieces, chosen


def round_solid(piece, radius, start, end, look, sides=30):
    ring = [(math.sin(t), math.cos(t)) for t in np.linspace(0, 2 * math.pi, sides, endpoint=False)]
    piece.solid([(radius * a, y, radius * b) for y in (start, end) for a, b in ring], look)
    return piece


def strand():
    """One hair, 70 thousandths of a millimetre thick. Its shingles have been taken off in front."""
    rng = np.random.default_rng(5)
    pieces = [round_solid(Piece("its shingles", UM), 35.0, -22, 118, SCALES), round_solid(Piece("the shingles under them", UM), 33.4, -36, -20, UNDER)]
    pieces.append(round_solid(Piece("the inside of it", UM), 31.6, -70, -30, INSIDE))
    pieces.append(round_solid(Piece("its marrow", UM), 5.2, -70.6, -60, MARROW, 16))
    # Long cells stand out where it was cut.
    cells = [Piece(f"cells of the inside {nth + 1}", UM) for nth in range(3)]
    for nth, piece in enumerate(cells):
        half = (1.2, 1.6, 2.1)[nth]
        piece.egg((0, -30, 0), (0, 30, 0), half, CELL)
    for _ in range(26):
        turn, far = rng.uniform(0, 6.28), 29.5 * math.sqrt(rng.uniform(0.05, 1))
        out = rng.uniform(2, 17)
        lean = rng.normal(size=2) * 0.06
        cells[int(rng.integers(3))].place((far * math.sin(turn), -70 - out + 30, far * math.cos(turn)), about=(math.cos(turn) + lean[0], 0.02, -math.sin(turn) + lean[1]), by=float(rng.uniform(0, 5)))
    pieces += cells
    return pieces, np.array([-9.0, -70.0, 17.0])
