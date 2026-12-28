# D-0191: Where a place needs too many pages, houses come out from the middle outward

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a film of the way down into a dense city. Twice on that way thousands of houses stood there from one picture to the next

## Decision

**A picture still asks for 192 pages at most of what stands on the ground.** That limit of [D-0131](0131-who-is-drawn-and-when.md) stays. This note says which ones, where a place needs more.

**A page counts by the largest thing in it, and by how far out in the picture it begins.** One that begins at the edge counts half as much as one in the middle. Over the last twentieth of the way to the edge it comes to count for nothing. The 192 pages that count the most are let in.

**The first page that has no room says how large something has to be to come out.** In the middle of the picture it begins to at that size, and at the edge at twice that size. As everywhere else it is out in full at twice the size at which it begins to. The limit of 2.7 pixels stays below all of this, so nothing ever comes out sooner than the zoom lets it.

**What stands in for others stays until the last of those are out.** In such a picture the solid of a block of houses ([D-0156](0156-a-cluster-stands-for-its-houses.md)) sinks only where the houses near the edge are out in full as well. Once it has sunk it still counts among the 192, so nothing else gets its room at once.

## Why

**The size alone let in a whole level at once.** Pages are kept by levels of size, and each level takes things that are twice as large as those of the next. In a dense city nearly every page of a level holds something as large as that level takes. So a level had no room at all in one picture, and had room as a whole in the next. Things came out from 76 metres, then from 41, from 38 and from 19.

**What the films show.** They were drawn on the software chip, on the page as visitors have it, over the real New York of our own block, with five pictures for each doubling of the width. The numbers are how much a picture differs from the one before, once that is drawn at the same width and both are blurred a little. They are a mean over all pixels, in steps of 255.

| Width of the picture | Before | With this note |
|---|---|---|
| From 5.3 to 4.6 km | 0.8 | 2.4 |
| From 4.6 to 4.0 km | 11.4 | 5.0 |
| From 4.0 to 3.5 km | 1.5 | 3.4 |
| From 3.5 to 3.0 km | 5.3 | 1.6 |
| From 3.0 to 2.6 km | 1.4 | 1.4 |

Over Lower Manhattan, from 14 down to 2.8 km, the size at which something comes out in the middle now falls evenly, from 50 to 14 metres.

**From the middle outward, because that is where a person looks.** The size has to change from place to place, or pages of one level would still come in together. How far out a page begins changes evenly as the view moves, turns or leans, so the size does too. It is also how a picture in perspective would have it: at its edge things are further off.

## What it gives up

- In such a picture small houses are missing near the edge that would be there in the middle. The cover of the ground lies under them.
- To choose the pages takes longer. Over Lower Manhattan it took 1.8 to 3.5 ms for one picture between 11 and 3 km, on a machine in the cloud, where it had taken 1.4 to 3.3 ms. That is no measure of a laptop.
- In the outermost twentieth of a crowded picture a block can have sunk before its houses are out. There the ground is bare for that moment.

## What it changes

`engine/brain/standing.ts` chooses the pages, and `engine/brain/tiles.ts` says how far out a tile begins. In a plan each page says from which size on something comes out of it, and no longer the whole plate. D-0156 says that in such a picture clusters stay for longer, and this note says for how long. [limits.md](../limits.md), "The line". [design.md](../design.md), "Lives long and short".

## How it is tested

- `tests/brain/crowded.test.ts` makes a city that needs up to ten times as many pages in pictures 2 to 12 km wide. No picture of it asks for more than 192, and hardly any room stays empty. Nothing comes out sooner than the zoom lets it. Between any two pictures, however close together, nothing in the picture jumps out of the ground. What stands in for others begins to sink only once those are out in full.
- `tests/brain/tiles.test.ts` holds how far out a tile begins against the search for all tiles in a picture, and whether one tile is seen against the oracle.
