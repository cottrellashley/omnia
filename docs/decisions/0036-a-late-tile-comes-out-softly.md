# D-0036: A tile that was not here in time comes out softly

- Date: 28 December 2026
- Status: accepted for how it works. The time that it takes is a proposal
- Decided by: the agent that built change 0013
- Raised by: the first proof of the real Earth. Its coasts jumped by up to 1.5 pixels whenever tiles came late

## Decision

**A tile that a picture has had to do without comes out over what was drawn in its place, evenly, in half a second.** What stood there is the same tile at another level in time, a coarser tile, or the coarse look. The two are read side by side, and what is drawn goes from the one to the other. So a coast sharpens, and doesn't leap. The same holds for the picture of the land from above, whose tiles go over from their nearest coarser ones, and for a body that has no such picture yet.

**It begins 0.1 s after the page is here, together with whatever has come by then.** Pages come in bursts, the coarsest first. So nearly always the finest is there by the time that anything begins, and the picture goes to it in one change.

**One change follows on another.** As soon as something better is here than what is drawn, the best of all that is here comes out over it. What comes in the meantime waits until that is done. So the picture never leaps and never goes back, in whatever order the pages come.

**A tile that comes before any picture asks for it is not late.** It was there all along, and is drawn at once. So whatever is loaded ahead holds nothing up.

**Each of the two levels of a picture is drawn from the best that is held in its place.** Until now, where the tile over another was missing, that other one counted for all. So a level that had only just come in showed in full at once, if its own tiles came before the coarser ones.

**Nobody remembers what was drawn before.** The room of the engine notes when each late tile came. The brain works out from that alone what is drawn now, so a plan still follows from the view and from what is held. The notes go as soon as nothing is coming out any more, and after 4 s in any case.

**A picture in which something is still coming out is not settled.** It is drawn anew each time, though nobody does anything. The settled picture after it is the same as before this note, to the last number.

On the chip a tile now has a list of up to four parts: a grid, the one that it goes over into in time, and how much that part counts. What the parts leave open the coarse look counts for. A globe whose coarse looks are not here either comes out of its plain grey disc in the same way.

## Why

| On the real Earth, all tiles late at once | The most that anything jumps from one picture to the next, by the measure of [D-0034](0034-how-a-crossing-is-proved.md) |
|---|---|
| All at once, as until now | 4.3 pixels |
| Over 0.4 s | 0.28 pixel |
| Over 0.5 s | 0.23 pixel |

Gate 4 allows 0.25 pixel. What moves the most is a bright desert that comes out of a dark sea.

- Where nothing of the land's picture was there before, water is all that shows. From there the colours go over by their square roots, because an eye tells dark tones apart more finely than bright ones. The slopes of the land come slowly at first. When they came evenly, the glitter of the sun beside a coast leapt by 0.6 pixel in the first step.
- Distances are mixed, and not colours. So a coast is one sharp line all the way, while two pictures that fade over each other would show two.
- Without the wait of 0.1 s a burst became two changes, one after the other. A new place then settled after 1.07 s, where the tests of the engine ask for 1 s.
- Zooming in fast over a slow line, nearly every tile is late. That is when a visitor looks at the ground the most.

## What it gives up

- A late tile is as sharp as it gets 0.6 s later than it could be, and 1.1 s where something else had only just begun to come out. A picture settles that much later.
- While a tile comes out, two to four grids are read for each of its pixels, and not one or two.
- A plan takes longer while everything in it is coming out: 1.8 ms in place of 1.0 ms for 95 of 100 pictures, on a machine in the cloud. On a laptop it is not measured.
- Where the directory says that a tile holds no outline at all, that still counts at once. There is no page that could be late, and no coast near.
- Two things that come late still come at once: the heights of the ground, and a coarse look over a ball that no tile covers. What stands on the ground rises from it ([D-0039](0039-what-comes-late-rises-from-the-ground.md)).
- Where the look of a ball has another colour than its picture, each step is larger. The ice of Pluto, Triton and Charon is white, and their pictures are tan and grey. Their steps come to 0.92, 0.74 and 0.60 pixel. The Earth has 0.29, the Moon 0.27 and Mercury 0.25.

## What it changes

`Known.late` and `TileSeen.meanwhile` in `engine/plan`, `engine/brain/coming.ts`, the room and the wire in `engine/run`, and the Surface stage. [design.md](../design.md): "One surface, from orbit to a street". [limits.md](../limits.md): the 0.1 s and the 0.5 s. `tools/prove` films the whole of the coming out, and no longer holds the late picture against the finished one.

## How it is tested

- `tests/brain/coming.test.ts`: 400 tiles whose pages come at random times and in any order. From one picture to the next no more changes than one step of the way, nothing goes back, and in the end the finest counts for all. A burst is one change.
- `tests/run/late.test.ts`: the whole engine over a line on which each page comes in its own time, while the view goes in or out and once it stands.
- `tests/run/faults.test.ts`: whatever goes wrong with the line, each plan follows from what is held and from when it came.
- `tests/prove/prove.chip.test.ts` on the software chip, for gate 4.
