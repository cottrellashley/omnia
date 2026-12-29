"""What is said of each sample of leather, and which source holds which facts."""
from told import Told

NOTES = {
    "grain": """
A piece of leather, 5 mm wide, 3.5 mm deep and 1.4 mm thick. It was the skin of an animal. Its hair and the upper skin have
been taken off, and what is left has been tanned. The furrows and pores on it are still those of the skin. On the cut side one
sees what it is made of: bundles of fibres, woven through each other.

That this weave is still whole in leather was seen under the microscope. The look `furrowed` tells the furrows, the pores and
the cut. How far apart all of them lie, and how thick the piece is, is arranged by eye. The colour is that of one dye of many.
""",
    "bundles": """
The inside of leather, 80 thousandths of a millimetre wide. Its fibres lie side by side in flat bundles, and these go over
and under each other. Nothing glues them. How strong the leather is depends on the angle at which they cross.

How thick the fibres and the bundles are, and where each of them runs, is arranged by eye.
""",
    "threads": """
The threads that a fibre of leather is built from. Each is 57 millionths of a millimetre thick, and a band goes across it every
64 of them. The bands come from how its long molecules lie: side by side, each a step further on than the last. The grain on
the cut ends is those molecules.

How thick the threads are and how far apart their bands lie was measured in the leather of sheep. How the threads lie is
arranged by eye.
""",
    "helix": """
A stretch of collagen, nine millionths of a millimetre long, with the 565 atoms of it that were found. Three chains are wound
round each other. This piece was made for the measurement. Its links are proline, hydroxyproline and glycine, over and over,
with one alanine in the middle. Carbon has a colour of its own in each chain. Oxygen is blue and nitrogen violet.

Where each atom lies was measured in a crystal. Hydrogen is too light to be found that way, and has been left out.
""",
    "link": """
One link of a chain. It is hydroxyproline: a ring of four carbons and a nitrogen, with an oxygen on it. The last atom of the
link before it and the first one of the next are shown too, 17 atoms in all.

Each atom is drawn as the cloud of its electrons. Where carbon, nitrogen and oxygen lie was measured. Where hydrogen lies
follows from the usual lengths and angles of its bonds. Oxygen is blue, as in the sample of water, because the way goes on
into the core of one of them.
""",
}

SOURCES = {
    "weave-of-leather": dict(
        title="The anatomy of leather",
        by="B. M. Haines and J. R. Barlow",
        link="https://doi.org/10.1007/BF00543698",
        licence="None stated. Facts only",
        credit="Haines and Barlow 1975, Journal of Materials Science 10, 525-538",
    ),
    "threads-in-sheep-leather": dict(
        title="Collagen D-spacing and the effect of fat liquor addition",
        by="K. H. Sizeland, H. C. Wells, G. E. Norris, R. L. Edmonds, N. Kirby, A. Hawley, S. T. Mudie and R. G. Haverkamp",
        link="https://journals.uc.edu/index.php/JALCA/article/download/3597/2790/4010",
        licence="None stated. Facts only",
        credit="Sizeland and others 2015, Journal of the American Leather Chemists Association 110, 66-71",
    ),
    "bands-in-leather": dict(
        title="Leather structure determination by small-angle X-ray scattering (SAXS). Cross sections of ovine and bovine leather",
        by="Melissa M. Basil-Jones, Richard L. Edmonds, Timothy F. Allsop, Sue M. Cooper, Geoff Holmes, Gillian E. Norris, David J. Cookson, Nigel Kirby and Richard G. Haverkamp",
        link="https://doi.org/10.1021/jf100436c",
        licence="None stated. Facts only",
        credit="Basil-Jones and others 2010, Journal of Agricultural and Food Chemistry 58, 5286-5291",
    ),
    "three-chains-of-collagen": dict(
        title="Crystal and molecular structure of a collagen-like peptide at 1.9 Å resolution. Entry 1CAG of the protein data bank",
        by="J. Bella, M. Eaton, B. Brodsky and H. M. Berman",
        link="https://doi.org/10.2210/pdb1cag/pdb",
        licence="CC0 1.0",
        credit="Bella and others 1994, Science 266, 75-81. Entry 1CAG of the Worldwide Protein Data Bank",
    ),
}

MEASURED = {
    "grain": ["weave-of-leather"],
    "bundles": ["weave-of-leather"],
    "threads": ["threads-in-sheep-leather", "bands-in-leather"],
    "helix": ["three-chains-of-collagen"],
    "link": ["three-chains-of-collagen"],
}

ABOUT = """
The way into leather, from its grain down to one link of a chain of collagen. The last step leads into the core of an atom,
which all matter shares.

Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED, as_measured=("helix",))
