"""The way into a leaf: python leaf/make.py <out.yaml> [step ...]. It reads the proteins 1rwt and 3jcu."""
import os
import sys
import numpy as np
sys.path.insert(1, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shared"))
import sample as written
from sample import NM, Sample, UM
import blade as outside
import layers as cut
import grain as inside
import harvester as light
from measured import protein
import molecule as last
import words

A = 1e-10
out, *steps = sys.argv[1:]
# A leaf has thousands of solids, and digits that nobody needs would make its pages too heavy.
written.FINE = 5e-7
leaf = cut.Leaf()
cut.upright_cells(leaf)
chosen = cut.chosen_cell(leaf)
cell, grain_at, beside = cut.cell(leaf)
told = inside.Grain()
stack, skin_at = inside.stack()
stack_at = told.stacks[0][0]
harvester = light.Harvester(protein("1rwt"))
skins, harvester_at = light.skins(harvester, protein("3jcu"))
harvest, _ = light.harvest(harvester)
atoms = harvester.pigments("CLA")[(*harvester.before, "CLA")]
molecule, molecule_at, reach, _, _ = last.molecule(atoms, None)
oxygen = atoms["OBD"] - molecule_at


def sample(step, *given, **more):
    return Sample(f"block:matter/leaf/{step}", *given, notes=words.lines(words.NOTES[step]), evidence=words.evidence(step), **more)


samples = [
    sample("blade", "A leaf of a plane tree", 3.15e-3, ("#0a0c08", "#565f4c", None), outside.blade(), top=1.49e-4, next=("block:matter/leaf/layers", np.array([-0.85, -outside.DEEP + 0.146, 0]) * 1e-3)),
    sample("layers", "A cut through a leaf", 3.2e-4, ("#0a0f08", "#5a6b4a", None), cut.layers(leaf), next=("block:matter/leaf/cell", chosen[1] * UM)),
    sample("cell", "One of its cells", 3.95e-5, ("#0a1406", "#6d8c4a", 1.2e-4), cell, beat=30, next=("block:matter/leaf/grain", grain_at * UM)),
    sample("grain", "A green grain", 4.9e-6, ("#0c1808", "#6f8f4a", 1.6e-5), inside.grain(told, beside), beat=10, next=("block:matter/leaf/stack", stack_at * UM)),
    sample("stack", "A stack of discs", 6.05e-7, ("#0b1808", "#66894a", 1.6e-6), stack, beat=1e-3, next=("block:matter/leaf/skins", np.array(skin_at) * NM)),
    sample("skins", "The skins of two discs", 7.5e-8, ("#0a1710", "#557a52", 2.4e-7), skins, beat=1e-6, next=("block:matter/leaf/harvester", np.array(harvester_at) * NM)),
    sample("harvester", "A light harvester", 9.3e-9, ("#07130f", "#3c5f4c", 4.0e-8), harvest, next=("block:matter/leaf/chlorophyll", molecule_at * A)),
    sample("chlorophyll", "One molecule of chlorophyll", 1.16e-9, ("#010705", "#0a2a1c", 2.2e-9), molecule, next=("block:matter/shared/core", oxygen * A)),
]
head = """# The way into a leaf, from its veins down to one molecule of chlorophyll. The leaf is that of a London plane, which stands in
# the streets of many towns. The last step leads into the core of an atom, which all matter shares.
#
# Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
material: leaf
names: [{ name: Leaf, language: en }]
states: [{ state: fresh, sample: %s }]
evidence: [{ source: block:matter/source/leaf-of-a-london-plane, sure: example }]

""" % samples[0].id
open(out, "w").write(head + "---\n" + "\n---\n".join([*(one.written() for one in samples), *words.sources()]))
print("chosen", chosen[1], "grain", grain_at, "cells", len(leaf.upright), "stacks", len(told.stacks))
