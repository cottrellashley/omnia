# D-0114: Which thing leads down into matter

- Date: 28 December 2026
- Status: accepted. The widths are proposals, tried in stills, and no laptop has measured any of it. Since [D-0211](0211-what-lies-under-the-middle.md) a place on the ground leads down as well, and since [D-0260](0260-a-ball-leads-down-everywhere.md) every place on a ball
- Decided by: the agent building change 0016
- Raised by: [change 0016](../changes/0016-into-matter.md), when the Specimen stage was joined to the engine

## Decision

**What the picture is about leads down.** The way goes from the place of that thing into what its record says it is made of, in the state that the record gives. [D-0112](0112-the-way-into-a-specimen.md) says what is seen on it.

**A click changes nothing that is seen.** What was chosen before still leads down, until half of it has worn off. From there on it is what the click has chosen. So there are never two ways down at once, and each comes and goes by the width alone.

**The turn of a sample belongs to the thing that leads down.** Once another one does, that turn is forgotten, and its own sample is seen from a side of its own.

**A sample stays in the picture or goes.** From 0.6 of the way to the edge on it fades, and at the edge it is gone. Else a hand that moves the ground would leave the wall dark round a block that nobody sees.

**Once the sample stands alone, nothing else is drawn or asked for.** Ground, marks, orbits and lamps are left out of the plan. A hand then turns the sample and moves nothing. It is seen from 45 degrees at most, because from straight above nobody sees how thick it is.

**The ink goes on the way,** between 36 and 8 reaches of the first sample. For the brick that is from 45 to 10 cm, as [look.md](../look.md) has it.

**What comes over the line, and when.**

- The page of the material comes as soon as the picture is less than 45 times as wide as the thing is large. For a thing without a size it comes from any width.
- The pages of the samples that a picture shows come with it, and those of the steps before and after them come ahead.
- While the inner one of two samples is missing, the outer one shows as if the way ended there. While the first one is missing, the ground stays as it is.

**The memory of the page has room for 8 samples.** They take 4 MiB at most, and the pages of the directory have 36 MiB from now on instead of 40. It was 16 samples until [D-0119](0119-a-sample-is-drawn-with-no-more-than-it-has.md).

**What draws samples is built late.** It takes longer to build than all else, and few pictures come to a sample. So it is begun once all else is built, or when the first page of a sample is held if that is sooner ([D-0166](0166-the-first-picture-waits-for-a-globe-alone.md)). Until it is ready the picture stands without the sample and says that it is still coarse, and then it is drawn anew. Each sample then has shaders of its own, which are built when its page comes ([D-0119](0119-a-sample-is-drawn-with-no-more-than-it-has.md)). Its passes count as one where a picture is timed, by the name "samples of matter".

## Why

- The view holds no memory of how somebody came to it. So whatever leads down has to follow from the view alone, with what a click has left over in it.
- Two samples at once would need two pictures of light, and nobody could say which of them a hand turns.

## What it gives up

- **A ball does not lead down from its middle.** What its ground is made of is not the same everywhere. So whatever lies under the middle of the picture leads down: something on a piece of ground ([D-0211](0211-what-lies-under-the-middle.md)), and else what a map of the ball shows there, or the ball itself ([D-0260](0260-a-ball-leads-down-everywhere.md)).
- A link right into a sample shows the ground first, until the stage is built. The software chip takes some seconds for that. No laptop has been timed.
- A click on something that lies in the thing whose sample shows lets go of that sample at once. That is rare, because a sample hides whatever else could be clicked.

## What it changes

[design.md](../design.md): "Into matter, and why the zoom never ends" and "The fixed room". [D-0163](0163-each-map-has-its-own-pages.md): the 40 MiB. `engine/brain/within.ts`, `engine/brain/hand.ts`, `engine/brain/moves.ts`, `engine/gpu/passes.ts`, `engine/draw/draw.ts`, `engine/run/held.ts`, `engine/run/screen.ts` and `engine/run/wire.ts`.

## How it is tested

- `tests/brain/within.test.ts`: which sample shows at which width, where it lies and in which light, what a click, a hand and a missing page do to it.
- `tests/run/matter.test.ts`: on a line of 30 Mbit/s and 60 ms the sample is here before it shows, however fast somebody zooms. The stage is asked for once a sample is held, and the picture is drawn anew when it is built.
- `tests/draw/matter.chip.test.ts`: the engine itself draws the way from a ground into the brick, and nothing jumps.
- `tests/run/held.test.ts` and `tests/gpu/passes.test.ts`: the room, and the passes that count as one.
- They belong to gates 3 and 4.
