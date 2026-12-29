"""What is said of each sample of cloth, and which source holds which facts."""
from told import Told

NOTES = {
    "weave": """
A swatch of cotton cloth, 5.1 mm wide, 3.5 mm deep and half a millimetre thick, cut out along its threads. It is a twill, as
in jeans and many coats: each thread that runs from front to back goes over three of the others and under the fourth, and its
neighbour does so one thread further on. So slanting ridges run over the cloth. The ends of its threads stand out round it,
and their last fibres have come apart.

How far apart the threads lie and how thick they are was measured in such a cloth. The look `woven` tells the weave, the
fibres in each thread and the loose ones that lie over them, and those are arranged by eye. The colour is that of one coat of
many.
""",
    "yarn": """
One thread of the cloth, 0.26 mm thick, cut across. About 200 fibres lie side by side in it. Nothing glues them. They have
been twisted together, and so each presses on its neighbours. A cotton fibre is a cell of the plant that grew out of the skin
of a seed. It was a round pipe, and dried to a flat ribbon that twists now this way and now that.

How thick the thread is was measured in a cloth, and how thick a fibre is in cross sections of cotton. How many fibres the
thread holds follows from the two, if a little more than half of it is fibre and the rest is air. How steeply they lie round
it, and which of them have come loose, is arranged by eye. The fibres show their own colour here, and none of a dye.
""",
    "fibre": """
One fibre of cotton, with its layers peeled off one after the other. Outside is a thin skin of wax and the first wall, whose
threads lie almost across. Then comes a layer that winds steeply, and then the thick second wall. Its threads lie round the
fibre in long turns, and from layer to layer they wind the other way. The slit in the middle is all that is left of the
living cell.

The first wall with its skin is about 0.2 thousandths of a millimetre thick, and the threads of the second wall slant by 20
to 23 degrees. Both were measured. How many layers can be told apart, where each ends, and how the two outer ones slant is
arranged by eye. The whole of it is about as large as was measured in cross sections of cotton.
""",
    "fibrils": """
The second wall of the fibre from close by, 0.45 thousandths of a millimetre wide. It is built from threads of cellulose,
each of them 4.2 millionths of a millimetre thick. They stick to each other in flat ribbons, and the ribbons lie in layers.
In front the upper two layers have been taken off. More than nine tenths of a cotton fibre are such threads. That is why
cotton is strong, and why it soaks up water: that creeps in between them.

How thick a thread is was measured in ripe cotton. How many of them make a ribbon, and how the ribbons lie, is arranged by
eye.
""",
    "crystal": """
One of these threads, atom by atom. It is a crystal of 44 chains that lie side by side in flat sheets. Within a sheet the
chains hold on to each other by hydrogen, and the sheets lie on each other as the pages of a book do. Carbon is sand coloured,
oxygen blue and hydrogen white. The wall is wet, so water lies on the outside.

The size of the cell of this crystal was measured, and so was that two chains go through each cell, all in the same
direction. Where each atom lies follows from that and from the usual lengths and angles of its bonds, and it comes to within
two degrees of the turns that were measured between the links. That 44 chains make one thread follows from how thick it
is. Its outline and the water are arranged by eye. Of the chains inside only the ends in front are laid, because nobody sees
more of them.
""",
    "cellulose": """
One link of a chain of cellulose, with all of its 42 atoms: 12 of carbon, 20 of hydrogen and 10 of oxygen. It is two rings of
sugar, and each is turned over against the last. A chain in cotton is thousands of rings long. Sugar dissolves in water and
cloth does not, only because here the rings are tied together and lie side by side.

Each atom is drawn as the cloud of its electrons. Oxygen is blue, as in the sample of water, because the way goes on into the
core of one of them.
""",
}

SOURCES = {
    "threads-of-a-twill": dict(
        title="CFD and machine learning approaches for predicting air permeability in technical textiles",
        by="E. Bianca, G. Beiginalou, A. Ferri and G. Boccardo",
        link="https://doi.org/10.3390/textiles6010009",
        licence="CC BY 4.0. Facts only",
        credit="Bianca and others 2026, Textiles 6, 9",
    ),
    "cross-sections-of-cotton": dict(
        title="A simplified microscopy technique to rapidly characterize individual fiber traits in cotton",
        by="Q. LaFave, S. P. Etukuri, C. L. Courtney, N. Kothari, T. W. Rife and C. A. Saski",
        link="https://doi.org/10.3390/mps6050092",
        licence="CC BY 4.0. Facts only",
        credit="LaFave and others 2023, Methods and Protocols 6, 92, table 3",
    ),
    "walls-of-a-cotton-fibre": dict(
        title="Cotton fiber. A powerful single-cell model for cell wall and cellulose research",
        by="Candace H. Haigler, Lissete Betancur, Michael R. Stiff and John R. Tuttle",
        link="https://doi.org/10.3389/fpls.2012.00104",
        licence="CC BY-NC 3.0. Facts only",
        credit="Haigler and others 2012, Frontiers in Plant Science 3, 104",
    ),
    "slant-in-a-cotton-fibre": dict(
        title="The spiral angle of cotton",
        by="N. Morosoff and P. Ingram",
        link="https://doi.org/10.1177/004051757004000308",
        licence="None stated. Facts only",
        credit="Morosoff and Ingram 1970, Textile Research Journal 40, 250-255",
    ),
    "threads-in-a-cotton-wall": dict(
        title="Structure of cellulose microfibrils in mature cotton fibres",
        by="Marta Martínez-Sanz and others",
        link="https://doi.org/10.1016/j.carbpol.2017.07.090",
        licence="None stated. Facts only",
        credit="Martínez-Sanz and others 2017, Carbohydrate Polymers 175, 450-463",
    ),
    "crystal-of-cellulose": dict(
        title="Crystal structure and hydrogen-bonding system in cellulose Iβ from synchrotron X-ray and neutron fiber diffraction",
        by="Yoshiharu Nishiyama, Paul Langan and Henri Chanzy",
        link="https://doi.org/10.1021/ja0257319",
        licence="None stated. Facts only",
        credit="Nishiyama, Langan and Chanzy 2002, Journal of the American Chemical Society 124, 9074-9082",
    ),
}

MEASURED = {
    "weave": ["threads-of-a-twill"],
    "yarn": ["threads-of-a-twill", "cross-sections-of-cotton"],
    "fibre": ["walls-of-a-cotton-fibre", "slant-in-a-cotton-fibre", "cross-sections-of-cotton"],
    "fibrils": ["threads-in-a-cotton-wall", "walls-of-a-cotton-fibre"],
    "crystal": ["crystal-of-cellulose", "threads-in-a-cotton-wall"],
    "cellulose": ["crystal-of-cellulose"],
}

ABOUT = """
The way into cloth, from its threads down to one link of cellulose. It is cotton, which more clothes are made of than of any
other plant. The last step leads into the core of an atom, which all matter shares.

Pieces that are not told in a source were laid by a rule or arranged by eye, and the comment of each sample says which.
"""

told = Told(NOTES, SOURCES, MEASURED)
