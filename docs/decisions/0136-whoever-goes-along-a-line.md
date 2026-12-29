# D-0136: Whoever goes along a line

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: a picture of Lower Manhattan 900 m high has 3,484 rows of cars, boats, lamps and people on its pages. That is a draw for each page and each sort, 130 of them, most of it for things that lie outside the picture

## Decision

**The chip finds who is in the picture.** Before anything is drawn, one short pass goes through all rows of the pages of a picture, eight things to a row. For each thing it works out from the date whether it is there, where it is and which way it faces. Those that lie in the picture come into a list, each sort by itself. Then one draw takes all of a sort, and one more takes the foam behind the boats of that sort. The engine is told nothing of what was found, so nothing waits.

**A place on a line is a share of a day in whole numbers.** The share that is gone of a day, and the rounds that somebody goes in a day, are multiplied as whole numbers of 32 bits, which go round as the line does. So a place is exact at every hour, and midnight makes no jump.

**Chance follows from the number of the thing.** Its paint, what sort of car it is, and how far it lies before or behind its even place come from a number for chance that belongs to its file and to its place in the file. It is the same on every page and at every date.

**A long line lies on the pages in stretches that say how they join.** A stretch tells where it begins and how long it is, in steps of 1/16 m, so that one ends exactly where the next begins. Where the line bends there, it also tells the corners past both its ends, as far as something on it still shows. So a ferry turns evenly from one stretch into the next, and its foam does not break off.

**Whoever goes along a line turns as if it had two axles**, one 0.3 of its length before its middle and one as far behind it. A person's legs and arms swing with the way that the person has gone.

**There are three shapes of everything.** From 48 pixels on something is drawn as close by, from 9 pixels on as it stands in a street, and below that with its simplest shape, which has some 10 flat faces. The smallest throw no shadow, because it would be lost.

**Foam lies where the boat has been.** It is a sheet along the way that the boat came, up to 4.6 of its lengths long, with a streak behind the stern and two arms from the bow. Its patches lie still on the water while the boat goes on. A pixel of it is foam or water, and never half of each, because every pixel of the picture that all stages fill holds one surface.

**A street empties as time races.** Something is no longer drawn by itself where it crosses the whole picture within half a second of watching. The same holds where more than 18 to 30 of its file pass one place in a second, because then they seem to stand still or to go backwards. They leave one after the other, and not all at once. These are the numbers of "Fast time" in [limits.md](../limits.md).

**There is room for 8,192 rows in one picture**, for 65,536 things. The most seen so far is 3,484. Where a place has more, the smallest things are left out. A crowd can be one of 64 sorts ([D-0255](0255-the-plants-of-every-place-and-age.md)).

## Why

**One list in place of many draws.** What lies outside the picture costs a few sums and no more. The number of draws no longer grows with the number of pages. In the picture of Lower Manhattan 900 m high there are now 14 draws in place of 130, and 0.43 million corners in place of 3.9 million. In one that is 45 m high the corners go from 3.5 million to 39,000. The pass and the simpler shapes from afar do this together.

**No places on the pages and none from the engine.** While a date moves, the engine tells the chip the moment and which rows are in the picture, which is 4 bytes for each row. That is 15 KB for the most seen so far. It never works out a place itself. Whoever opens a link sees the same cabs at the same corners.

## What it gives up

- Two things on lines that cross go through each other. Barges on lines that cross do as well.
- At speed the design promises the paths of a crowd, such as the threads of light that cars draw by night. For now the street is only empty.
- By night there are as many people and cars as by day.
- The lamps of a street shine, and throw no pool of light on what stands under them.
- A bus among the cabs turns like a cab, because the sort has one length.

## What it changes

`engine/stages/ground/who.ts` with `who.wgsl` finds them, `files.ts` draws them, `foam.wgsl` draws the foam, and `trees.ts` holds what draws the trees. `cook/ground/ways.ts` cuts lines into stretches. `kit/templates/crowd` has the shapes in `boats.ts`, `cars.ts` and `people.ts`, and the form of a stretch in `packed.ts`. `kit/shaders/ways.wgsl` and `kit/shaders/files.wgsl` read them on the chip. "Close-by ground" in [design.md](../design.md) and "What a picture of the ground holds by the many" in [limits.md](../limits.md) say it too.

It builds on [D-0135](0135-what-is-there-by-the-many.md), and changes the bytes of a stretch.

## How it is tested

- `tests/draw/who.chip.test.ts` runs the pass on the software chip, for lines by chance, at the first and at the last nanosecond of a day and between. Everybody whom it finds is where the oracle in `tests/oracles/goers.ts` has them. Nobody who is in the picture is missing, and nobody far outside it is listed. As time runs faster the street empties one by one.
- `tests/draw/traffic.chip.test.ts` looks straight down on a street and on a river. The carts cover the places that the oracle names, their shadows lie beside them, the same moment gives the same picture to the last byte, and foam lies where the ferry has just been.
- `tests/kit/crowd/models.test.ts` reads the shapes back: the corners of every face lie on one plane, none is an underside, and each shape has the size that its sort is told with.
- `tests/cook/crowds.test.ts` follows every line of the tiny worlds from stretch to stretch, without a gap or an overlap, and with its corners past both ends.
