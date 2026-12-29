import sys
from geo import *
import vein, steps, edge, frame
ROOT = sys.argv[1]
S = 'block:matter/source/'
def ev(src, sure, facts=None): return f'{{ source: {S}{src}, sure: {sure}' + (f', facts: [{", ".join(facts)}]' if facts else '') + ' }'
docs = []
v, pin = vein.make()
docs.append(spec('block:matter/ice/vein', 'The water that never freezes', """The lower half of the way into old ice: from the water between its crystals down to its molecules.

Where three crystals of ice meet, a channel runs between them. While snow turned into ice, salts and acids were pushed out of
the crystals and into such channels. They keep the water in them liquid far below zero: sulphuric acid does so down to 73
degrees below it. Bacteria live there, and may have done so since the ice was snow. This is a short piece of one channel with
the ice round it, cut across in front.

Some numbers are true. A channel has three sides that bulge inward. The angle at each of its three edges is mostly 30 to 40
degrees, and was measured from 25 to 105. Here it is 60, so that one can look in. In very cold ice a channel is a few
thousandths of a millimetre wide. Rods of 1 by 0.2 and of 0.6 by 0.4 thousandths of a millimetre were grown out of ice of
Greenland that is 120,000 years old, and those here are of about that size. The rest was arranged by eye: that the channel opens
toward the front, how the ice is cut, the threads with which some of the bacteria swim, the flakes of clay, the low hills of
steps on the wall, and where everything lies. So many bacteria would hardly ever meet in so short a piece. The colours are
made up.""", 4e-6, ('#04304a', '#4fa6c8', 1.6e-5), v['pieces'], v['words'],
 [ev('life-in-the-veins-of-ice', 'worked out', ['names']), ev('shape-of-the-veins-of-ice', 'worked out', ['pieces']), ev('salt-in-the-veins-of-ice', 'worked out', ['words']), ev('small-bacteria-in-old-ice', 'worked out', ['pieces']), ev('life-in-the-veins-of-ice', 'example')], ('block:matter/ice/steps', list(pin))))
s, pin = steps.make()
docs.append(spec('block:matter/ice/steps', 'How ice grows', """The face of one crystal of ice, seen from a little above. At one point its layers are out of joint. A step begins there, and it
has no end: molecules settle along it, and so it winds up round that point as a stair does. This is one of the ways in which
crystals grow.

One layer is 0.37 nm high (measured). On such a face each step is one layer high, and the steps lay about a tenth of a
millimetre apart where somebody measured it at 15 degrees below zero. That is far too low and too wide for one picture. So each
step here stands for a bunch of 32 layers. It is 12 nm high, and the next one lies 50 nm further out. The fine lines that run
outward are the edges of single layers. How far apart they lie, and how fast they run, was arranged by eye. So were the six
corners: they follow the shape of a snow crystal, and the steps that were watched on such a face ran round in circles. The specks
that drift above it stand for salt and for small clusters of molecules. They are drawn larger than they are.""", 3e-7, ('#02243e', '#2f82b0', 1.3e-6), s['pieces'], s['words'],
 [ev('steps-on-ice', 'worked out', ['names']), ev('steps-on-ice', 'example')], ('block:matter/ice/edge', list(pin))))
e, pin = edge.make()
docs.append(spec('block:matter/ice/edge', 'The edge of one step', """The rim of one step, now true to size. Each ball is one molecule of water. They stand in rings of six, 0.45 nm from the middle of
one ring to that of the next, and each double layer of them is 0.37 nm high (both measured). Three such layers end here one
behind the other. Their edges run along the rows of molecules, and have kinks. In a kink a molecule that comes by finds the most
neighbours, so that is where the ice grows. Some molecules are missing, and others wander about on the layers.

Near its melting point ice carries a thin skin of water. The second of its outermost layers comes loose at 16 degrees below zero
(measured), and nearer to zero the water gathers in drops and patches. Such patches lie here. Their molecules have let go of
each other, and stand anyhow. Where the edges, the gaps and the patches lie was arranged by eye. The colours are made up: a
molecule is smaller than any wave of light. The pale spots on a ball are the two hydrogens of its molecule.""", 2.5e-8, ('#02223f', '#2f86b8', 1.1e-7), e['pieces'], e['words'],
 [ev('frame-of-ice', 'worked out', ['pieces']), ev('steps-on-ice', 'worked out', ['names']), ev('ice-melts-layer-by-layer', 'worked out', ['words']), ev('skins-of-water-on-ice', 'example', ['words']), ev('frame-of-ice', 'example')], ('block:matter/ice/frame', list(pin))))
f, pin = frame.make()
docs.append(spec('block:matter/ice/frame', '"Ice, molecule by molecule"', """The frame of ice. The red ball of each molecule is its oxygen, and the two white ones are its hydrogens. Each molecule holds on to
four others, all of them equally far away: with its own two hydrogens to two of them, and by those of the two others. The thin
bridges show where. So they stand in rings of six, with a wide channel through each, and that is why a snow crystal has six
corners. Water fills those channels as it melts. So ice is lighter than water, and floats.

Where the oxygens lie was measured: 0.275 nm from each other. Which way each molecule is turned is left to chance in real ice, as
long as one hydrogen lies between every two oxygens. It is so here too. This piece is three double layers deep, and is turned by
41 degrees against the step before it, so that one looks along its channels. Those that lie deeper are drawn darker. Its upper
side melts, and the molecules there were placed by eye. One beat stands for a picosecond. The balls are drawn smaller than the
reach of the atoms, so that one sees between them. The colours are made up.""", 2.5e-9, ('#02203a', '#2a7fae', 3.4e-9), f['pieces'], f['words'],
 [ev('frame-of-ice', 'measured', ['pieces']), ev('frame-of-ice', 'example')], ('block:matter/water/molecule', [0, 0, 0]), 1e-12))
def source(name, title, by, link, licence, credit): docs.append(f'source: {S}{name}\ntitle: {title}\nby: {by}\nlink: {link}\nlicence: {licence}\ncredit: {credit}\n')
source('life-in-the-veins-of-ice', 'A habitat for psychrophiles in deep Antarctic ice', 'P. B. Price, in Proceedings of the National Academy of Sciences 97', 'https://doi.org/10.1073/pnas.97.3.1247', 'Facts. Only where the channels run, what keeps them liquid and how wide they are is used.', 'Price, 2000')
source('shape-of-the-veins-of-ice', 'Observations of the water-vein system in polycrystalline ice', 'H. M. Mader, in Journal of Glaciology 38', 'https://doi.org/10.3189/S0022143000002227', 'Facts. Only the shape of a channel and the angles at its edges are used.', 'Mader, 1992')
source('salt-in-the-veins-of-ice', '"Chemical analysis of ice vein microenvironments: II. Analysis of glacial samples from Greenland and Antarctica"', 'R. E. Barletta, J. C. Priscu, H. M. Mader, W. L. Jones and C. H. Roe, in Journal of Glaciology 58', 'https://doi.org/10.3189/2012JoG12J112', 'Facts. Only that salts and acids gather in the channels is used.', 'Barletta and others, 2012')
source('small-bacteria-in-old-ice', '"Detection and Isolation of Ultrasmall Microorganisms from a 120,000-Year-Old Greenland Glacier Ice Core"', 'V. I. Miteva and J. E. Brenchley, in Applied and Environmental Microbiology 71', 'https://doi.org/10.1128/AEM.71.12.7806-7818.2005', 'Facts. Only the shapes and the sizes of the cells are used.', 'Miteva and Brenchley, 2005')
source('steps-on-ice', 'Elementary steps at the surface of ice crystals visualized by advanced optical microscopy', 'G. Sazaki, S. Zepeda, S. Nakatsubo, E. Yokoyama and Y. Furukawa, in Proceedings of the National Academy of Sciences 107', 'https://doi.org/10.1073/pnas.1008866107', 'Facts. Only how high the steps are, how far apart they lie and how they wind up is used.', 'Sazaki and others, 2010')
source('skins-of-water-on-ice', 'Quasi-liquid layers on ice crystal surfaces are made up of two different phases', 'G. Sazaki, S. Zepeda, S. Nakatsubo, M. Yokomine and Y. Furukawa, in Proceedings of the National Academy of Sciences 109', 'https://doi.org/10.1073/pnas.1116685109', 'Facts. Only that the water gathers in drops and in thin patches is used.', 'Sazaki and others, 2012')
source('ice-melts-layer-by-layer', 'Experimental and theoretical evidence for bilayer-by-bilayer surface melting of crystalline ice', 'M. A. Sánchez and others, in Proceedings of the National Academy of Sciences 114', 'https://doi.org/10.1073/pnas.1612893114', 'Facts. Only at which temperature the second layer comes loose is used.', 'Sánchez and others, 2017')
source('frame-of-ice', 'Lattice constants and thermal expansion of H2O and D2O ice Ih between 10 and 265 K', 'K. Röttger, A. Endriss, J. Ihringer, S. Doyle and W. F. Kuhs, in Acta Crystallographica B50', 'https://doi.org/10.1107/S0108768194004933', 'Facts. Only the size of the cell is used, as the page on ice by M. Chaplin gives it.', 'Röttger and others, 1994')
open(ROOT, 'w').write('\n---\n'.join(docs))
