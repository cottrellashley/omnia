# D-0105: A building lies on a page as its facts, with what the one angle sees of it

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015
- Raised by: the owner, who wants the world stored as compact facts and laws, and everything that can be seen made out of them

## Decision

**A building is a stay with a shape of its own** ([D-0130](0130-what-stands-on-the-ground.md)). So it goes through the same pages as everything else that stands somewhere for some years. The page knows its exact start and end, its place, its size and how sure it is.

**Its shape is its facts, and no picture.** The bytes hold its plan, its height, its roof, how high a floor is and how wide a bay, with one number for chance. After that comes what only the cook can find out: which of its sides the one angle ever sees, and how much of the sky falls on each. `kit/templates/building/packed.ts` is the one place that knows the form.

**The visitor's machine makes the faces out of that,** with the same program as the cook. No page holds a wall, a window or a brick.

**Its five free bytes say how it is dressed:** the colour of its walls and of its roof in two bytes each, and in the last one the sort of both. The sorts are lists in `kit/looks/walls.ts` and `kit/looks/roofs.ts`. A style names one from each. A name that is not on the list gets the usual one.

**Buildings are made in squares of 500 m, by a step that is remembered.** Any processor makes any square: it takes the recipes of the buildings there and of all that is near, makes the solids, and finds what the one angle sees of them (`cook/ground/raise.ts`). A new colour makes nothing again. A new height or a new year makes its own square again, and those near it. What is near a square goes by a box round each building that is never too small (`plots.ts`), so nobody has to make a building in order to know who needs it.

**The cook and its proof share one memory.** What was made for the pages is there for the proof, and nothing is made twice.

## Why

125,711 real buildings take 5.7 MB on 653 pages, over the line. That is 45 bytes for each, with its place, its years and its colours. The faces made out of them would take 9 for each building at 32 bytes, so 35 MB. The directory for all of them takes 91 KB on 70 pages.

On the machine that runs the agents, with four cores, it took 104 s to find what the one angle sees of the whole city, and 9 s for all the rest. No laptop has measured what it takes to make the faces of a page.

Another part of the project looks for a still smaller form of a building. Only `packed.ts` and `standsOn` would change then.

## What it gives up

- A visitor's machine has to make the faces of each page that comes in. A worker does it, so no picture waits.
- One building has one colour for all its walls, and one for its roof.

## What it changes

`cook/ground/buildings.ts`, `cook/lives/stands.ts`, `kit/looks/roofs.ts` and `kit/templates/building/dress.ts` are new. `Carried` in `cook/lives/standing.ts` can make its shapes later. `cook/work/steps.ts` has a new step. "Buildings" in [design.md](../design.md) says it too.

## How it is tested

`tests/cook/buildings.test.ts` cooks both tiny worlds and opens their pages as the engine does. Each building of the recipe comes back once, at its place, turned as it was, with its years, its size, its colours and its solid. What is seen of it is the same as when the whole town is looked at in one go. A second cook looks at nothing again.
