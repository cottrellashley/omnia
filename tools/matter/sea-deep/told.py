"""The words: what each step is called, what is true of it, what was arranged by eye, and where it is known from."""
from common import *
NAMES = {
    'shell': '"The wall of the glass box"',
    'pore': '"A flower of holes in the glass"',
    'virus': '"A virus of the sea"',
    'salt': '"Salt among the molecules"',
}
NOTES = {
'shell': '''A piece that has broken out of the shell of a diatom, some 12 thousandths of a millimetre wide. It is glass, built like a
comb of bees. The side that the sea washes looks up. Each chamber is closed there by a roof with a flower of nineteen small
holes, and is open below, toward the inside of the cell, through one large hole with a lip. The front has been cut off, and four
chambers have lost their roofs, so that one sees into them.

How high the chambers are, how thick their walls, roofs and floors, and how wide the holes are lies within what was measured in
shells of the kind Coscinodiscus. How many small holes there are to a chamber, and that they lie in rings, is arranged by eye.
So is where this piece broke. All of the glass is worked out by the look `chambered`: the solid is only the room that it
stands in.

Two cells of SAR11 are out here, bent like a comma. No living thing in the sea is more common. The green ball is a cell of
Prochlorococcus, which lives by light. Their sizes were measured in others of their kind. Their colours are stronger than
in nature, where cells so small are all but clear.''',
'pore': '''A piece of that roof from close by: one flower of seven holes, with some of the next ring where the edge broke. Each hole is closed
by a sieve that is finer still. The glass is made of small balls that have melted together. The holes are 260 millionths of a millimetre wide and lie 360
apart. In one kind of Coscinodiscus they were 250 wide and 400 apart, and in others somewhat wider.

The sieve is thinner than 50 millionths of a millimetre, and its holes are 45 wide: such holes were found to be 40 to 70 wide in one
kind of Coscinodiscus, and 50 in another. The balls were measured in the glass of two
other diatoms, and are 37 to 45 wide. How many holes a sieve has is arranged by eye, and so is how the balls lie. The look
`sieved` works all of the glass out.

A virus has come to rest between three of the holes. There are millions of viruses in each thousandth of a
litre of the sea. It is as large beside the holes as it really is.''',
'virus': '''One virus of the kind P-SSP7, which hunts the small green cells of Prochlorococcus. Its head has twenty sides, and is 65 millionths of a
millimetre wide. It is built of 415 like proteins, in groups of six, and in groups of five at eleven of its twelve corners. At the
twelfth stands a ring of twelve proteins, the gate that its DNA came in through. The tail hangs there: twelve proteins that hold it, a
nozzle of six, and six thin legs. A part of the head has been cut away here.

Inside lies its one thread of DNA. It has 45,176 pairs, so it is 15 thousandths of a millimetre long, 230 times as long as the
head is wide. Here it is wound in 174 turns, which come to 13 of those 15. That it lies in layers about the way to the tail is
known from its relatives. How far one turn lies from the next was chosen so that it fits.

How many of each protein there are, how they are grouped, and how wide the head is was measured. The shape of a single protein is drawn
as four lumps, by eye, and so are the colours, for all of this is smaller than any wave of light. Of the legs only the
upper part has been seen, because they never keep still. Their lower parts are drawn after those of its relatives.''',
'salt': '''Sea water as it is: a ball of 640 molecules of water, cut in half, with the ions of its salt. An ion is an atom with one electron too
many or too few, or two. Sodium is violet, chlorine green, and magnesium gold. A molecule of water has a side with its oxygen and
a side with its two hydrogens. It turns the oxygen to sodium and magnesium, and a hydrogen to chlorine. The molecules that
lie next to an ion are red and white here, and all others are clear and blue, so that one can tell them apart. The colours are made up, for a
molecule is smaller than any wave of light.

There are about as many ions as there are in so much sea water: 5 of sodium, 6 of chlorine and 1 of magnesium. Sulfate, calcium and
potassium are left out. There would be one of sulfate in every three such balls, and fewer of the others. Of the half that
was cut away only those molecules are left that lie next to an ion.

The places are one moment of a simulation that was made for this specimen, with water of the kind TIP3P, at 25 °C. The numbers for magnesium were made for another kind of model water. The ions were held where they are, so that some lie near the cut. In it FOUND. Measured were six molecules at 2.43 Å round sodium, six at 3.25 Å round
chlorine, and six at 2.07 Å round magnesium. The balls are drawn smaller than the reach of the atoms, so that one sees between them.
The ions have their true size beside each other. The fine lines from an ion to its molecules are there to guide the eye.''',
}
SOURCES = [
 ('wall-of-coscinodiscus', 'Microstructure provides insights into evolutionary design and resilience of Coscinodiscus sp. frustule', 'Z. H. Aitken, S. Luo, S. N. Reynolds, C. Thaulow and J. R. Greer', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4776537', 'None stated. Facts only', 'Aitken and others 2016, PNAS 113, 2017'),
 ('light-in-coscinodiscus', 'Wavelength and orientation dependent capture of light by diatom frustule nanostructures', 'J. Romann, J.-C. Valmalette, M. S. Chauton, G. Tranell, M.-A. Einarsrud and O. Vadstein', 'https://doi.org/10.1038/srep17403', 'CC BY 4.0', 'Romann and others 2015, Scientific Reports 5, 17403'),
 ('sieve-of-coscinodiscus', "Revealing the static and dynamic nanomechanical properties of diatom frustules: Nature's glass lace", 'J. Cvjetinovic and others', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10073200', 'CC BY 4.0', 'Cvjetinovic and others 2023, Scientific Reports 13, 5518'),
 ('balls-in-diatom-glass', 'Nanostructure of the diatom frustule as revealed by atomic force and scanning electron microscopy', 'S. A. Crawford, M. J. Higgins, P. Mulvaney and R. Wetherbee', 'https://doi.org/10.1046/j.1529-8817.2001.037004543.x', 'None stated. Facts only, read in the abstract', 'Crawford and others 2001, Journal of Phycology 37, 543'),
 ('cell-of-sar11', "Three-Dimensional Structure of the Ultraoligotrophic Marine Bacterium 'Candidatus Pelagibacter ubique'", 'X. Zhao and others', 'https://doi.org/10.1128/AEM.02807-16', '© 2017 American Society for Microbiology. Facts only', 'Zhao and others 2017, Applied and Environmental Microbiology 83, e02807-16'),
 ('prochlorococcus', 'Prochlorococcus, a Marine Photosynthetic Prokaryote of Global Significance', 'F. Partensky, W. R. Hess and D. Vaulot', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC98958', '© 1999 American Society for Microbiology. Facts only', 'Partensky, Hess and Vaulot 1999, Microbiology and Molecular Biology Reviews 63, 106'),
 ('viruses-of-the-sea', 'Marine viruses: major players in the global ecosystem', 'C. A. Suttle', 'https://doi.org/10.1038/nrmicro1750', '© 2007 Nature Publishing Group. Facts only', 'Suttle 2007, Nature Reviews Microbiology 5, 801'),
 ('p-ssp7', 'Structural changes in a marine podovirus associated with release of its genome into Prochlorococcus', 'X. Liu and others', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3185583', 'None stated. Facts only', 'Liu and others 2010, Nature Structural and Molecular Biology 17, 830. Its maps are in the Electron Microscopy Data Bank, EMD-1713'),
 ('p-ssp7-on-its-prey', 'Visualizing Adsorption of Cyanophage P-SSP7 onto Marine Prochlorococcus', 'K. Murata and others', 'https://doi.org/10.1038/srep44176', 'CC BY 4.0', 'Murata and others 2017, Scientific Reports 7, 44176'),
 ('thread-of-p-ssp7', 'The P-SSP7 Cyanophage Has a Linear Genome with Direct Terminal Repeats', 'G. Sabehi and D. Lindell', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3350473', 'None stated. Facts only', 'Sabehi and Lindell 2012, PLoS ONE 7, e36710'),
 ('salt-of-the-sea', 'The composition of Standard Seawater and the definition of the Reference-Composition Salinity Scale', 'F. J. Millero, R. Feistel, D. G. Wright and T. J. McDougall', 'https://doi.org/10.1016/j.dsr.2007.10.001', 'None stated. Facts only', 'Millero and others 2008, Deep-Sea Research I 55, 50'),
 ('shells-of-ions', 'Structure and size of complete hydration shells of metal ions and inorganic anions in aqueous solution', 'I. Persson', 'https://doi.org/10.1039/D4DT01449A', 'None stated. Facts only', 'Persson 2024, Dalton Transactions 53, 15517'),
 ('sodium-in-water', 'A Study of the Hydration of the Alkali Metal Ions in Aqueous Solution', 'J. Mähler and I. Persson', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3250073', 'ACS AuthorChoice. Facts only', 'Mähler and Persson 2012, Inorganic Chemistry 51, 425'),
 ('tip3p', 'Comparison of simple potential functions for simulating liquid water', 'W. L. Jorgensen, J. Chandrasekhar, J. D. Madura, R. W. Impey and M. L. Klein', 'https://doi.org/10.1063/1.445869', 'None stated. Only the numbers of the model are used', 'Jorgensen and others 1983, Journal of Chemical Physics 79, 926'),
 ('ions-for-tip3p', 'Determination of Alkali and Halide Monovalent Ion Parameters for Use in Explicitly Solvated Biomolecular Simulations', 'I. S. Joung and T. E. Cheatham III', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2652252', 'None stated. Only the numbers of the model are used', 'Joung and Cheatham 2008, Journal of Physical Chemistry B 112, 9020'),
 ('magnesium-for-models', 'Comparison of structural, thermodynamic, kinetic and mass transport properties of Mg2+ ion models commonly used in biomolecular simulations', 'M. T. Panteva, G. M. Giambașu and D. M. York', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4409555', 'None stated. Only the numbers of the model are used', 'Panteva and others 2015, Journal of Computational Chemistry 36, 970'),
]
M = 'block:matter/source/'
def ev(*lines): return [f'{{ source: {M}{s}, sure: {how}' + (f', facts: [{facts}]' if facts else '') + ' }' for s, how, facts in lines]
EVIDENCE = {
 'shell': ev(('wall-of-coscinodiscus', 'measured', 'pieces'), ('layers-of-coscinodiscus', 'measured', 'pieces'), ('light-in-coscinodiscus', 'measured', 'pieces'), ('cell-of-sar11', 'measured', 'pieces'), ('prochlorococcus', 'measured', 'pieces'), ('wall-of-coscinodiscus', 'example', '')),
 'pore': ev(('layers-of-coscinodiscus', 'measured', 'pieces'), ('sieve-of-coscinodiscus', 'measured', 'pieces'), ('wall-of-coscinodiscus', 'measured', 'pieces'), ('balls-in-diatom-glass', 'measured', 'pieces'), ('p-ssp7-on-its-prey', 'measured', 'pieces'), ('viruses-of-the-sea', 'measured', 'pieces'), ('wall-of-coscinodiscus', 'example', '')),
 'virus': ev(('p-ssp7', 'measured', 'pieces'), ('p-ssp7-on-its-prey', 'measured', 'pieces'), ('thread-of-p-ssp7', 'measured', 'pieces'), ('p-ssp7', 'example', '')),
 'salt': ev(('salt-of-the-sea', 'measured', 'pieces'), ('shells-of-ions', 'measured', 'pieces'), ('sodium-in-water', 'measured', 'pieces'), ('shape-of-water', 'measured', 'pieces'), ('tip3p', 'worked out', 'pieces'), ('ions-for-tip3p', 'worked out', 'pieces'), ('magnesium-for-models', 'worked out', 'pieces'), ('bonds-of-water-break', 'measured', 'one beat'), ('tip3p', 'example', '')),
}
def quoted(s): return '"' + s.replace('"', "'") + '"'
def sources():
    out = []
    for i, title, by, link, licence, credit in SOURCES:
        out.append(f'source: {M}{i}\ntitle: {quoted(title)}\nby: {quoted(by)}\nlink: {link}\nlicence: {quoted(licence)}\ncredit: {quoted(credit)}\n')
    return out
HEAD = '''# The way into the glass of a diatom, and on into the water of the sea: from the wall of its shell to the salt among the molecules.
# The way comes here from the sea, and goes on into one molecule of water, which many ways share.
#
'''

def words(key):
    import shell, pore, virus, salt
    U, N, A = 1e-6, 1e-9, 1e-10
    sh = lambda x, y, z: [(shell.SHIFT[0] + x) * U, (shell.SHIFT[1] + y) * U, z * U]
    q = lambda *p: [c * N for c in virus.HEAD @ __import__('numpy').array(p, float)]
    if key == 'shell': return [
        word('A roof with small holes', sh(-3.1, 1.2, 1.3), 5e-6), word('A chamber', sh(-2.06, -3.4, -0.1), 5e-6), word('"Its large hole, toward the cell"', sh(4.12, -3.75, -1.3), 5e-6),
        word('A cell of SAR11', sh(-1.55, -0.95, 1.5), 1.6e-6), word('A cell of Prochlorococcus', sh(0.55, 1.75, 2.0), 1.6e-6)]
    if key == 'pore': return [
        word('A sieve', [(pore.AT[0]) * U, (pore.AT[1] + 0.02) * U, 0.0], 3e-7), word('A virus', [0, 0, 5.2e-8], 1.5e-7), word('Glass balls that have melted together', [0.0, -3.3e-7, -1.6e-7], 3e-7)]
    if key == 'virus': return [
        word('A group of six proteins', q(6, -30, 6), 2.6e-8), word('Its thread of DNA', q(14, 16, 2), 2.6e-8), word('The tail', q(3, 0, -47), 2.6e-8)]
    out = []
    seen = set()
    for k, p in salt.IONS:
        if k in seen or (k == 'Na' and 'Na' not in seen and abs(p[0]) > 1): continue
        seen.add(k); out.append(word({'Na': 'Sodium', 'Cl': 'Chlorine', 'Mg': 'Magnesium'}[k], [c * A for c in p + salt.TOWARD * 1.6], 9e-10))
    return out
