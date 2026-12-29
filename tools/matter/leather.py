"""python leather.py <out.yaml> <1cag.cif.gz>: the way into leather."""
import sys
import numpy as np
from sample import NM, Look, Piece, Sample, UM, MM
import leather_inside as inside
from clouds import clouds, middle_of
from measured import atoms_of
from proteins import balls, laid_along, one_link
from told import recipe
from leather_told import ABOUT, told
from links import GROUPS, upon

A = 1e-10
out, chains = sys.argv[1:3]
LEATHER = Look("#6a4530", rough=0.44, look="furrowed", wide=1.0e-3)
WIDE, DEEP, HALF = 2.5, 1.75, 0.7  # How far the piece reaches from its middle, in mm.
CHOSEN = ("A", 17)
WASHES = {("A", "C"): "#e3b583", ("B", "C"): "#c0786a", ("C", "C"): "#9c7a4e", "N": "#8f7be6", "O": "#5b93e8"}
bundles, thread_at = inside.bundles()
threads, helix_at = inside.threads()
atoms = [one for one in atoms_of(chains) if one[2] not in ("HOH", "ACY")]
ring = np.mean([at for chain, n, _, name, _, at in atoms if (chain, n) == CHOSEN and name in ("CB", "CG", "CD")], axis=0)
atoms = laid_along(atoms, ring)
reach = max(np.linalg.norm(at) for *_, at in atoms)
kind, link = one_link(atoms, *CHOSEN)
middle, long = middle_of([at for *_, at in link])
oxygen = upon([at for group, _, at in link if group == "O"])
print(len(atoms), "atoms in the chains, which reach", reach, "and", len(link), "in the link of", kind, "which reaches", long)


def sample(step, *given, **more):
    return Sample(f"block:matter/leather/{step}", *given, **told.of(step), **more)


samples = [
    sample("grain", "A piece of leather", 3.15e-3, ("#0e0a08", "#5f5048", None), [Piece("the leather", MM).block((WIDE, DEEP, HALF), 0.02, LEATHER, seed=6)], top=HALF * MM, next=("block:matter/leather/bundles", np.array([0.1, 0.02 - DEEP, HALF - 0.2]) * MM)),
    sample("bundles", "The bundles in it", 4.0e-5, ("#0e0a08", "#5f4c40", None), bundles, next=("block:matter/leather/threads", thread_at * UM)),
    sample("threads", "The threads of a fibre", 4.3e-7, ("#0e0a08", "#5f4c40", None), threads, next=("block:matter/leather/helix", helix_at * NM)),
    sample("helix", "Three chains of collagen", (reach + 2) * A, ("#0c0b0d", "#54505c", 4.0e-8), balls(atoms, WASHES), next=("block:matter/leather/link", middle * A)),
    sample("link", "One link of a chain", (long + 0.9) * A, ("#070502", "#2a2214", 1.6e-9), clouds(link, middle, GROUPS, haze=("C", "#c98a3a")), next=("block:matter/shared/core", (oxygen - middle) * A)),
]
open(out, "w").write(recipe("leather", "Leather", "tanned", "weave-of-leather", samples, told, ABOUT))
