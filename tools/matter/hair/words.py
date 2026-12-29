"""What is said of each sample of hair, and which source holds which facts."""
from told import Told

NOTES = {
    "lock": """
A lock of hair, five millimetres long, where it was cut off. Each hair is between 52 and 74 thousandths of a millimetre thick,
as was measured in people. How they lie is arranged by eye. The colour is that of one person of many.
""",
    "strand": """
One hair, 70 thousandths of a millimetre thick, with its layers taken off in front. Outside lie flat dead cells like shingles,
several over each other, and only 6 or 7 thousandths of each show from under the next. The free edge of all of them looks
toward the tip of the hair. Inside stand long thin cells, side by side, and through the middle runs the marrow.

How far the shingles lie apart, how thin they are and how wide the long cells are was measured in human hair. The look `scaly`
tells the shingles, and where each of them ends is arranged by eye. So is the marrow.
""",
    "inside": """
The inside of one of the long cells, two thousandths of a millimetre wide. It is packed with thick threads that run along the
hair. They are 100 to 400 millionths of a millimetre thick, and the grain on their cut ends is finer threads again.

How thick they are was measured. Their outlines, and where each was cut, follow from a rule.
""",
    "threads": """
The fine threads that a thick one is built from. Each is 7.5 millionths of a millimetre thick, and its neighbours lie 9 of
them away. The yellow balls stand for other proteins, which hold them together.

Both numbers were measured in human hair. How many finer threads make each of them is arranged by eye. The next step shows two
chains of keratin from skin. In hair too such chains are wound round each other.
""",
}

SOURCES = {
    "inside-of-hair": dict(
        title="The structure of people's hair",
        by="Fei-Chi Yang, Yuchen Zhang and Maikel C. Rheinstädter",
        link="https://doi.org/10.7717/peerj.619",
        licence="CC BY 4.0. Facts only",
        credit="Yang, Zhang and Rheinstädter 2014, PeerJ 2, e619",
    ),
}

MEASURED = {step: ["inside-of-hair"] for step in NOTES}

ABOUT = """
The way into the hair of a person, from a lock down to its fine threads. From there it goes on into two chains of keratin,
which skin leads to as well.

Pieces that are not told in the source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED)
