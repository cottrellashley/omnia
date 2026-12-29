# D-0242: The climate of a globe has a page of its own

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that brings all times into Omnia
- Raised by: the owner, who wants to zoom out, go back to an old Earth, and zoom in on sand, stone, ice or sea there (R64). [D-0241](0241-typical-ground-for-a-whole-globe.md) gives the climate in a recipe, and the engine had no way to it

## Decision

**1. One page tells the climate of a globe on all dates.** The outside of the globe names it. So whoever holds the outside of the Earth can ask for it, and each of the many pages that hold that outside grows by one line.

**2. On the page every map lies on one grid.** It has 36 rows of 72 cells, each 5 degrees wide. The coldest and the warmest month are whole degrees. The rain is told in steps that grow with it: 3 mm where 20 mm fall in a year, and 30 mm where 2,000 do.

**3. The land keeps its own cells.** A map lies on the globe as the outlines of a map do, as the ground lies when its plate has turned by 0. Before, it lay where the land was on its date. So nobody has to work out where a place was before asking how warm it was.

**4. What goes over between two cells or two dates goes evenly, in the brain and on the chip alike.** A cell has four bytes, and a chip may take each of them evenly from one cell to the next by itself. So the ground close by is chosen from the same numbers as the colour of the land from afar.

**5. The page takes 128 KiB at most, and 48 maps.** The Earth has 28 maps in 89 KiB.

## Why

- The page of facts about the Moon takes 170 of its 256 KiB. The climate would have been 220 KiB more, on each of the 113 pages of the things on and round the Earth.
- The brain asks for a few places in every picture. A question takes less than a thousandth of a millisecond here, and makes no list anew. That was timed on the machine of the agent, and on no laptop of the owner.
- The lands drift on plates, and the pictures of them are cut in the ground of today. With the climate in the same ground, a desert stays on its land while both move.

## What it gives up

- A recipe with finer cells is read at the middle of each cell of the page.
- The sea has no climate of its own here. A cell where no land was takes the climate of the land that lies nearest today. No kind of ground asks for the climate of a sea yet.
- Close to the poles the model stays too cold in the warm ages. Woods grew on Axel Heiberg Island 45 million years ago and in West Antarctica 90 million years ago, and the rule lays tundra there.
- The engine shows none of it yet. Two changes that follow use it: the colours of the old lands, and the ground that the engine lays by itself.

## What it changes

`contract/climate-page.ts`, `contract/climates.ts`, `contract/pages.ts` and `contract/outside.ts`. `cook/outside/climate.ts`. In the engine, what is held and what the brain may ask. `tools/climate`, which carries each climate to the ground of today, and `content/cosmos/climate.json`. [Limits](../limits.md), "The line". [D-0241](0241-typical-ground-for-a-whole-globe.md), on where a map lies.

## How it is tested

`tests/contract/climate-page.test.ts` holds the bytes against the record at a thousand places and dates. `tests/cook/climate.test.ts` holds the page that the cook writes against its recipe, and asks that a page over its limit stops the cook. The proof of a release finds a globe whose outside names no climate though a recipe tells of one. `tests/content/typical-ground.test.ts` holds the climates of old lands against what geologists found in them. It belongs to gates 3 and 23.
