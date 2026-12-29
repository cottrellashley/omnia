# D-0253: Typical ground is made on the visitor's own machine

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0013
- Raised by: the owner, who wants to stop at any place on any date and zoom all the way in (R64). [D-0241](0241-typical-ground-for-a-whole-globe.md) gave the rules for such ground, and nothing laid it

## Decision

**1. Nobody cooks typical ground, and nothing of it is stored.** The visitor's own machine makes its pages when a picture asks for them: the heights of a tile, what covers it, and what stands on it. They have the form of cooked pages, so whoever draws them cannot tell the two apart. The worker that unpacks pages makes them, so no picture waits.

**2. The name of a made page says all that it is made from** (`contract/made.ts`): the globe, the page with its rules, the plate, the tile, and what is there. So one name is one page, on every machine and by every way that leads to a view. Nobody has to look up in a directory which pages there are.

**3. What is there is found first, for a cell of 39 km.** That page of its own goes by what the maps of the globe show there at the date, by the climate, and by the known ground. It says which surfaces a part of the cell has, and which kinds of ground each of them has in the four corners of the cell. Its answer is a short text, and that text stands in the names of the pages of the ground. So as long as nothing changes at a place, no date gives its ground another name. The dates between two steps of the rules and the climate are cut into 4 parts for it, and a map that goes over into the next one into 16. The picture of the globe is read by the numbers that the globe itself is drawn with ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md), [D-0221](0221-the-ground-changes-spot-by-spot.md)): which shores it had at the date, how far the sea had fallen, where old ice lay on the land and floated on a deep sea, and where no summer melts the snow ([D-0262](0262-snow-that-stays-lies-on-made-ground.md)).

**4. Places are counted along the axes of the plate that carries the land.** So a hill travels with its continent, and so does every tree on it.

**5. All that covers the ground is told anew on every level of tiles,** on a net of 64 squares a tile. A finer level lies over a coarser one. A level comes out where its squares are a few pixels across, and by the time that they are twice as large the next one begins. So a picture asks for a few tiles of two levels, however close the eye is. On the Earth the coarsest tile is 9.8 km wide, and the squares of the finest net are 0.15 m. The layers of one level come out one after the other, and the highest is first. If they came together, open water would shine through the ice over it and turn it grey, once on every level.

**6. Between the corners of a cell the shares of the kinds go over evenly.** One noise, whose patches are 900 m across, is dealt out among them. So each kind has just as much of the ground as its share says, and every place has one kind. On outline maps a line between surfaces bends by up to 180 m, because a map of 10 to 40 km a pixel knows of no bay. [D-0278](0278-earth-change.md) keeps the exact line supplied by a dated picture. The hills rise from 0 at the shore to their full height 300 m inland.

**7. Whatever a recipe tells of comes first.** A picture that shows any of a described ground has no made one. Where no kind of ground suits a place, no page is made, and the picture of the globe shows through.

**8. The cook writes one page with the rules of a globe,** and refuses one of more than 32 KiB. For the Earth it takes 2.6 KB. A thing's page of facts names it. So the whole ground of the Earth costs a visitor that one page and the climate.

**9. In winter it is white wherever the globe over it is.** No page has another name for that ([D-0263](0263-winter-on-made-ground.md)).

## Why

- The ground of the Earth at 27 kinds, in tiles of ten levels and at every date, would be far too much to store. Rules take almost nothing, and the owner asked for rules ("we author the laws once, and the universe emerges from their application", R46).
- A name that says what a page is made from makes the promise testable: the same place at the same date gives the same ground from 2025, from 1200, and from a fresh start. `tests/run/made-ground.test.ts` goes many ways to one view and compares the plans.
- Had the date stood in the name, the ground would have been made anew in every picture while time runs.
- A single level of covers for all widths would be coarse from close by, or far too much to draw from afar.

## What it gives up

- Typical ground bears no mark yet that says so. [look.md](../look.md), "The four marks", asks for broken lines and paler washes. Until that is built, a visitor cannot tell it from described ground by the picture. The notice "pointed at" does not say it either.
- A picture that shows the rim of a described ground shows the ball beyond that rim, and no made ground.
- The heights change at once where one level goes over into the next. On steep ground that moves what lies there by up to 0.4 of a pixel.
- Between some 200 km and 12 km wide, a place without a finer map shows only the picture of the globe.
- What a map shows between two of its pixels is made up, and so are all bends of a coast.
- On dates with many plates in sight, such as 300 million years ago, a plan takes several times as long as today. No laptop has measured it.
- Every plan works out twice what is made: once to find where the middle of the picture lies on the land ([D-0227](0227-a-picture-is-told-from-its-ground.md)), and once for all that the picture shows. On a machine in the cloud that adds a millisecond.
- Crowds are laid by sort and climate alone. No stream, no slope and no path moves a tree.
- The rivers that the globe draws are not on made ground.

## What it changes

`contract/made.ts` and `contract/pages.ts`. `kit/templates/typical/` makes the pages. `engine/brain/made-here.ts` and `made-ground.ts` say which of them a picture needs, and `engine/load/fetcher/making.ts` makes them. `cook/outside/typical.ts` writes the rules. [Design](../design.md), "The middle of the zoom". [Limits](../limits.md), "The page with the rules for the ground of a globe".

## How it is tested

- `tests/kit/made/` holds hills, patches, coasts, covers and crowds against slow and plain answers: each kind has as much of the ground as its share says, two tiles have the same cover along the edge between them, and no line is drawn along that edge.
- `tests/run/made-ground.test.ts` holds the way from a view to the names of its pages, in the first tiny world with rules of its own: made ground is there from the width where ground rises, a described one always comes first, every way to a view gives the same plan, and the ground travels with its plate.
- `tests/run/made-under-a-picture.test.ts` lays a picture over that world, with a shelf that fell dry, a sea that froze, a lake that is gone and a bay that the sea took. On each date the made ground has the surface that the picture tells of.
- `tests/contract/made.test.ts` holds the names.
- `tests/draw/made-ground.chip.test.ts` draws a finer level that is halfway in. No place has a colour that lies outside of the two that it has before and after.

They belong to gates 3, 4 and 7.
