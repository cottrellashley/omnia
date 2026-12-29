"""What is said of each sample of skin, and which source holds which facts."""
from told import Told

NOTES = {
    "surface": """
A piece of living skin, 4.9 mm wide and 3.6 mm deep, cut out down to a depth of 1.2 mm. Fine furrows run over it in several
ways and cross, so that it is laid out in small cushions. Pores open in it. The small plates that come off it are dead cells.
On the cut side the upper skin lies on the lower one, which is woven from threads.

How thick the upper skin is was measured in living people. The look `furrowed` tells the furrows, the pores, the plates and
the cut, and how far apart all of them lie is arranged by eye. The colour is that of one person of many.
""",
    "layers": """
The upper skin in a cut, a quarter of a millimetre wide. At its foot tall cells stand side by side and divide. The new ones
are pushed up, get flat and die. On top lie dead ones, flat as leaves. Below is the lower skin with its threads and small
loops of blood.

The dead layer is 12 thousandths of a millimetre thick, and the whole upper skin 87. Both are means that were measured in
living people. How large the living cells are, how deep the upper skin reaches down between the loops, and the colours are
arranged by eye. The kernels are violet, as in a cut that has been stained.
""",
    "cell": """
One dead cell from the uppermost layer, among others that lie over it and under it like shingles. Part of its lid has been
taken off. It is full of threads of keratin, packed side by side. The dark dots on its lid are rivets that held the next
cell, and that one has come off.

Such cells are 25 to 35 thousandths of a millimetre wide and between 0.2 and 1 of them thick. That was measured. Their
outlines and folds, and where the rivets sit, are arranged by eye.
""",
    "threads": """
The threads in that cell from close by, a third of a thousandth of a millimetre wide. Each is ten millionths of a millimetre
thick, and is made of finer ones that lie in a ring round a core. The small dark balls stand for other proteins that lie
between them.

How thick a thread is, and that about six finer ones make its ring, was measured in cells from the skin of a mouse. That the threads lie
in layers and how these cross is arranged by eye.
""",
    "coil": """
A stretch of two chains of keratin, 15 millionths of a millimetre long, with the 1,504 atoms of it that were found. Each chain
is wound up like a spring, and the two are wound round each other. About twelve such pairs side by side make one thread.
Carbon is sand coloured in one chain and red brown in the other. Oxygen is blue, nitrogen violet and sulfur yellow.

Where each atom lies was measured in a crystal of the chains 5 and 14 of human keratin. Hydrogen is too light to be found
that way, and has been left out.
""",
    "link": """
One link of a chain. It is tyrosine, one of the twenty kinds of links that proteins are built from: a ring of six carbons on
a short stalk. The last atom of the link before it and the first one of the next are shown too, 23 atoms in all.

Each atom is drawn as the cloud of its electrons. Where carbon, nitrogen and oxygen lie was measured. Where hydrogen lies
follows from the usual lengths and angles of its bonds. Oxygen is blue, as in the sample of water, because the way goes on
into the core of one of them.
""",
}

SOURCES = {
    "layers-of-living-skin": dict(
        title="Noninvasive determination of epidermal and stratum corneum thickness in vivo using two-photon microscopy and optical coherence tomography. Impact of body area, age, and gender",
        by="Carolin Czekalla, Karl Heinz Schönborn, Jürgen Lademann and Martina C. Meinke",
        link="https://doi.org/10.1159/000497475",
        licence="All rights reserved. Facts only",
        credit="Czekalla and others 2019, Skin Pharmacology and Physiology 32, 142-150",
    ),
    "dead-cells-of-skin": dict(
        title="Corneocytes. Relationship between structural and biomechanical properties",
        by="Ana S. Évora, Michael J. Adams, Simon A. Johnson and Zhibing Zhang",
        link="https://doi.org/10.1159/000513054",
        licence="None stated. Facts only",
        credit="Évora and others 2021, Skin Pharmacology and Physiology 34, 146-161",
    ),
    "threads-in-a-skin-cell": dict(
        title="Structural heterogeneity of cellular K5/K14 filaments as revealed by cryo-electron microscopy",
        by="Miriam S. Weber, Matthias Eibauer, Suganya Sivagurunathan, Thomas M. Magin, Robert D. Goldman and Ohad Medalia",
        link="https://doi.org/10.7554/eLife.70307",
        licence="CC BY 4.0. Facts only",
        credit="Weber and others 2021, eLife 10, e70307",
    ),
    "two-chains-of-keratin": dict(
        title="Heterocomplex of coil 2B domains of human intermediate filament proteins, keratin 5 and keratin 14. Entry 3TNU of the protein data bank",
        by="C. H. Lee, M. S. Kim, B. M. Chung, D. J. Leahy and P. A. Coulombe",
        link="https://doi.org/10.2210/pdb3tnu/pdb",
        licence="CC0 1.0",
        credit="Lee and others 2012, Nature Structural and Molecular Biology 19, 707-715. Entry 3TNU of the Worldwide Protein Data Bank",
    ),
}

MEASURED = {
    "surface": ["layers-of-living-skin"],
    "layers": ["layers-of-living-skin"],
    "cell": ["dead-cells-of-skin"],
    "threads": ["threads-in-a-skin-cell"],
    "coil": ["two-chains-of-keratin"],
    "link": ["two-chains-of-keratin"],
}

ABOUT = """
The way into the skin of a person, from its furrows down to one link of a chain of keratin. The last step leads into the core
of an atom, which all matter shares. The hair of people goes on into the same two chains.

Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED, as_measured=("coil",))
