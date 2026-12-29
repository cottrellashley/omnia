# D-0266: Made ground comes out in the colours of its globe

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0013
- Raised by: the owner, who wants every way down to look right at any place and date (R64), and the way in to several places, drawn picture by picture. Between 8 and 4 km wide the land changed its colour. The plain of Pangaea went from yellow-green to a murky brown, the Sahara from orange to a pale sand, and Iowa in July from green to gold

## Decision

**1. Ground that the engine makes itself comes out in the colours of its globe, and its own colours follow.** From 8 to 4 km wide only its shapes come: its clearings, its dunes, its fields. Each wide piece of it is as light as the globe is there, and has the hue of the globe. From 4 km to 500 m that goes over into its own colours, a third of it with each halving. Both ends are proposals that no laptop has measured.

**2. The chip works out by how much, for each picture anew.** It lays the look of the globe into a small picture beside the cover, as it would lie under all of it. Then it takes the mean of both over wide pieces, some 0.6 of the picture across, and holds the one against the other. That is the tone of the ground there. Where the globe is darker, every colour of the ground loses the same share of its light. Where the globe is lighter, every colour goes the same share of the way to white. So the shapes stay, because what was lighter than the rest still is. Nothing about the colours of the globe has to be known when a page of made ground is made, and no page changes.

**3. The hue is that of the globe, and each colour keeps a third of what sets it apart.** Gold corn under a green globe is a light green with some gold in it, and the woods beside it are a dark green. All of it together has just the hue of the globe.

**4. Land and water each have a tone of their own.** A lake that the globe does not show keeps its own colour, and no meadow turns blue beside the sea.

**5. There is a limit to it.** Nothing loses more than 0.85 of its light, and nothing goes further than half of the way to white. Where the two differ by more than that, one of them is wrong, and it should be seen.

**6. Ground that somebody has described keeps its own colours at every width.** Those of New York are chosen to go with the picture of the globe under it.

## Why

- What takes over has to have the same mean colour as what was there, only sharper ([D-0170](0170-who-draws-what-on-the-way-down.md)). The globe has its colours from pictures and maps, and made ground has them from a list of covers. No list can agree with every spot of the globe on every date.
- To give each cover the colour of its place when its page is made was the other way. A worker would then need the picture of the globe for each cell, and every step in time or in the season would make all pages anew.
- To let the globe show through further in would keep the colour too, and blur every edge.
- The first form changed red, green and blue one by one, by as much as the means of the two differ. That gives the right mean and wrong colours, because every colour was turned as far as the mean had to be. In the Sahara the sand between grey stones came out as yellow as paint, and in the France of 1300 the dark woods came out purple under a brown globe.

## What it gives up

- At 4 km wide a ground has nearly one hue, and until 500 m the colours of sand, grass and corn are not yet their own.
- Houses and trees have their own colours, also while the ground round them has not.
- The shader that lays the look of the globe under a ground is needed on every way in now, and not only from 12 to 4 km. A visitor who opens a link right there sees the ground without a tone until that shader is built.
- The chip has three small passes more between 12 km and 500 m. Nobody has measured them on a laptop. The largest lays the globe into 128 x 128 pixels, which is a 56th of a picture of 1280 x 720.

## What it changes

- [limits.md](../limits.md), under "Pictures", has the two widths. [design.md](../design.md), under "How the ground close by begins".
- `engine/brain/widths.ts` says how far the tone counts at a width (`tonedAt`), and the land in a plan carries it (`toned`).
- `engine/stages/ground/tone.ts` and `tone.wgsl` work it out, right after the cover is drawn. `kit/shaders/tone.wgsl` says how a tone is told, and what becomes of a colour. `toned.wgsl` reads it, for the ground and for the feet of houses that still rise out of it.
- The look of a ball that lies under a cover follows that cover up and down on steep ground. Before, the two lay apart there.

## How it is tested

- `tests/brain/risen.test.ts`: how far the tone counts goes by the width alone and without a jump, and it counts in full wherever the cover does, until 4 km.
- `tests/kit/tone.chip.test.ts` asks the chip about a thousand grounds of five colours: a ground of one colour gets just the one that it is to have, a darker one has the right light as a whole, what was lighter stays lighter, and no colour goes past black or white. Woods under a brown globe turn brown, and sand between stones is no paint.
- `tests/draw/made-ground.chip.test.ts`: at 4 km a made desert gives as much red, green and blue light as its globe there, within 7% of the brightest of the three, and without its tone it does not. At 500 m nothing of the tone is left.
