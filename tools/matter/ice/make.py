import sys
from base import *
import block, air, bubble, ash
OUT = sys.argv[1]
S = 'block:matter/source/'
def told(first, *others, facts='pieces', sure='measured'):
    return [f'{{ source: {S}{o}, sure: {sure}, facts: [{facts}] }}' for o in (first, *others)] + [f'{{ source: {S}{first}, sure: example }}']
docs = []
docs.append(spec('block:matter/ice/block', 'Old ice', """
A block that somebody has sawn out of the edge of an ice sheet, 11 cm wide, 7 cm deep and 9 cm high. On top lies snow that the
wind has packed. Below it is ice, and it holds what once fell on it: white layers full of bubbles, a dark band of ash from a
volcano, and a small stone. Two cracks have healed, and catch the light. One corner has broken off.

Ice takes less of the blue light than of any other, so a long way through it looks blue. That was measured. Real ice needs metres
for it, and here a hand's breadth does it, so that one sees the colour of a crevasse. In a core of ice from Antarctica, layers with
more and with fewer bubbles lie one above the other, some a millimetre thick and some a few centimetres. Where each thing lies in
this block, and how deep the snow is, was arranged by eye. The look `icy` follows the light through all of it.
""", 8e-2, ('#0a2436', '#7aa9c0'), block.made(), told('layers-of-bubbles', 'light-in-ice', sure='worked out'), top=block.Z * 1e-2, nxt=('block:matter/ice/air', block.PIN),
  words=[word('Snow, packed by the wind', [-3.6e-2, -3.4e-2, 4.0e-2], narrow=5e-2), word('A layer white with bubbles', [-3.0e-2, -3.4e-2, 0.95e-2], narrow=5e-2), word('Ash from a volcano', [2.6e-2, -3.4e-2, -1.44e-2], narrow=5e-2), word('A stone', [-3.0e-2, -3.2e-2, -3.05e-2], narrow=5e-2)]))
docs.append(spec('block:matter/ice/air', 'The air of its time', """
A piece of clear ice, 9 mm wide, cut clean. The silver balls are bubbles. The air in them fell with the snow, thousands of years
ago, and has been shut in ever since. Some are round, and the flow of the ice has drawn some of them out. Between them lie ice
flowers. Where the sun shines into ice, it melts from within, in flat stars with six petals. Each is full of water, and in the
middle floats a small bubble of vapour. All flowers of one crystal lie level with each other. A fine seam shows where two crystals
meet, and beyond it the flowers lie another way.

Under Byrd Station in Antarctica the bubbles are 0.95 mm wide on average at a depth of 64 m, 0.49 mm at 116 m and 0.33 mm at
279 m. A cubic centimetre holds some 220 of them there, 220 to 330 in the middle of Greenland, and 400 to more than 800 in some ice
of the last ice age. The bubbles here are up to 0.64 mm wide. They lie by a rule, and only roughly as close as that. The flowers are arranged by eye. The look
`bubbly` draws all of this.
""", 8e-3, ('#042a40', '#5fafcf'), air.made(), told('bubbles-under-byrd', 'bubbles-in-old-ice', 'layers-of-bubbles')[:3] + [f'{{ source: {S}flowers-in-ice, sure: worked out, facts: [pieces] }}', f'{{ source: {S}bubbles-under-byrd, sure: example }}'], nxt=('block:matter/ice/bubble', air.PIN), beat=60,
  words=[word('An ice flower', [-2.5e-3, -0.55e-3, 0.75e-3], narrow=4e-3), word('Where two crystals meet', [-0.11e-3, 0, 2.45e-3], narrow=4e-3)]))
docs.append(spec('block:matter/ice/bubble', 'One bubble of old air', """
One bubble in the ice, 1.1 mm wide, cut open together with the ice round it. The wall of the hollow is smooth, and shines. Frost
has grown on it: flat plates with six sides, and small columns. It grows where one side of a bubble is colder than the other, and
the steps on each plate tell how it grew. In the middle, at the wall, sits a grain of ash from a volcano.

Bubbles so wide lie some 64 m deep under Byrd Station in Antarctica: there they are 0.95 mm wide on average. Such frost was seen in
bubbles in the ice of a lake, the largest of them some 2 mm wide. How many crystals there are, how large they are and where they sit
is arranged by eye. The looks `hollowed` and `faceted` follow the light through the ice and through each crystal.
""", 8e-4, ('#04283f', '#3f97bd'), bubble.made(), [f'{{ source: {S}bubbles-under-byrd, sure: measured, facts: [pieces] }}', f'{{ source: {S}frost-in-bubbles, sure: worked out, facts: [pieces] }}', f'{{ source: {S}bubbles-under-byrd, sure: example }}'], nxt=('block:matter/ice/ash', bubble.PIN),
  words=[word('A plate of frost', bubble.a_plate(), narrow=5e-4), word('Ash from a volcano', bubble.PIN, narrow=3e-4)]))
docs.append(spec('block:matter/ice/ash', 'Ash of a volcano', """
One shard of glass from a volcano, 0.08 mm long. It was foam once. The bubbles in it burst when it was thrown out, and what is left
of their walls is hollow on every side and as sharp as a knife. The wind carried it onto the ice. Smaller shards lie round it, and
flat flakes of dust that came from a desert far away. It lies where three crystals of ice meet. Their seams run away from one line,
strewn with tiny bubbles. Along that line runs a fine channel with three sides, and in it water stays liquid, far below the point
where ice melts.

Shards from 0.04 to 0.1 mm long, with the walls of bubbles on them, were found in ice of the year 531 from Greenland, and most of the
shards in such ice are brown or without colour. Flakes
of dust in ice from Antarctica are flat, about a fifth as thick as they are wide. Most of those in Greenland are some 1.7
thousandths of a millimetre wide. That
the salt in such a channel keeps its water liquid is known from what was measured of ice. The shape of this shard, and where each
thing lies, are arranged by eye. The look `shardy` follows the light through the glass.
""", 6e-5, ('#05283c', '#3f92b3'), ash.made(), [f'{{ source: {S}ash-in-greenland-ice, sure: measured, facts: [pieces] }}', f'{{ source: {S}flakes-of-dust-in-ice, sure: measured, facts: [pieces] }}', f'{{ source: {S}dust-in-old-ice, sure: measured, facts: [pieces] }}', f'{{ source: {S}veins-of-water-in-ice, sure: worked out, facts: [pieces] }}', f'{{ source: {S}ash-in-greenland-ice, sure: example }}'], nxt=(sys.argv[2] if len(sys.argv) > 2 else 'block:matter/ice/vein', ash.PIN),
  words=[word('Dust from a desert', ash.a_flake(), narrow=5e-5), word('A channel of water', ash.PIN, narrow=2e-5, wide=1.1e-4)]))
sources = [
 source('layers-of-bubbles', 'High-resolution variations in size, number and arrangement of air bubbles in the EPICA DML (Antarctica) ice core', 'V. Bendel, K. J. Ueltzhöffer, J. Freitag, S. Kipfstuhl, W. F. Kuhs, C. S. Garbe and S. H. Faria, in Journal of Glaciology 59', 'https://www.cambridge.org/core/journals/journal-of-glaciology/article/highresolution-variations-in-size-number-and-arrangement-of-air-bubbles-in-the-epica-dml-antarctica-ice-core/4846D7127A6F04935402E4E7E0C173D0', 'Facts. Only how thick the layers are, and how many bubbles they hold, is used.', 'Bendel and others, 2013'),
 source('light-in-ice', 'Refinement of the ice absorption spectrum in the visible using radiance profile measurements in Antarctic snow', 'G. Picard, Q. Libois and L. Arnaud, in The Cryosphere 10', 'https://doi.org/10.5194/tc-10-2655-2016', 'CC BY 3.0. Only which light ice takes least of is used.', 'Picard, Libois and Arnaud, 2016'),
 source('bubbles-under-byrd', 'Bubbles and bubble pressures in Antarctic glacier ice', 'A. J. Gow, in Journal of Glaciology 7', 'https://www.cambridge.org/core/journals/journal-of-glaciology/article/bubbles-and-bubble-pressures-in-antarctic-glacier-ice/C8CB03F5D01BDA8C9D203B8BEDFC8FC4', 'Facts. Only how large the bubbles are, how many there are and which shapes they have is used.', 'Gow, 1968'),
 source('flowers-in-ice', 'Properties of single crystals of ice, revealed by internal melting', 'U. Nakaya, for the Snow, Ice and Permafrost Research Establishment of the United States Army', 'https://erdc-library.erdc.dren.mil/jspui/handle/11681/2705', 'Public domain. A work of the government of the United States.', 'Nakaya, 1956, for the United States Army'),
 source('frost-in-bubbles', 'Ice crystals grown from vapor onto an orientated substrate: application to snow depth-hoar development and gas inclusions in lake ice', 'E. E. Adams and D. A. Miller, in Journal of Glaciology 49', 'https://www.cambridge.org/core/journals/journal-of-glaciology/article/ice-crystals-grown-from-vapor-onto-an-orientated-substrate-application-to-snow-depthhoar-development-and-gas-inclusions-in-lake-ice/991C76CC81F4145610BD9025332DF6CB', 'Facts. Only that frost grows in bubbles, and why, is used.', 'Adams and Miller, 2003'),
 source('ash-in-greenland-ice', 'The significance of volcanic ash in Greenland ice cores during the Common Era', 'G. Plunkett, M. Sigl, J. R. McConnell, J. R. Pilcher and N. J. Chellman, in Quaternary Science Reviews 301', 'https://pure.qub.ac.uk/en/publications/the-significance-of-volcanic-ash-in-greenland-ice-cores-during-th-2/', 'CC BY 4.0. Only the sizes, the shapes and the colours of the shards are used.', 'Plunkett and others, 2023'),
 source('flakes-of-dust-in-ice', 'Shape and size constraints on dust optical properties from the Dome C ice core, Antarctica', 'M. A. C. Potenza and others, in Scientific Reports 6', 'https://doi.org/10.1038/srep28162', 'CC BY 4.0. Only the sizes and the shapes of the flakes are used.', 'Potenza and others, 2016'),
 source('veins-of-water-in-ice', 'Pervasive diffusion of climate signals recorded in ice-vein ionic impurities', 'F. S. L. Ng, in The Cryosphere 15', 'https://doi.org/10.5194/tc-15-1787-2021', 'CC BY 4.0. Only what keeps the water in the veins liquid is used.', 'Ng, 2021'),
 source('bubbles-in-old-ice', 'Developing a bubble number-density paleoclimatic indicator for glacier ice', 'M. K. Spencer, R. B. Alley and J. J. Fitzpatrick, in Journal of Glaciology 52', 'https://pubs.usgs.gov/publication/70029436', 'Facts. Only how many bubbles there are is used.', 'Spencer, Alley and Fitzpatrick, 2006'),
 source('dust-in-old-ice', 'Continuous record of microparticle concentration and size distribution in the central Greenland NGRIP ice core during the last glacial period', 'U. Ruth, D. Wagenbach, J. P. Steffensen and M. Bigler, in Journal of Geophysical Research 108', 'https://doi.org/10.1029/2002JD002376', 'Facts. Only how much dust there was, and how large it is, is used.', 'Ruth and others, 2003'),
]
open(OUT, 'w').write('\n---\n'.join(docs + sources))
