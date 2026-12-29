"""Reads the atoms of a measured structure."""
import gzip
import os
import sys
import numpy as np


def protein(name):
    """The file of a protein of the Protein Data Bank, in the folder that the variable PROTEINS names."""
    path = os.path.join(os.environ.get("PROTEINS", "."), f"{name}.cif.gz")
    if not os.path.exists(path):
        sys.exit(f"There is no {path}. Load {name}.cif.gz from the Protein Data Bank, and name its folder in PROTEINS.")
    return path


def atoms_of(path):
    """Every atom that was found: chain, number and name of its link, its own name, its element, and its place in angstroms."""
    names, out, seen = [], [], set()
    for line in gzip.open(path, "rt"):
        if line.startswith("_atom_site."):
            names.append(line.strip().split(".")[1])
        elif line.startswith(("ATOM", "HETATM")):
            told = dict(zip(names, line.split()))
            own = (told["auth_asym_id"], int(told["auth_seq_id"]), told["auth_comp_id"], told["auth_atom_id"].strip('"'))
            # Where two places were found for one atom, the first of them counts.
            if own in seen:
                continue
            seen.add(own)
            out.append((*own, told["type_symbol"], np.array([float(told[f"Cartn_{axis}"]) for axis in "xyz"])))
    return out
