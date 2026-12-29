"""The way into hair: python hair/make.py <out.yaml>."""
import os
import sys
import numpy as np
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
from sample import NM, Sample, UM
import lock as outside
import inside
from words import ABOUT, told
from told import recipe

out = sys.argv[1]
lock, hair_at = outside.lock()
strand, cut_at = outside.strand()
thick, end_at = inside.thick_threads()
fine, coil_at = inside.fine_threads()


def sample(step, *given, **more):
    return Sample(f"block:matter/hair/{step}", *given, **told.of(step), **more)


AIR = ("#0f0c0a", "#655448", None)
samples = [
    sample("lock", "A lock of hair", 3.15e-3, AIR, lock, next=("block:matter/hair/strand", (hair_at + np.array([0, 60, 0])) * UM)),
    sample("strand", "One hair", 1.05e-4, AIR, strand, next=("block:matter/hair/inside", cut_at * UM)),
    sample("inside", "The inside of it", 1.06e-6, ("#0d0906", "#5e4535", None), thick, next=("block:matter/hair/threads", end_at * NM)),
    sample("threads", "Its fine threads", 6.6e-8, ("#0d0906", "#5e4535", 3.0e-7), fine, next=("block:matter/skin/coil", coil_at * NM)),
]
open(out, "w").write(recipe("hair", "Hair", "grown", "inside-of-hair", samples, told, ABOUT))
