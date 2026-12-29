# D-0198: A parent holds a coarse picture of the ground of its children

- Date: 29 December 2026
- Status: assumed until the owner confirms
- Decided by: the agent that draws the planets
- Raised by: the thread that builds the engine. Where the picture of a globe came late, a white ball stood in its place

## Decision

**The page of a parent holds the whole ground of each child in one small grid.** It is the picture of its map, told coarsely: 22 pixels across each face of the globe for how bright the ground is, and 10 for its colour. Packed it is 2 to 3 KB for a body.

**It shows wherever no tile of that picture is here.** That is while the tiles are still under way, and on every body beside the chosen one whose tiles nobody asks for. The tiles come out over it as they come out over anything else ([D-0036](0036-a-late-tile-comes-out-softly.md)).

**Beside it stands the mean colour of all that ground.** The point of light that a body is from very far off has this colour, and so has the trail of its orbit.

**Both come in by date with the map itself.** Each of our maps now says how long that takes. It is about as long as its beginning is in doubt: 500 million years for the Moon, and 10 years for the cloud of Jupiter.

**A ground with any water in its picture has no coarse one.** Water is the body itself there, seen beyond a shore, and a shore is told as a distance and not as a colour. So the Earth shows the land of its older maps until its tiles are here, as before.

**Each size of detail has a pattern of its own.** Below the pixels of a map a rule goes on with ever finer ground ([D-0195](0195-what-has-no-ground-has-no-ink.md)). While tiles come out over a coarse picture, the pattern of the one goes out as that of the other comes in. The pattern of a coarse picture begins at a third of its pixels, and what lies between is left soft.

## Why

**The look of a kind is not the colour of a body.** Pluto had the look of ice, which throws back 81 of 100 parts of the light. Its true ground throws back 21, and is brown. So Pluto flashed white, and then turned brown.

**One colour for a whole body would not do.** One half of Iapetus is as bright as snow and the other as dark as coal. A map of 22 pixels has both, the heart of Pluto, the plains of the Moon and the bands of Jupiter.

**The pattern must not follow the size of a pixel.** When it did, all the small craters slid over the ground while the tiles came in. A crater that is as large as a coarse pixel would be seen to go when the true ones come. A soft place only grows sharp.

What a late picture changed at once, before and after, on the software chip. Gate 4 allows a quarter of a pixel and 2 parts in 100 of the light:

FILM

## What it gives up

- The page that holds all planets is 67 KiB in place of 55, where 128 are allowed. It is one of the first pages that a visitor loads.
- While tiles come out, a chip works two patterns at each place in place of one. That is half a second, and no laptop has timed it.
- The Earth gains nothing from it.

## What it changes

- `contract/coarse-pictures.ts` lays the grid out, and `contract/outside.ts` puts it on the page of the parent.
- `cook/outside/coarse-picture.ts` makes it out of the coarsest tiles.
- `engine/brain/coarse.ts` finds it for a date. `engine/stages/surface/from-above.wgsl` draws it. `kit/looks/afar.ts` gives a point its colour.
- `content/cosmos`: each of the 18 maps says how long it takes to come in.
- [design.md](../design.md), "One surface, from orbit to a street" and "Every crossing". [glossary.md](../glossary.md).

## How it is tested

- `tests/cook/coarse-pictures.test.ts`: the grid has the colour of its ground in every direction, it meets itself at each edge of the cube, and it is told anew when the map changes.
- `tests/brain/pictured.test.ts` and `dated.test.ts`: a body has it from however far off, and it comes in with its map.
- `tests/draw/from-above.chip.test.ts`: before any tile is here a globe has nearly its true colours from every side. No pixel strays from the way between the coarse picture and the tiles.
- `npm run prove` films what a late tile changes. Gate 4.
