"""What is said of each sample of rubber, and which source holds which facts."""
from told import Told

NOTES = {
    "tread": """
A worn piece of the tread of a tyre, 5 mm wide, 3.5 mm deep and 1.6 mm thick. A slit runs through it, which gives the tyre a
better hold on a wet road. Grains of the road stick in it. The small dark rolls are crumbs of the tyre, which the road has
rubbed off. Rain washes them away.

That the crumbs are rolls, two to six times as long as they are thick and shorter than half a millimetre, was found in those
that were gathered at roads. How many lie here, how the rubber has worn and which grains stick in it is arranged by eye.
""",
    "crumb": """
One such crumb, 76 thousandths of a millimetre long. A few shreds still hold it. Grains of the road have been pressed into it
and lie round it: clear quartz, milky feldspar, and bits of rock.

That grains from less than one to more than ten thousandths of a millimetre stick in such crumbs was found in those that were
gathered at roads. The shape of this one, and where each grain lies, follow from a rule and were arranged by eye.
""",
    "soot": """
The inside of the rubber, less than a thousandth of a millimetre wide. The dark grains are soot. Each is some 29 millionths of
a millimetre thick, and was melted together with others into a branched heap before it came into the rubber. More than a fifth
of the tread is soot. It makes tyres black, and it makes them last. What is rubber between the heaps has been left out, or
nobody could see in.

How much soot there is was measured in the rubber of a tread. How thick its grains are follows from its surface, which was
measured too: 116 square metres in each gram. How the heaps branch and where they lie follows from a rule.
""",
    "chains": """
The surface of a grain of soot, eleven millionths of a millimetre wide, with chains of rubber on it. The soot is built of tiny
stacks of graphite, four or five sheets high. The blue atoms at their edges are oxygen. The chains are of carbon, and each is
thousands of links long. A ring that hangs on a link comes from styrene. The yellow atoms are sulphur. They tie two chains to
each other. The hydrogen has been left out, and only one chain in five is shown, or nobody could see in.

How large the sheets are, how far apart they lie and how many make a stack was measured. How the chains run follows from the
usual lengths and angles of their bonds, and from chance.
""",
    "tie": """
Two chains of rubber, tied to each other by two atoms of sulphur. Raw rubber is soft and sticky. When it is heated with
sulphur, such ties form between its chains, and from then on it springs back. Some ties have one atom of sulphur, and some have
more than two. On one of the chains an atom of oxygen from the air has settled, as happens when rubber gets old. It is the
blue one. Each chain ends here at a carbon, and in the tyre it goes on from there. These are 28 atoms in all.

Each atom is drawn as the cloud of its electrons. Where each lies was worked out from the usual lengths and angles of the
bonds. Oxygen is blue, as in the sample of water, because the way goes on into its core.
""",
}

SOURCES = {
    "crumbs-of-tyres": dict(
        title="Preparation and characterization of model tire-road wear particles",
        by="Chae Eun Son and Sung-Seen Choi",
        link="https://doi.org/10.3390/polym14081512",
        licence="CC BY 4.0. Facts only",
        credit="Son and Choi 2022, Polymers 14, 1512",
    ),
    "soot-in-rubber": dict(
        title="Nature of carbon black reinforcement of rubber. Perspective on the original polymer nanocomposite",
        by="Christopher G. Robertson and Ned J. Hardman",
        link="https://doi.org/10.3390/polym13040538",
        licence="CC BY 4.0. Facts only",
        credit="Robertson and Hardman 2021, Polymers 13, 538",
    ),
    "ties-of-sulphur": dict(
        title="Influence of n-ZnO morphology on sulfur crosslinking and properties of styrene-butadiene rubber vulcanizates",
        by="Dariusz M. Bieliński, Katarzyna Klajn, Tomasz Gozdek, Rafał Kruszyński and Marcin Świątkowski",
        link="https://doi.org/10.3390/polym13071040",
        licence="CC BY 4.0. Facts only",
        credit="Bieliński and others 2021, Polymers 13, 1040",
    ),
    "oxygen-in-old-rubber": dict(
        title="Investigation of molecular structure and thermal properties of thermo-oxidative aged SBS in blends and their relations",
        by="X. Xu, J. Yu, L. Xue, C. Zhang, Y. Zha and Y. Gu",
        link="https://doi.org/10.3390/ma10070768",
        licence="CC BY 4.0. Facts only",
        credit="Xu and others 2017, Materials 10, 768",
    ),
}

MEASURED = {
    "tread": ["crumbs-of-tyres"],
    "crumb": ["crumbs-of-tyres"],
    "soot": ["soot-in-rubber"],
    "chains": ["soot-in-rubber"],
    "tie": ["ties-of-sulphur", "oxygen-in-old-rubber"],
}

ABOUT = """
The way into the rubber of a tyre, from its worn tread down to one tie of sulphur between two of its chains. The last step
leads into the core of an atom, which all matter shares.

Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED)
