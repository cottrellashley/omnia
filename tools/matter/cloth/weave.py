"""A swatch of cloth: a block that looks woven, with the ends of its threads standing out round it."""
import math
import numpy as np
from sample import Look, Piece, MM

# How far apart the threads lie that run along y, and those along x, as the look `woven` has them.
THREADS = (0.3413, 0.5)
SWAYS = 0.080
WEAVE = 4
WIDE, DEEP, HALF = 7.5 * THREADS[0], 3.5 * THREADS[1], 0.25
CLOTH = Look("#4d5566", rough=0.82, look="woven", wide=1.0e-3)
FIBRE = Look("#4d5566", rough=0.55, look="soft")  # Of the same colour, so that it takes on that of a coat.


def turns_over(away):
    return 0.5 + 0.5 * math.cos(max(-1, min(1, away / 0.90)) * math.pi)


def height(first, nth, along):
    """How high the middle of a thread lies: the nth along y, or the nth along x."""
    share = along / THREADS[1 if first else 0]
    from_turn = share - (WEAVE * round((share + nth) / WEAVE) - nth)
    return SWAYS * (1 - 2 * turns_over(from_turn)) * (1 if first else -1)


def loose_end(name, rng, long, seed):
    """The end of a thread that comes out of the cloth at the start, and runs along -y. Its last fibres have come apart."""
    piece = Piece(name, MM)
    aside, down = rng.uniform(-0.06, 0.06), rng.uniform(-0.05, 0.02)
    way = [np.array([0, 0.16, 0]), np.array([0, -0.03, 0]), np.array([0.5 * aside, -0.5 * long, 0.6 * down]), np.array([aside, -long, down])]
    piece.thread(way, 0.118, CLOTH, last=0.062)
    last = way[-1]
    for nth in range(15):
        angle = 2 * math.pi * nth * 0.382 + rng.uniform(-0.3, 0.3)
        out = np.array([math.cos(angle), 0, math.sin(angle)])
        # Those from the middle go on straight, and those from the outside spread.
        wide = math.sqrt((nth + 0.5) / 15)
        far = rng.uniform(0.05, 0.13) + 0.20 * rng.random() ** 3
        spread = wide * rng.uniform(0.3, 1.0)
        start = last + 0.066 * wide * out + np.array([0, 0.09, 0])
        middle = last + (0.070 * wide + 0.03 * spread) * out + np.array([0, -0.4 * far, 0])
        end = last + (0.074 * wide + 0.13 * spread * far / 0.2) * out + np.array([0.02 * rng.normal(), -far, 0.02 * rng.normal() - 0.02])
        piece.thread([start, middle, end], 0.0082, FIBRE, last=0.0055)
    return piece


def weave():
    rng = np.random.default_rng(11)
    pieces = [Piece("the cloth", MM).block((WIDE, DEEP, HALF), 0.012, CLOTH, seed=3)]
    ends = [loose_end(f"a loose end {word}", rng, long, 0) for word, long in (("one", 0.30), ("two", 0.52), ("three", 0.78), ("four", 0.40))]
    for nth in range(-7, 8):
        for side in (-1, 1):
            at = np.array([nth * THREADS[0], side * DEEP, height(True, nth, side * DEEP)])
            # The first piece runs along -y, so the far side needs a half turn.
            rng.choice(ends).place(at, about=(0, 0, 1), by=(0 if side < 0 else 180) + rng.uniform(-6, 6))
    for nth in range(-3, 4):
        for side in (-1, 1):
            at = np.array([side * WIDE, nth * THREADS[1], height(False, nth, side * WIDE)])
            rng.choice(ends).place(at, about=(0, 0, 1), by=(-90 if side < 0 else 90) + rng.uniform(-6, 6), size=1.08)
    return pieces + ends
