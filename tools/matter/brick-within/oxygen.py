# A warm twin of block:matter/steel/oxygen, for the end of the way into a brick. It is not in the recipe: the brief sends the way
# to the one in steel. To use it, let `lattice.py` lead to block:matter/brick/oxygen, and run: python3 all.py grain bubble threads
# haematite edge lattice oxygen
import sys
from lib import *
import geo, numpy as np, lattice
AN = 1e-10
def make():
    _, irons, home = lattice.make()
    irons = [np.array(p) - home for p in irons]
    _, ox = lattice.atoms()
    others = [p - home for p in ox if 0.1 < np.linalg.norm(p - home) < 3.25]
    pieces = [piece('the oxygen', [dots(900, [0, 0, 0], skin('#fff1e4', 0.5, glow=1.1), shell=(6.9e-12, 1), pixels=1.6, seed=1), dots(21000, [0, 0, 0], skin('#ff7a55', 0.5, glow=0.36), shell=(4.74e-11, 2), seed=2)])]
    shells = [(420, 2.1e-12, 1, '#fff4e0', 1.2, 1.6), (1500, 9.6e-12, 2, '#ffe3ae', 0.9, 1.5), (6800, 3.8e-11, 3, '#ffc062', 0.42, 1.5), (2600, 1.56e-10, 4, '#d8a35c', 0.16, 1.4)]
    pieces.append(piece('its irons', [dots(n, [0, 0, 0], skin(w, 0.5, glow=g), shell=(r, k), pixels=p, seed=10 + k) for n, r, k, w, g, p in shells], [place(v * AN) for v in irons]))
    turns = [z_to((v / np.linalg.norm(v)).tolist()) for v in irons]
    pieces.append(piece('electrons that they share', [dots(n, [0, 0, z], skin('#ffb27a', 0.5, glow=g), shell=(r, 1), seed=s) for n, z, r, g, s in ((2700, 6.0e-11, 2.0e-11, 0.36, 60), (3100, 8.9e-11, 2.2e-11, 0.40, 61), (2200, 1.16e-10, 1.9e-11, 0.32, 62))], [place([0, 0, 0], a, b) for a, b in turns]))
    pieces.append(piece('the oxygens beyond', [dots(200, [0, 0, 0], skin('#fff1e4', 0.5, glow=0.55), shell=(6.9e-12, 1), seed=50), dots(2600, [0, 0, 0], skin('#ff7a55', 0.5, glow=0.16), shell=(4.74e-11, 2), pixels=1.4, seed=51)], [place(p * AN) for p in others]))
    ev = ['{ source: block:matter/source/structure-of-haematite, sure: measured, facts: [pieces] }', '{ source: block:matter/source/structure-of-haematite, sure: example }']
    note = '''One oxygen on the rim of the crystal, and the three irons that it holds on to. Each dot is a place where an electron may be found, so a
cloud is dense where there often is one. The irons lie as was measured, 1.945 and 2.116 ångströms away. How far the shells lie from each
core is worked out for lone atoms, as for the oxygen in rust. The clouds that the atoms share are drawn by eye.'''
    return spec('block:matter/brick/oxygen', 'One oxygen in haematite', note, 3.5e-10, ('#0b0405', '#43201d'), pieces, [word('Oxygen', [0, 0, 0], 1.2e-10, 6e-10), word('Iron', irons[0] * AN, 1.2e-10, 6e-10)], ev, ('block:matter/shared/core', [0, 0, 0]))
