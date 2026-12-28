# D-0161: The layers of a picture share the whole line

- Date: 28 December 2026
- Status: accepted. The bytes that the line brings are a proposal ([limits.md](../limits.md)), and no laptop has measured them
- Decided by: the agent that makes the order of loading faster
- Raised by: a review of the brain. A layer could be read coarser in time than the line allowed, because the line was shared with layers that nobody sees

## Decision

**While the date runs, the levels in time of all layers in a picture are chosen together, against the whole line.** This replaces the even share of [D-0024](0024-what-shows-on-the-way-in.md). What each plate carries counts as a layer of its own, as before.

1. Each layer first gets the level at which it asks for the fewest bytes a second. The lightest comes first, for as long as the line can bring them together.
2. Then every finer level of every layer is gone through, from the one that asks for the least. A layer goes over to it if all of them together still fit the line.
3. A layer that finds no room in the first step is read at its coarsest, and does not count for the others.

A layer without a tile in the picture asks for nothing, so it takes nothing. A level whose keys last less than one picture is not read, unless it is the coarsest. Neither has changed.

## Why

**An even share is lost on whoever does not need it.** The line was divided by the count of all layers and plates of a globe, also of those on its far side. A picture with one plate in it and nine behind the edge read that plate with a tenth of the line. Over 3,000 random views of the ground of each tiny world with the date running, 424 of 9,714 layers of the first and 76 of 6,625 of the second were read coarser than the whole line allowed. Now none is.

**The lightest comes first,** because then no layer can lose by it. Where an even share for each layer fits the line, none is read coarser now than it was with that. The test holds this over 400 random sets of layers. And in the end no layer could be read finer without passing the line.

**What cannot be brought must not pull the others down.** At a pace of millions of years a second, ice may change faster than any line can follow. The land under it changes slowly, and is still read at a fine level.

## What it gives up

- **One layer can now change the level of another.** When a heavy key comes up in one, another may go a level coarser. Over 60 runs of the date in each tiny world, with pages that came after 170 ms, no more levels changed than before, and no tile was without a picture.
- **A layer that needs more than an even share can take it from another.** Where both cannot be fine, the lighter one is. Which of them matters more to a visitor is not asked.
- **What finds no room still asks for its pages**, so the line then has more to bring than it can. That was so before.

## What it changes

[D-0024](0024-what-shows-on-the-way-in.md): the last sentence of the decision. `docs/design.md`: "When time runs too fast to show". In the code: `engine/brain/pace.ts`, `globe.ts` and `ahead.ts`.

## How it is tested

- `tests/brain/line.test.ts`: over random sets of layers and over random views of both tiny worlds, no layer could be read finer within the whole line, by a slow count of the bytes. All that is not at its coarsest fits the line. An empty layer and one that the line cannot bring change nothing for the others.
- `tests/brain/dates.test.ts`: one layer alone is read as before.
- It belongs to gate 12.
