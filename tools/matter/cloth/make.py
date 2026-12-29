"""The way into a piece of cloth: python cloth/make.py <out.yaml>."""
import os
import sys
import numpy as np
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
from sample import NM, Sample, UM, MM
import weave as outside
import yarn as thread
import fibre as single
import fibrils as wall
import crystal as sheets
from clouds import clouds, middle_of
from words import ABOUT, told
from told import recipe

A = 1e-10
out = sys.argv[1]
yarn, fibre_at, slant = thread.yarn()
fibre, wall_at, leans = single.fibre(slant)
fibrils, crystal_at = wall.fibrils(leans)
crystal, link_at, cell = sheets.crystal()
print("the fibre lies at", fibre_at, "and slants by", slant, "its threads by", leans, "the crystal at", crystal_at, "the link at", link_at)

atoms = [(element, element, sheets.laid(at)) for element, at in cell]
middle, reach = middle_of([at for _, _, at in atoms])
GROUPS = {
    "C": ("carbons", ("#ffe3b0", "#e0a94e"), 0.62),
    "O": ("oxygens", ("#a8caff", "#3f86ea"), 0.8),
    "H": ("hydrogens", ("#c4d6dc",), 0.55),
}
oxygen = min((at for group, _, at in atoms if group == "O"), key=lambda at: np.linalg.norm(at - middle))
print("reach of the link", reach, "atoms", len(atoms))


def sample(step, *given, **more):
    return Sample(f"block:matter/cloth/{step}", *given, **told.of(step), **more)


samples = [
    sample("weave", "A piece of cloth", 3.15e-3, ("#0b0c10", "#59616f", None), outside.weave(), top=outside.HALF * MM, next=("block:matter/cloth/yarn", np.array([0, 1.0, outside.HALF - 0.131]) * MM)),
    sample("yarn", "One of its threads", 3.4e-4, ("#0d0c0a", "#6b655a", None), yarn, next=("block:matter/cloth/fibre", fibre_at * UM)),
    sample("fibre", "One fibre of cotton", 3.0e-5, ("#100d08", "#7a6c50", None), fibre, next=("block:matter/cloth/fibrils", wall_at * UM)),
    sample("fibrils", "The threads in its wall", 3.1e-7, ("#0f0c07", "#75663f", 1.4e-6), fibrils, next=("block:matter/cloth/crystal", crystal_at * NM)),
    sample("crystal", "A crystal of cellulose", 5.6e-9, ("#0c0b0d", "#4f5562", 2.4e-8), crystal, beat=1e-12, next=("block:matter/cloth/cellulose", (link_at + middle) * A)),
    sample("cellulose", "One link of cellulose", (reach + 0.9) * A, ("#070502", "#2a2214", 1.5e-9), clouds(atoms, middle, GROUPS, haze=("C", "#c98a3a")), next=("block:matter/shared/core", (oxygen - middle) * A)),
]
open(out, "w").write(recipe("cloth", "Cloth", "worn", "threads-of-a-twill", samples, told, ABOUT))
