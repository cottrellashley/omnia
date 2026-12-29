"""One molecule of chlorophyll a, with its hydrogens, as a cloud of the places where its electrons are found."""
import numpy as np
from rdkit import Chem, RDLogger
from rdkit.Chem import AllChem
from sample import Look, Piece

RDLogger.DisableLog("rdApp.*")
A = 1e-10
WITHOUT_METAL = r"CCC1=C(C2=NC1=CC3=C(C4=C([N-]3)C(=C5[C@H]([C@@H](C(=N5)C=C6C(=C(C(=C2)[N-]6)C=C)C)C)CCC(=O)OC/C=C(\C)/CCC[C@H](C)CCC[C@H](C)CCCC(C)C)[C@H](C4=O)C(=O)OC)C)C"


def whole(atoms):
    """Adds the hydrogens to the places of the heavy atoms: a list of (element, place, whether it is in the flat ring)."""
    names = [name for name in atoms if name != "MG"]
    mol = Chem.RWMol()
    for name in names:
        mol.AddAtom(Chem.Atom(name[0]))
    places = np.array([atoms[name] for name in names])
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            if np.linalg.norm(places[i] - places[j]) < 1.78:
                mol.AddBond(i, j, Chem.BondType.SINGLE)
    shape = Chem.Conformer(len(names))
    for n, at in enumerate(places):
        shape.SetAtomPosition(n, [float(part) for part in at])
    mol = mol.GetMol()
    mol.AddConformer(shape)
    for atom in mol.GetAtoms():
        atom.SetNoImplicit(False)
    template = Chem.MolFromSmiles(WITHOUT_METAL)
    Chem.RemoveStereochemistry(template)
    told = AllChem.AssignBondOrdersFromTemplate(template, mol)
    Chem.SanitizeMol(told)
    full = Chem.AddHs(told, addCoords=True)
    at = full.GetConformer().GetPositions()
    flat = {name for name in names if name[-1] in "ABCD" and len(name) == 3 and name[0] == "C" and name[1] in "1234H"} | {"CBD", "CAD", "CAB", "CBB", "OBD"}
    out = [("Mg", atoms["MG"], True)]
    for atom in full.GetAtoms():
        n = atom.GetIdx()
        out.append((atom.GetSymbol(), np.array(at[n]), n < len(names) and names[n] in flat))
    return out, names


# How far from the kernel an electron of each shell is found most often, and how many there are.
SHELLS = {
    "C": [(0.092, 1, 2), (0.62, 2, 4)],
    "N": [(0.078, 1, 2), (0.53, 2, 5)],
    "O": [(0.069, 1, 2), (0.46, 2, 6)],
    "H": [(0.46, 1, 1)],
    "Mg": [(0.045, 1, 2), (0.15, 2, 8)],
}
WASH = {"C ring": ("#b6ffb0", "#49d06a"), "C": ("#a9d8c4", "#3f8f7c"), "N": ("#e0c2ff", "#a26bf0"), "O": ("#a8caff", "#3f86ea"), "H": (None, "#c4d6dc"), "Mg": ("#fff2c8", "#ffd27a")}
DOTS = 100  # For each electron.


def molecule(atoms, pin):
    out, names = whole(atoms)
    counts = {}
    for element, _, _ in out:
        counts[element] = counts.get(element, 0) + 1
    print("the molecule", counts)
    middle = np.zeros(3)
    # The middle of the smallest ball that holds it.
    places = np.array([at for _, at, _ in out])
    middle = 0.5 * (places.max(axis=0) + places.min(axis=0))
    for step in range(3000):
        far = places - middle
        worst = np.argmax((far**2).sum(axis=1))
        middle = middle + far[worst] / (step + 2)
    reach = float(np.sqrt(((places - middle) ** 2).sum(axis=1).max()))
    pieces = []
    seed = 40
    groups = [("the carbons of the ring", "C", True, "C ring"), ("the other carbons", "C", False, "C"), ("nitrogens", "N", None, "N"), ("oxygens", "O", None, "O"), ("hydrogens", "H", None, "H"), ("the magnesium", "Mg", None, "Mg")]
    for name, element, flat, wash in groups:
        piece = Piece(name, A)
        for (radius, number, electrons), colour in zip(SHELLS[element], WASH[wash] if element != "H" else WASH[wash][1:]):
            seed += 1
            glow = {"C ring": 0.66, "C": 0.6, "H": 0.55}.get(wash, 0.8)
            if radius < 0.1:
                piece.dots(70 * electrons, Look(colour, glow=0.36), shell=(radius, number), pixels=1.2, seed=seed)
            else:
                piece.dots(round(DOTS * electrons * (1.0 if wash != "C" else 0.8)), Look(colour, glow=glow), shell=(radius, number), pixels=1.2, seed=seed)
        for kind, at, ring in out:
            if kind == element and (flat is None or ring == flat):
                piece.place(at - middle)
        pieces.append(piece)
    haze = Piece("a haze along its ring", A).dots(14, Look("#2fae5a", glow=0.045), shell=(0.6, 2), pixels=44, seed=60)
    for kind, at, ring in out:
        if ring:
            haze.place(at - middle)
    pieces.append(haze)
    return pieces, middle, reach, out, names
