# D-0102: The heights of a ground lie in tiles of their own

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015
- Raised by: change 0015. A piece of ground tells its heights as one grid ([D-0100](0100-a-piece-of-ground.md)), and the engine draws tiles by level

## Decision

**Heights are cut into the same tiles as a map.** A page `heights` holds those of one tile: 129 x 129, two pixels of the tile apart, and one more row on every side. In the directory they are one more layer beside those of the cover, and its name is `heights`. What a parent holds of a thing says at which levels they are found (`contract/outside.ts`).

**A height is a whole number of steps over the ball.** A step is 1/64 of a pixel of the level. The lowest stands in the head of the page, and each number is a count of 16 bits from there. It is written as what it differs from a guess: left, plus above, less the one between them. The low bytes come first, and then the high ones (`contract/heights.ts`).

**The levels go as far as the heights of the recipe do.** The finest level is the first whose heights lie no further apart than those of the recipe. A view that is closer reads the finest. The coarsest that a view asks for is the first at which the highest place is half a pixel high.

**At a coarser level a height is a mean.** It is the mean of the ground as far as the next heights, and what lies near counts for more.

**Over its outer tenth a ground goes over to the ball round it.** There its heights fall smoothly to 0. A ground without heights lies at the height of its thing, and falls off in the same way.

**What is built on a ground takes its height from the same relief** (`reliefOf` in `cook/ground/heights.ts`), so it neither floats nor sinks.

## Why

A height follows from its place on the globe alone. So two tiles that meet hold the same heights along their edge to the last bit, and no crack can open. That holds where two faces of the cube meet as well.

With steps of 1/8 of a pixel, a slope could change by no less than 3.6 degrees from one height to the next, and light on gentle ground would fall in bands. With 1/64 it is 0.45 degrees. 16 bits still reach four times as high as a tile is wide.

A made-up city 13 km wide, with 840,000 heights that lie 15 m apart, takes 228 pages and 0.8 MB. The heaviest page has 5.2 kB. With steps of 1/8 of a pixel a page would be about half as heavy, so the finer steps cost some 1.5 kB for each tile.

## What it gives up

- A ground that lies high stands on a hill of its own, because the ball round it has no heights yet. The higher it lies, the steeper its outer tenth is.
- Ground that rises by more than four widths of a tile inside of one tile is refused, in plain words.
- Pages at the levels from 0 up to the coarsest show next to nothing. They are there because the directory leads to a tile only by way of those over it. They hold about 0.2 kB each.
- Heights do not change with the date yet, as D-0100 says.

## What it changes

- `contract/`: the new file `heights.ts`, the page `heights` in `pages.ts` and `page-file.ts`, and `heights` in what is told of a ground from outside.
- `cook/ground/heights.ts` cuts them, as a step that the cook remembers. How high a ground reaches is told from its relief, and holds for the curve between its heights too.
- `cook/release.ts` puts them into the pages of the directory that speak of the cover of that ground. `cook/directory/reach.ts` finds them there, also at levels to which the cover does not go.

## How it is tested

`tests/cook/heights.test.ts` reads heights at random places, at every level and in both tiny worlds. Each lies within 1/8 of a pixel of what a slow and plain oracle works out from the recipe on the flat sheet. The same file holds the edges of tiles against each other in the middle of a face, on an edge and two corners of the cube, and at both poles. `tests/contract/heights.test.ts` proves that a page comes back as it was written. `tests/cook/requests.test.ts` proves that every page is reached in two requests (gate 23).
