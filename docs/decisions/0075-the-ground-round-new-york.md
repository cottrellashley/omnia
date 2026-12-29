# D-0075: The ground round New York, and the colours of land in ink

- Date: 28 December 2026
- Status: accepted for the picture. That today's Earth is drawn in ink and colour is the owner's choice. How full its colours are is ours, held against the pictures that the owner chose from, and may change
- Decided by: the agent that draws the Earth from space
- Raised by: the owner's words on one zoom from the Big Bang into New York. Below 640 km the picture of the Earth ([D-0074](0074-the-real-earth-from-above.md)) was too coarse, and its land in ink came out grey

## Decision

**Round New York the picture goes on, from level 5 to level 12.** Each level shows less ground than the one before it, and half as much in each pixel. The finest has 9.5 m a pixel and covers 51 by 32 km. The 11 folded sheets weigh 23.5 MB.

| What it shows | Where it comes from | What was done to it |
|---|---|---|
| The colour of the land | Copernicus Sentinel-2, the cloudless mosaic of the summer of 2025, at 10 m a pixel | Laid down in soft strokes over woods and fields, from level 6 on |
| The town | The outlines of 1.85 million buildings and all streets, out of Overture Maps | Each roof has the colour that the satellite saw on it. Streets are dark, and darker between towers. The shadows that the towers threw that summer are taken off |
| Shores | ESA WorldCover 2021 and Overture Maps | 32 ponds are taken out of the city. They were the shadows of towers, which a machine had read as water |
| Slopes | Copernicus GLO-30 and GLO-90 | They are calmed where houses stand close, because the satellite measured the roofs |
| Rivers and main roads | Overture Maps, and Natural Earth from afar | The shader draws them as lines |

**Every level has the colours of the one over it.** The town is painted once, at 9.5 m a pixel, and the coarser levels are its means. So nothing jumps as a person zooms.

**Land that plants grow on gets its own colour back.** A satellite sees leaves, fields, roofs and streets through each other and through the air, and all of them come out greyer than they are. `kit/shaders/living.wgsl` makes them fuller, once for the land from space and once for ink. Leaves are told by how much more green than red and blue they throw back. Snow and pale sand stay nearly as they are. The look of a body says whether its land is living, so the Moon and Mars keep their colours.

## Why

- **From 40 to 12 km there is nothing else to see of the city,** because its buildings rise only from 12 km on ([D-0204](0204-the-ground-rises-out-of-the-picture.md)). Smoothed, it was a field of blots. Out of the outlines the grid of streets stands where the drawn streets come out of it.
- **The outlines alone would not do.** They have no colours, and the satellite has.
- The factors of the colours were fitted to the eight pictures of New York that the owner chose from. Before, the land was off by up to 0.05 of the full scale, most of it in blue. Now it is off by less than 0.02 from 1,100 to 64 km.
- One mosaic of one summer has no seam. The first sheets were made from three sources, and each level had other colours.

## What it gives up

- Only New York has this ground. Anywhere else the picture ends at 2.4 km a pixel.
- It is the New York of 2021 to 2025. Looks of its own tell the ground before that ([D-0186](0186-the-ground-from-above-by-date.md)), and the first of them has its own ice and its own sea ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)).
- From level 4 to level 5 the colour steps by up to 3 of 255 on average, because the globe was made from another summer. It goes away when the globe is made anew from the same mosaics.
- The scripts that drew the sheets are not in the repository yet.
- The colours of land in ink cost the chip a few more sums for each pixel of land. That is not measured.

## What it changes

`content/cosmos/earth.yaml` with its sheets and four new sources, `kit/shaders/living.wgsl`, `kit/looks/looks.ts`, `engine/stages/surface`, [sources.md](../sources.md), [look.md](../look.md), [vision.md](../vision.md) and [status.md](../status.md). `ground_of` in `kit/shaders/drawn.wgsl` is gone. Nothing used it.

## How it is tested

- `tests/content/new-york-from-above.test.ts`: the colours of each level are those of the level over it, land and water lie where they are, Central Park lies between its four corners, avenues are darker than the roofs beside them, and no pond lies in Midtown.
- `tests/kit/drawn.chip.test.ts`: woods come out greener and towns warmer, snow and sand stay nearly as they are, and what is lighter stays lighter.
