"""What is said of each sample of glass fibre, and which source holds which facts."""
from told import Told

NOTES = {
    "hull": """
A piece cut out of the hull of a yacht, 5 mm wide and 3.5 mm deep. Its outside is a white layer of hard plastic. In front it
has been taken off, and one sees what makes the hull strong: glass, drawn out to fine fibres and woven in bundles. Liquid
plastic was poured over it and has set hard. On the cut sides more such layers show, one under the other.

That hulls are built of many thin layers of glass in plastic, and that two to three fifths of their weight are glass, was
measured in the hull of a yacht. In that one the glass lay in mats of short threads. In this one it is woven, as in many
others. How wide the bundles are, how thick each layer is, and the colours are arranged by eye.
""",
    "fibres": """
A corner of one bundle, less than a tenth of a millimetre wide, where the hull was broken. The fibres stand out of the plastic. Some have
been pulled out and left a hole. Below them the next bundle runs across. A thread of glass this thin bends without breaking.

The fibres are 9.5 thousandths of a millimetre thick. That was measured in fibres made for such use. Where each of them broke
is arranged by eye.
""",
}

SOURCES = {
    "glass-in-hulls": dict(
        title="Comparative study of glass fiber content measurement methods for inspecting fabrication quality of composite ship structures",
        by="Zhiqiang Han, Sookhyun Jeong, Jackyou Noh and Daekyun Oh",
        link="https://doi.org/10.3390/app10155130",
        licence="CC BY 4.0. Facts only",
        credit="Han and others 2020, Applied Sciences 10, 5130",
    ),
    "fibres-of-glass": dict(
        title="A technique for the measurement of reinforcement fibre tensile strength at sub-millimetre gauge lengths",
        by="J. L. Thomason and G. Kalinka",
        link="https://doi.org/10.1016/S1359-835X(00)00122-6",
        licence="None stated. Facts only",
        credit="Thomason and Kalinka 2001, Composites Part A 32, 85-90",
    ),
}

MEASURED = {
    "hull": ["glass-in-hulls"],
    "fibres": ["fibres-of-glass"],
}

ABOUT = """
The way into the hull of a yacht, from its white outside down to its fibres of glass. From there it goes on into glass itself,
which all things of glass share.

Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED)
