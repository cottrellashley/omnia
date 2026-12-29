# D-0198: A parent holds a coarse picture of the ground of its children

- Date: 29 December 2026
- Status: assumed until the owner confirms
- Decided by: the agent that draws the planets
- Raised by: the thread that builds the engine. Where the picture of a globe came late, a white ball stood in its place

## Decision

**The page of a parent holds the whole ground of each child in one small grid.** It is the picture of its map, told coarsely: 22 pixels across each face of the globe for how bright the ground is, and 10 for its colour. Packed it is 2 to 3 KB for a body.

**It shows wherever no tile of that picture is here.** That is while the tiles are still under way. It is so all the time on a body that is neither chosen nor what the chosen one goes round, because nobody asks for its tiles. The tiles come out over it as they come out over anything else ([D-0036](0036-a-late-tile-comes-out-softly.md)).

**Beside it stands the mean colour of all that ground.** The point of light that a body is from very far off has this colour, and so has the trail of its orbit.

**Both come in by date with the map itself.** Each of our maps now says how long that takes. It is about as long as its beginning is in doubt: 500 million years for the Moon, and 10 years for the cloud of Jupiter.

**A ground with water has its shores beside it.** Water is the body itself there, seen beyond a shore. So the page also holds how far the shore is, told as a coarse look tells it: 64 pixels across each face. It says so for two pixels on each side of a shore, and no further. A pixel of the colours without any land has the colour of the nearest land, so that no coast looks like water. Such a ground has no mean colour, because a picture does not say what its water throws back. Its point keeps the colour of its look.

**What goes by the date comes with the tiles.** The snow, the ice on the sea, the lamps by night and the pale shallows are told by tiles alone. They come out as evenly as those do.

**A pattern stays where it is.** Below the pixels of a map a rule goes on with ever finer ground ([D-0195](0195-what-has-no-ground-has-no-ink.md)). Where one level of a map goes over into the next, or a coarse picture into tiles, the pattern of the one goes out as that of the other comes in. The sizes at which a pattern may begin stand on a ladder, each half of the one before. A body without a map has one size for all widths, and stays as it was. The pattern of a coarse picture begins at a third of its pixels, and what lies between is left soft.

## Why

**The look of a kind is not the colour of a body.** Pluto had the look of ice, which throws back 81 of 100 parts of the light. Its true ground throws back 21, and is brown. So Pluto flashed white, and then turned brown.

**One colour for a whole body would not do.** One half of Iapetus is as bright as snow and the other as dark as coal. A map of 22 pixels has both, the heart of Pluto, the plains of the Moon and the bands of Jupiter.

**Without its shores the Earth had no land at all.** Its older maps end at 6000 BC, and since then the picture from above is the only one with land. So whoever opened the page saw a blue ball with clouds until the first tile was here.

**The snow fades in, and no number of it does.** A tile says how low the lamp has to stand before snow lies at a spot. When that number came in little by little, the edge of the snow swept from the pole over the ground, by up to 2.4 pixels from one picture to the next.

**A pattern must not follow the size of a pixel.** When it did, all the small craters slid over the ground while the tiles came in. On a screen that is sharper than 720 pixels they did so on the whole way in. A crater that is as large as a coarse pixel would be seen to go when the true ones come. A soft place only grows sharp.

What a late picture changed at once, before and after, on the software chip. Gate 4 allows a quarter of a pixel and 2 parts in 100 of the light:

| Body | Pixels before | Pixels now | Light before, in 100 | Light now, in 100 |
|---|---|---|---|---|
| Pluto | 0.92 | 0.10 | 4.37 | 0.05 |
| Triton | 0.73 | 0.08 | 4.84 | 0.02 |
| Iapetus | 0.67 | 0.23 | 2.11 | 0.18 |
| Charon | 0.57 | 0.09 | 4.34 | 0.04 |
| Mimas | 0.38 | 0.12 | 0.55 | 0.04 |
| Europa | 0.34 | 0.06 | 2.98 | 0.04 |
| Tethys | 0.34 | 0.11 | 0.42 | 0.02 |
| Mars | 0.32 | 0.22 | 1.03 | 0.23 |
| Ganymede | 0.32 | 0.07 | 1.56 | 0.06 |
| Callisto | 0.29 | 0.06 | 5.11 | 0.06 |
| Mercury | 0.28 | 0.08 | 2.60 | 0.09 |
| Phobos | 0.27 | 0.09 | 1.38 | 0.06 |
| Rhea | 0.27 | 0.13 | 0.66 | 0.03 |
| Dione | 0.26 | 0.19 | 0.65 | 0.05 |
| Moon | 0.25 | 0.17 | 0.31 | 0.04 |
| Enceladus | 0.23 | 0.08 | 1.66 | 0.02 |
| Jupiter | 0.15 | 0.06 | 1.30 | 0.09 |
| Io | 0.13 | 0.07 | 0.17 | 0.05 |
| Earth | 0.28 | 0.23 | 0.83 | 0.15 |

## What it gives up

- The page that holds all planets grew by 25 KiB, and has 99 where 128 are allowed. The shores of the Earth are 13 of that. It is one of the first pages that a visitor loads.
- While tiles come out, and on a sharp screen between two levels of a map, a chip works two patterns at each place in place of one. No laptop has timed it.
- Until its first tiles are here, the Earth has no snow, no ice on its seas and no lights by night. On an earlier date since 10,000 BC it has the coasts and the fields of today until then, and no great ice.

## What it changes

- `contract/coarse-pictures.ts` lays the grid out, and `contract/outside.ts` puts it on the page of the parent, with the shores.
- `cook/outside/coarse-picture.ts` makes both out of the coarsest tiles.
- `engine/brain/coarse.ts` finds them for a date. `engine/stages/surface/from-above.wgsl` draws them, and `dated.wgsl` brings in what goes by the date. `kit/looks/afar.ts` gives a point its colour, and `kit/looks/grains.wgsl` holds the ladder.
- `content/cosmos`: each of the 18 maps says how long it takes to come in.
- [design.md](../design.md), "One surface, from orbit to a street" and "Crossings". [glossary.md](../glossary.md).

## How it is tested

- `tests/cook/coarse-pictures.test.ts`: the grid has the colour of its ground in every direction, it meets itself at each edge of the cube, and it is told anew when the map changes. The shores of two round seas lie where they are, and the land has its colour up to them.
- `tests/brain/pictured.test.ts` and `dated.test.ts`: a body has it from however far off, and it comes in with its map.
- `tests/draw/from-above.chip.test.ts`: before any tile is here a globe has nearly its true colours from every side, and its land and its water where they are. No pixel strays from the way between the coarse picture and the tiles.
- `tests/kit/grains.chip.test.ts`: no pattern slides while one level goes over into the next.
- `npm run prove` films what a late tile changes. Gate 4.
