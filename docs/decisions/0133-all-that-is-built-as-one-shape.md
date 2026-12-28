# D-0133: All that is built is one shape, and each spot of it has its own years

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. The cook makes the shape, and nothing draws it yet. Every limit here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018, with the thread that writes the contract
- Raised by: change 0018. From a satellite a town is a wash ([D-0170](0170-who-draws-what-on-the-way-down.md)), because none of its houses is large enough to show. At speed none lasts long enough, and the design asks for one shape that grows and shrinks. No page could hold either for a town that changes every year

## Decision

**A recipe asks for it.** A piece of ground may say `built up: { look: town, gaps: 24 }`. The cook then makes one shape out of the footprints and the years of all its buildings. Where two of them stand no further apart than the gaps, in metres, the ground between them belongs to the shape. So a street closes, and a wide square stays open. Without that line nothing is made.

**It is a map as any other,** with layers, tiles, levels and pages in the directory. It is called `built up`, and a recipe that gives a map of that name is refused. A layer of it `comes and goes`. No recipe can say that word.

**A page holds years, and no distances.** Each pixel of a tile has two whole numbers of one byte: the date from which on it is covered, and the date from which on it no longer is. They count the dates at the head of the page, from 0 on. 255 stands for a date that does not come while the page serves. So the date moves inside a page, and nothing is fetched. The two grids have the gutter of a grid of distances.

**On each date of a page the outline is where its numbers say.** From one date to the next it moves evenly. `insideYears` in `contract/years.ts` is that rule, and the shader is to follow it.

**The finest pixel is a quarter of the gaps wide, or finer.** The gaps are at least a 4,096th part of the width of the ground, and the check refuses less. A pixel of a coarser level is covered where two or more of the four in it are.

**A page has room for 255 dates.** Where a town changes on more, another page follows. One also follows wherever a spot is built on for the second time, because a pixel has room for one start and one end. No date is dropped for want of room.

**A page takes 24 KB over the line at most,** and the layers of the map share them. One that would take more is cut in two by its dates. That goes by how many of its numbers differ from the one beside them and the one over them, and not by the packed size, because two machines may pack one page to two sizes. A page of one or two dates cannot be cut. If it is too heavy, the proof refuses it and says to give wider gaps.

**A few pixels may be wrong, and it is said how many.** A town changes on far more dates than are worth a page, mostly by a pixel or two. So the cook leaves out the shortest of the times for which a spot lay bare between two buildings. And it gathers small changes, and shows them together. For each of the two, never more pixels of a tile are wrong at one time than an eighth of those that are covered, nor more than twice the root of their number. Where half of a tile is covered, that is 362 of 32,768. A great change, such as a fire, comes on its very day: the page has that date and the nanosecond before it.

## Why

**A grid for each change would be too many.** A grid of distances shows a town on one date. With years in every pixel, one page often tells all of its history.

**What came of it,** counted on a machine in the cloud. No laptop has timed any of it.

| What was cooked | Gaps | Pages | All of them together | How long it took |
|---|---|---|---|---|
| The made-up town: 59,886 buildings on 116,425 dates in 2,000 years | 40 m | 65, over 13 levels | 66 KB | 1 second |
| The same town | 20 m | 631 | 909 KB | Not noted |
| All of New York: 1,853,062 outlines from an open map | 40 m | 3,828 | 22.1 MB, and 22.4 KB for the heaviest | 3 minutes |

The outlines of New York are real, and the years that were given to them are made up: 387 dates, through which 3,777,647 footprints come and go. A tile in the middle of the city has 4 pages, and the busiest has 25. Neither the outlines nor the recipe are in the repository.

**The numbers are written as they are.** Those next to each other are alike or have nothing to do with each other. As differences, which is how a grid of distances is written, a page took 33.9 KB in place of 21.6.

**Two buildings run into one, and the outer edge stays.** The cook first takes all ground that lies no more than half a gap from a footprint, and then takes half a gap off again all round. So what lies close together closes, and toward the open country the shape ends where the footprints do. Both steps are worked out for all dates at once.

## What it gives up

- The shape has one look all over. It says nothing of how high or how dense a part of the town is.
- A street or a yard that is narrower than the gaps is not seen in it.
- It is made of the buildings that a recipe tells one by one. Trees, ships and people have no shape for speed yet. The design wants the paths of a crowd, and no note says how.
- All of New York took about 4 GB of memory to cook, on one processor.

## What it changes

`contract/`: `years.ts` is new. `ground.ts` has `built up`, `parts.ts` keeps its name free, `pages.ts` and `page-file.ts` have a page that holds `years`, and `outside.ts` has the layer that comes and goes. `cook/`: `years/` is new, with changes in `release.ts`, `prove.ts`, `cover/proof.ts` and `outside/outside.ts`, and `pieces.ts` names which pieces of ground make up the shape of a ball. `engine/`: `brain/layers.ts` leaves such a layer out, so that no page is asked for that nothing draws, and `run/held.ts` keeps none. [design.md](../design.md): "Lives long and short". The town of the second tiny world says `built up`, so its pages have names in `tests/cook/names`.

## How it is tested

- `tests/oracles/built.ts` is the slow version: for one pixel on one date it goes through all footprints near it. `tests/cook/years.test.ts` holds every number of every page against it, at all levels and in the gutters. Towns that never change lie on the edge between two faces, on a corner of three and on a pole, and no pixel is wrong. Two towns with 300 years of building and one fire are right but for the few pixels that are allowed: on two random dates each, on the day of the fire and one nanosecond before it.
- `tests/cook/years-by-date.test.ts`: random histories of a tile, with more than 255 dates, with little room, and with a spot that is built on again on the last date of all.
- `tests/cook/built-up.test.ts`: the proof finds an outside that forgets the map, a tile that names no page for a house in it, one that is not told on all dates, and a page that is too heavy. One house more changes the tiles that it touches, and no others.
- `tests/cook/record.test.ts`: after any change in a recipe of the second tiny world, a cook that remembers gives what a clean one gives, and its record names every page that differs.
- `tests/contract/years.test.ts` and the bad examples: the rule on each date and between two, and 256 dates, which are refused.
- `tests/cook/worlds.test.ts`: the pages of the second tiny world have the same names again and again (gate 22), and each is two requests away (gate 23).
