# Writes the recipe of the inside of a brick, from a grain of sand in it down to one atom of oxygen.
import sys
import importlib
SOURCES = {
 'quartz-as-a-kiln-cools': ('Development of stress on quartz grain in illite ceramics during cooling stage of firing', 'Igor Štubňa, Marek Mánik, Tomáš Húlan and Anton Trník', 'https://doi.org/10.2109/jcersj2.19169', 'CC BY 4.0', 'Štubňa and others 2020, Journal of the Ceramic Society of Japan 128, 117'),
 'fired-clay-up-close': ('EDX/XRD-based identification of micrometer-sized domains in scanning electron micrographs of fired clay', 'H. Kariem, T. Kiefer, C. Hellmich and others', 'https://doi.org/10.1617/s11527-020-01531-7', 'CC BY 4.0', 'Kariem and others 2020, Materials and Structures 53, 109'),
 'clay-brick-in-layers': ('Multi-Technique Investigation of Extruded Clay Brick Microstructure', 'Konrad J. Krakowiak, Paulo B. Lourenço and Franz Josef Ulm', 'https://core.ac.uk/download/55615255.pdf', 'None stated. Facts only', 'Krakowiak, Lourenço and Ulm'),
 'red-plates-in-old-glaze': ('Technological implications of neo-formed hematite crystals in ceramic lead glazes', 'Roberta Di Febo, Judit Molera, Trinitat Pradell, Oriol Vallcorba and Claudio Capelli', 'https://doi.org/10.1080/20548923.2017.1419675', 'Open access. Facts only', 'Di Febo and others 2017, Science and Technology of Archaeological Research 3, 366'),
 'plates-of-haematite': ('Mechanisms on the morphology variation of hematite crystals by Al substitution: The modification of Fe and O reticular densities', 'Wei Li, Xiaoliang Liang, Pengfei An, Xionghan Feng, Wenfeng Tan, Guohong Qiu, Hui Yin and Fan Liu', 'https://doi.org/10.1038/srep35960', 'CC BY 4.0', 'Li and others 2016, Scientific Reports 6, 35960'),
 'structure-of-haematite': ('Refinement of the hematite structure', 'R. L. Blake, R. E. Hessevick, T. Zoltai and L. W. Finger', 'https://rruff.info/AMS/minerals/Hematite', 'None stated. Facts only', 'Blake and others 1966, American Mineralogist 51, 123, as told in the American Mineralogist Crystal Structure Database'),
}
HEAD = '''# The inside of a brick, from a grain of sand down to the atoms of the crystals that make it red. The way comes from the block of
# `brick.yaml`, and stays warm all the way down.
#
# The recipes were written by programs. Each comment says which numbers come from a source and what was arranged by eye.
'''
def write(names, last=None):
    parts = []
    for n in names:
        m = importlib.import_module(n); s = m.make(); s = s[0] if isinstance(s, tuple) else s; parts.append(s)
    text = HEAD + '\n---\n'.join(parts)
    used = [k for k in SOURCES if f'block:matter/source/{k},' in text]
    for k in used:
        t, by, link, lic, credit = SOURCES[k]
        text += f'\n---\nsource: block:matter/source/{k}\ntitle: "{t}"\nby: {by}\nlink: {link}\nlicence: "{lic}"\ncredit: {credit}\n'
    open(sys.argv[1], 'w').write(text); print(len(text), 'letters', used)
write(['grain', 'bubble', 'threads', 'haematite', 'edge', 'lattice', 'oxygen'])
