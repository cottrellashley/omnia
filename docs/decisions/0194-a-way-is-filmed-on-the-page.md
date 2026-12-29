# D-0194: A way through Omnia is filmed on the page itself

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that watches how the scales join
- Raised by: the owner's words "One agent must always be analysing and looking at how each SCALE integrates into each other smoothly and theme wise" ([R63](../requirements.md))

## Decision

**One command draws a way on the page as a visitor has it, picture by picture:** `npm run film`. The way is a zoom between two widths, or time that runs. It keeps the pictures, lays them side by side, and names each place where one does not go over evenly into the next.

**A step is told as a difference of light.** The zoom is taken out of each pair of neighbours first, so what is left has changed in another way. A step is the mean of that over the picture, in steps of 255.

**A step is uneven where it is at least twice as large as the larger one beside it.** A step under 1.5 is never named.

**A picture counts once the engine has said that it is whole,** and has said so for the very view that was asked for. The page knows nothing of being filmed.

**On the software chip the screen waits for the film while time runs.** That chip may take a second for a picture, and by the clock on the wall most of the way would go by unseen. So the engine is shown a screen that brings its next picture only when the film asks for it, 20 of them for each second of the film. No tenth of a second is left out then, however slow the machine is. In a real Chrome time runs by the clock, as it does for a visitor.

**What is found stands in [handovers.md](../handovers.md),** one line for each place where one scale or one moment gives way to the next.

## Why

- `npm run prove` holds both sides of a crossing against each other, one body at a time, and finds a quarter of a pixel ([D-0034](0034-how-a-crossing-is-proved.md)). It knows the crossings that somebody has written down. A visitor goes through all of them one after the other, with the real recipes, the light, the ink and the theme on top. The jumps that were found this way were all between things that no proof holds against each other.
- An evenly large step is no fault. The city rises out of its picture with steps of 7, and that is right. So a mark for the size of a step would name the wrong places. Only what stands out from its neighbours is a jump.
- A number never says whether something is beautiful, and three pictures side by side say it at once. So the sheets count as much as the list.

## What it gives up

- It is no gate, and stops no build. The steps depend on how many pictures there are to a doubling and on the window.
- Turning the view and dragging it are not filmed. Neither is a flight.
- A change that is spread over three or more pictures is not named, however large it is. That was so with the theme that ended too quickly in front of a wall. One finds it by reading the steps, and by looking.

## What it changes

`tools/film`, a new folder. `tools/browser` can open the machine's own Chrome besides the pinned one, as `tools/ride` did, and both use that. [plan.md](../plan.md): the table of folders. [CONTRIBUTING.md](../../CONTRIBUTING.md): the command.

## How it is tested

`tests/film/jumps.test.ts` has films with jumps at known places, and even ones. `tests/film/film.chip.test.ts` films a tiny world on the software chip. Each view of the way has its own picture, a nearer one is brighter, and time that runs leaves one picture a second. On a screen that waits, a film of time has a look at each tenth of a second.
