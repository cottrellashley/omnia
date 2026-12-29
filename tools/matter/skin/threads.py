"""The threads of keratin in a horny cell, in layers that cross."""
import math
import numpy as np
from sample import Look, Piece, NM

HALF = 5.05  # Half as thick as a thread is.
APART, DEEP = 12.6, 11.2
WASHES = ("#d9a184", "#cc8f72", "#e2b094", "#c4866a")
THREADS = [Look(wash, rough=0.5, look="wound", wide=1.63e-8) for wash in WASHES]
STRANDS = Look("#e9b795", rough=0.45, look="soft", wide=4.0e-9)
CORE = Look("#a8604c", rough=0.5, look="soft", wide=4.0e-9)
BETWEEN = Look("#7c5a4a", rough=0.6, look="soft", wide=6.0e-9)


def threads():
    """The pieces, and the end of the thread where the way goes on."""
    rng = np.random.default_rng(12)
    pieces, ends, chosen = [], [], None
    # How far each layer reaches to the front, and how its threads lie.
    layers = [(-128, 6), (-104, -17), (-66, 11), (-20, -8), (34, 21)]
    span = 178.0
    for nth, (front, slant) in enumerate(layers):
        z = -DEEP * (len(layers) - 1 - nth)
        a = math.radians(slant)
        ahead, aside = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0])
        variants = [Piece(f"threads of layer {nth + 1} kind {one + 1}", NM) for one in range(3)]
        columns = np.arange(-math.ceil(1.35 * span / APART), math.ceil(1.35 * span / APART) + 1)
        for one, piece in enumerate(variants):
            phase = rng.uniform(0, 2 * math.pi)
            long = 330.0
            steps = np.linspace(0, long, 9)
            wave = [(1.7 * math.sin(2 * math.pi * s / 150 + phase), s, 0.9 * math.sin(2 * math.pi * s / 110 + 2 * phase)) for s in steps]
            wave = [(x - wave[0][0], s, h - wave[0][2]) for x, s, h in wave]
            piece.thread(wave, HALF, THREADS[(one + nth) % 4])
        for column in columns:
            foot = aside * (column * APART + rng.uniform(-0.9, 0.9))
            # It begins at the front edge of its layer.
            start = foot + ahead * ((front - foot[1]) / ahead[1] + rng.uniform(-6, 10))
            start[2] = z + rng.uniform(-0.7, 0.7)
            if abs(start[0]) > 172 and abs(start[0] + 330 * ahead[0]) > 172:
                continue
            piece = variants[int(rng.integers(3))]
            piece.place(start, about=(0, 0, 1), by=-slant)
            ends.append((start, slant))
            if nth == 2 and (chosen is None or abs(start[0]) < abs(chosen[0])):
                chosen = start
        pieces += variants
    # Each thread is made of finer ones round a core. They stand out a little where it was cut.
    frayed = Piece("the finer threads in each", NM)
    for nth in range(6):
        turn = 2 * math.pi * nth / 6
        frayed.rod((3.15 * math.cos(turn), -4.4, 3.15 * math.sin(turn)), (3.15 * math.cos(turn), 3, 3.15 * math.sin(turn)), 1.55, STRANDS)
    core = Piece("the core of each", NM).rod((0, -2.4, 0), (0, 3, 0), 1.75, CORE)
    for at, slant in ends:
        if abs(at[0]) > 165:
            continue
        frayed.place(at, about=(0, 0, 1), by=-slant)
        core.place(at, about=(0, 0, 1), by=-slant)
    pieces += [frayed, core]
    # Other proteins fill what is left between them.
    between = Piece("what lies between the threads", NM).ball((0, 0, 0), 1.9, BETWEEN)
    for _ in range(560):
        # They lie in the furrows between two threads.
        nth = int(rng.integers(len(layers)))
        front, slant = layers[nth]
        a = math.radians(slant)
        far = rng.uniform(front + 8, 165)
        x, y, _ = np.array([math.cos(a), -math.sin(a), 0]) * (int(rng.integers(-13, 13)) + 0.5) * APART + np.array([math.sin(a), math.cos(a), 0]) * far
        z = -DEEP * (len(layers) - 1 - nth) + rng.uniform(2.2, 3.4)
        if y < front + 3 or abs(x) > 165:
            continue
        if nth + 1 < len(layers) and y > layers[nth + 1][0] + 8:
            continue
        between.place((x, y, z), size=float(rng.uniform(0.7, 1.25)))
    pieces.append(between)
    return pieces, chosen
