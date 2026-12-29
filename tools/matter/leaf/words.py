"""What is said of each sample of the leaf, and which source holds which facts."""
import textwrap


def lines(text):
    """The words of a comment, in lines as long as those of the other recipes."""
    out = []
    for part in text.strip().split("\n\n"):
        out += textwrap.wrap(" ".join(part.split()), 118) + [""]
    return out[:-1]


NOTES = {
    "blade": """
A piece of a leaf of a London plane, 5 mm wide, 3.7 mm deep and 0.3 mm thick, cut out of its blade. It lies with its upper
side up. The upper side is waxy. The veins lie in furrows there, and the larger ones stand out below.

The leaf is as thick as was measured in the leaves of such a tree in a town. The look `veined` tells the veins, the cells of
the skin and what shows of the layers on the cut sides. How the veins run and how wide they are is arranged by eye, after
what every such leaf shows: a net of ever finer veins, whose smallest meshes are about a third of a millimetre wide. So this
is one piece of many, and no leaf that anybody has picked.
""",
    "layers": """
A cut through that leaf, 0.44 mm wide, 0.29 mm deep and 0.3 mm thick. In front the upper skin has been taken off. Below it
two rows of upright cells stand close together. They catch most of the light. Below them lie loose cells with air between
them, and then the lower skin with its pores. Each pore lies between two cells that open and close it. On the right a vein
is cut across: in its upper half are tubes of wood that bring water, in its lower half thin ones that lead sugar away.

The thickness of the leaf and of its layers was measured in a London plane. The size of the upright cells, of the loose ones
and of the pores, and how many pores there are to a square millimetre, were measured in the oriental plane, which is one of
the two parents of the London plane. Where each cell stands follows from a rule, and the vein is arranged by eye. Nobody ever
sees a sample from below, so of the loose cells and of the lower skin only the rim is laid. A core that nobody sees fills
the middle.
""",
    "cell": """
One of the upright cells, opened, with those that stand round it. The wall is as clear as it would be if one could look
through it. The green grains lie flat against it, so that light reaches all of them. The middle is a bag of water. Beside it
hang the kernel, which holds the plan of the tree, and the power stations of the cell, in orange.

There are about as many green grains, and they are as large, as was measured in an aspen. Nobody seems to have counted those
of a plane tree. The kernel, the power stations and the strands are as large as they are in most plants, and are arranged by
eye.
""",
    "grain": """
A green grain. Two clear skins lie round it. In it stand stacks of flat discs, about 0.46 thousandths of a millimetre
across, and sheets lead from stack to stack. The green of every leaf is in the skins of these discs and sheets. Beside them
lie two grains of starch, in white, where the leaf keeps the sugar of the day, some drops of oil, and threads that hold a
small plan of the grain itself.

The grain and its starch are as large as was measured in an aspen. How wide a stack is follows a review of many plants. How
many discs a stack has, how thick each is and how far apart they lie was measured in spinach. Where each stack stands
follows from a rule. A real grain has more sheets, which wind round the stacks.
""",
    "stack": """
A stack of ten discs. The upper ones are cut away in steps, so that one looks into them. Each is a flat bag with a skin of
its own. Its inside is 11 millionths of a millimetre high, and 3 lie between two discs. On the inner side of the skins stand
the parts that split water, two by two, in orange. On the uppermost disc and on the sheets round the stack stand wheels that
make the fuel of the cell, and the first of the two light traps, in blue green. The blue balls between them are messengers.

All thicknesses were measured in spinach, and so was how far apart the parts that split water stand. That the wheels and the
first trap stand only where a skin lies open was seen there too. How large the wheels are is told by eye.
""",
    "skins": """
A piece of the stack, 112 millionths of a millimetre wide. The uppermost disc is cut open, so one looks onto the inner side
of its lower skin. The skin is crowded. The green knots with three parts are light harvesters. The long blue green ones are
the traps that they feed, and there water is split. The blue eggs are messengers, which carry off what is won.

How thick the skins are, how far apart they lie, and how many traps there are was measured in spinach. The harvester and the
trap were measured atom by atom, each in spinach too. Here each is told in balls, of some twenty to forty links each.
Where each of them lies follows from a rule that keeps them apart. Three skins of four show only at the rim, so in them only
the rim is laid.
""",
    "harvester": """
A light harvester, atom by atom as it was measured in spinach. Three proteins stand side by side in the skin of a disc. Each
is a chain, in grey, that holds eight chlorophylls a, in green, six chlorophylls b, in yellow green, and four orange
pigments. When light meets one of them, its energy leaps from one to the next until it comes to a trap.

The chains, the flat rings and their tails lie where they were measured. One of the three proteins is laid out three times,
since they are alike. The fats of the skin stand round them, by a rule. In front they
are left out, so that one sees into it.
""",
    "chlorophyll": """
One molecule of chlorophyll a, with all of its 137 atoms: one of magnesium in the middle, 55 of carbon, 72 of hydrogen, 4 of
nitrogen and 5 of oxygen. The flat ring catches light. It takes red and blue out of it and leaves green, and that is why
leaves are green. The long tail holds the molecule in the protein.

The atoms lie where they were measured in the light harvester of spinach. The measurement cannot see hydrogen, so those
atoms were added where chemistry puts them. Each atom is drawn as the cloud of its electrons. Oxygen is blue, as in the
sample of water, because the way goes on into the core of one of them.
""",
}

SOURCES = {
    "leaf-of-a-london-plane": dict(
        title="Comparative studies of the leaf morphology and structure of white ash Fraxinus americana L. and London plane tree Platanus acerifolia Willd. growing in polluted area",
        by="S. B. Dineva",
        link="https://www.idpan.poznan.pl/images/stories/dendrobiology/vol52/52_3_8.pdf",
        licence="None stated. Facts only",
        credit="Dineva 2004, Dendrobiology 52, 3-8",
    ),
    "cells-of-an-oriental-plane": dict(
        title="Influence of environmental pollution on leaf properties of urban plane trees, Platanus orientalis L.",
        by="Alireza Pourkhabbaz, Nayerah Rastin, Andrea Olbrich, Rosemarie Langenfeld-Heyser and Andrea Polle",
        link="https://doi.org/10.1007/s00128-010-0047-4",
        licence="Creative Commons Attribution Noncommercial. Facts only",
        credit="Pourkhabbaz and others 2010, Bulletin of Environmental Contamination and Toxicology 85, 251-255",
    ),
    "green-grains-of-an-aspen": dict(
        title="Acclimation of isoprene emission and photosynthesis to growth temperature in hybrid aspen. Resolving structural and physiological controls",
        by="Bahtijor Rasulov, Irina Bichele, Katja Hüve, Vivian Vislap and Ülo Niinemets",
        link="https://doi.org/10.1111/pce.12435",
        licence="None stated. Facts only",
        credit="Rasulov and others 2015, Plant, Cell and Environment 38, 751-766, table 1",
    ),
    "stacks-of-discs": dict(
        title="How to Measure Grana. Ultrastructural Features of Thylakoid Membranes of Plant Chloroplasts",
        by="Radosław Mazur, Agnieszka Mostowska and Łucja Kowalewska",
        link="https://doi.org/10.3389/fpls.2021.756009",
        licence="CC BY 4.0. Facts only",
        credit="Mazur, Mostowska and Kowalewska 2021, Frontiers in Plant Science 12, 756009",
    ),
    "discs-of-spinach": dict(
        title="Molecular architecture of thylakoid membranes within intact spinach chloroplasts",
        by="Wojciech Wietrzynski, Lorenz Lamm, William H. J. Wood, Matina-Jasemi Loukeri, Lorna Malone, Tingying Peng, Matthew P. Johnson and Benjamin D. Engel",
        link="https://doi.org/10.7554/eLife.105496",
        licence="CC BY 4.0. Facts only",
        credit="Wietrzynski and others 2025, eLife 14, RP105496",
    ),
    "light-harvester-of-spinach": dict(
        title="Crystal structure of spinach major light-harvesting complex at 2.72 Å resolution. Entry 1RWT of the protein data bank",
        by="Zhenfeng Liu, Hanchi Yan, Kebin Wang, Tingyun Kuang, Jiping Zhang, Lulu Gui, Xiaomin An and Wenrui Chang",
        link="https://doi.org/10.2210/pdb1rwt/pdb",
        licence="CC0 1.0",
        credit="Liu and others 2004, Nature 428, 287-292. Entry 1RWT of the Worldwide Protein Data Bank",
    ),
    "trap-of-spinach": dict(
        title="Structure of spinach photosystem II-LHCII supercomplex at 3.2 Å resolution. Entry 3JCU of the protein data bank",
        by="Xuepeng Wei, Xiaodong Su, Peng Cao, Xiuying Liu, Wenrui Chang, Mei Li, Xinzheng Zhang and Zhenfeng Liu",
        link="https://doi.org/10.2210/pdb3jcu/pdb",
        licence="CC0 1.0",
        credit="Wei and others 2016, Nature 534, 69-74. Entry 3JCU of the Worldwide Protein Data Bank",
    ),
    "make-up-of-chlorophyll": dict(
        title="Chlorophyll a. Ligand CLA of the chemical component dictionary",
        by="Worldwide Protein Data Bank",
        link="https://www.rcsb.org/ligand/CLA",
        licence="CC0 1.0",
        credit="Worldwide Protein Data Bank, ligand CLA",
    ),
}

MEASURED = {
    "blade": ["leaf-of-a-london-plane"],
    "layers": ["leaf-of-a-london-plane", "cells-of-an-oriental-plane"],
    "cell": ["cells-of-an-oriental-plane", "green-grains-of-an-aspen"],
    "grain": ["green-grains-of-an-aspen", "stacks-of-discs", "discs-of-spinach"],
    "stack": ["stacks-of-discs", "discs-of-spinach"],
    "skins": ["discs-of-spinach", "light-harvester-of-spinach", "trap-of-spinach"],
    "harvester": ["light-harvester-of-spinach"],
    "chlorophyll": ["light-harvester-of-spinach", "make-up-of-chlorophyll"],
}


def evidence(step):
    first, *others = MEASURED[step]
    if step == "chlorophyll":
        # The molecule is as it was measured. All others show one of many.
        return [f"{{ source: block:matter/source/{first}, sure: measured }}"] + [f"{{ source: block:matter/source/{one}, sure: measured, facts: [pieces] }}" for one in others]
    out = [f"{{ source: block:matter/source/{source}, sure: measured, facts: [pieces] }}" for source in MEASURED[step]]
    return out + [f"{{ source: block:matter/source/{first}, sure: example }}"]


def text(value):
    """As YAML has it, with quotes where a colon would be read as something else."""
    return f'"{value}"' if ": " in value or value[0] in "\"'©" else value


def sources():
    out = []
    for name, told in SOURCES.items():
        out.append("\n".join([f"source: block:matter/source/{name}"] + [f"{key}: {text(value)}" for key, value in told.items()]) + "\n")
    return out
