"""The way into rubber: python rubber/make.py <out.yaml>."""
import os
import sys
import numpy as np
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
import chains as inside
import road
import soot as black
from clouds import clouds, middle_of
from links import GROUPS, upon
from words import ABOUT, told
from sample import NM, Sample, UM, MM
from told import recipe

A = 1e-10
out = sys.argv[1]
tread, crumb_at, high = road.tread()
crumb, soot_at = road.crumb()
soot, chains_at = black.soot()
names, places, middle, left_out, long_ones, wholes, crowd = inside.chains()
chains = inside.pieces_of(names, places, left_out, long_ones, wholes, crowd)
# One tie: without the hydrogens in whose place the chains go on.
link = [(name, name, places[nth]) for nth, name in enumerate(names) if nth not in left_out]
at, long = middle_of([one for *_, one in link])
oxygen = upon([one for group, _, one in link if group == "O"])
print(len(link), "atoms in the tie, which reaches", long)
GROUPS = {**{name: how for name, how in GROUPS.items() if name != "N"}, "S": ("sulfurs", ("#fff6b8", "#f6dc5a", "#e8c72c"), 0.62)}


def sample(step, *given, **more):
    return Sample(f"block:matter/rubber/{step}", *given, **told.of(step), **more)


samples = [
    sample("tread", "A piece of a tyre", 3.15e-3, ("#0b0b0c", "#55585e", None), tread, top=high * MM, next=("block:matter/rubber/crumb", crumb_at * MM)),
    sample("crumb", "A crumb that comes off it", 4.0e-5, ("#0b0b0c", "#4e5056", None), crumb, next=("block:matter/rubber/soot", soot_at * UM)),
    sample("soot", "The soot in it", 4.3e-7, ("#120d08", "#5a4730", 1.4e-6), soot, next=("block:matter/rubber/chains", (chains_at - np.array([0, 0, 0.1 * inside.TOP])) * NM)),
    sample("chains", "Chains of rubber on the soot", inside.REACH * A, ("#120d08", "#5a4730", 2.2e-8), chains, next=("block:matter/rubber/tie", at * A)),
    sample("tie", "Two chains tied by sulphur", (long + 0.9) * A, ("#070502", "#2a2214", 1.6e-9), clouds(link, at, GROUPS, haze=("C", "#c98a3a")), next=("block:matter/shared/core", (oxygen - at) * A)),
]
open(out, "w").write(recipe("rubber", "Rubber", "worn", "soot-in-rubber", samples, told, ABOUT))
