"""python skin.py <out.yaml> <3tnu.cif.gz>: the way into skin."""
import sys
import numpy as np
from sample import NM, Look, Piece, Sample, UM, MM
import skin_cell as single
import skin_threads as inside
from clouds import clouds, middle_of
from links import GROUPS, upon
from measured import atoms_of
from proteins import balls, laid_along, one_link
from skin_told import ABOUT, told
from told import recipe

A = 1e-10
out, chains = sys.argv[1:3]
SKIN = Look("#c89a7c", rough=0.42, glow=0.012, look="furrowed", wide=1.0e-3)
WIDE, DEEP, HALF = 2.45, 1.8, 0.6  # How far the piece reaches from its middle, in mm.
CUT = (125, 60, 85)  # The same for the piece with its layers, in thousandths of that. It lies in the upper front edge of the first.
CHOSEN = ("A", 366)  # A tyrosine that lies on the outside, not far from the middle.
WASHES = {("A", "C"): "#e3b583", ("B", "C"): "#c0786a", "N": "#8f7be6", "O": "#5b93e8", "S": "#e6cf52"}

cell, thread_at = single.cell()
threads, coil_at = inside.threads()
atoms = [one for one in atoms_of(chains) if one[2] != "HOH"]
ring = np.mean([at for chain, n, _, name, _, at in atoms if (chain, n) == CHOSEN and name in ("CG", "CZ", "CE1", "CE2")], axis=0)
atoms = laid_along(atoms, ring)
reach = max(np.linalg.norm(at) for *_, at in atoms)
kind, link = one_link(atoms, *CHOSEN)
middle, long = middle_of([at for *_, at in link])
oxygen = upon([at for group, _, at in link if group == "O"])
print(len(atoms), "atoms in the chains, which reach", reach, "and", len(link), "in the link of", kind, "which reaches", long)


def sample(step, *given, **more):
    return Sample(f"block:matter/skin/{step}", *given, **told.of(step), **more)


FLESH = ("#120a08", "#6e5348", None)
samples = [
    sample("surface", "A piece of skin", 3.15e-3, FLESH, [Piece("the skin", MM).block((WIDE, DEEP, HALF), 0.02, SKIN, seed=4)], top=HALF * MM, next=("block:matter/skin/layers", np.array([0, CUT[1] / 1000 - DEEP, HALF - CUT[2] / 1000]) * MM)),
    sample("layers", "Its layers", 1.6e-4, FLESH, [Piece("the skin", UM).block(CUT, 1.2, SKIN, seed=4)], next=("block:matter/skin/cell", np.array([0, 16 - CUT[1], CUT[2]]) * UM)),
    sample("cell", "One dead cell", 2.0e-5, FLESH, cell, next=("block:matter/skin/threads", thread_at * UM)),
    sample("threads", "The threads in it", 2.1e-7, ("#120a08", "#6e4a3c", 9.0e-7), threads, next=("block:matter/skin/coil", coil_at * NM)),
    sample("coil", "Two chains of keratin", (reach + 2) * A, ("#0c0b0d", "#54505c", 4.0e-8), balls(atoms, WASHES), next=("block:matter/skin/link", middle * A)),
    sample("link", "One link of a chain", (long + 0.9) * A, ("#070502", "#2a2214", 1.6e-9), clouds(link, middle, GROUPS, haze=("C", "#c98a3a")), next=("block:matter/shared/core", (oxygen - middle) * A)),
]
open(out, "w").write(recipe("skin", "Skin", "alive", "layers-of-living-skin", samples, told, ABOUT))
