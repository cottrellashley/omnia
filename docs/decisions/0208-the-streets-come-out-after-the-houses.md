# D-0208: The streets of a ground come out after its houses

- Date: 28 December 2026
- Status: accepted. The two widths and the small share are proposals, and no laptop has measured them
- Decided by: the agent that builds change 0020
- Raised by: pictures of New York on the public page, 8 to 5 km wide. The ground lay bare and beige between a few large blocks. A little further out, the picture from above had been full of houses

## Decision

**What covers a ground has a share of its own.** Its streets, its parks and its colours count for nothing over the look of the ball at a width of 8 km, for all at 4 km, and softly in between. Its hills and its houses rise before that, from 12 to 6 km ([D-0204](0204-the-ground-rises-out-of-the-picture.md)).

**Until then the picture from above lies between the houses.** It lies on the hills as they rise, and takes the shadows of the houses.

**A little of the cover counts from the start.** It is a 32nd at most, and nobody sees it. The cover says which pixel is land and which is the ball, so some of it has to be there.

**The land is lit as the ball is until its cover counts in full.** A roof is lit so until it has risen, as before.

## Why

- A picture names no more than 192 pages of what stands on the ground ([D-0191](0191-houses-come-out-from-the-middle.md)). In the middle of a picture of New York that leaves out everything under 52 m at a width of 8 km, under 47 m at 6.5 km and under 30 m at 5 km. A street map without its houses is bare.
- The picture from above shows each of those houses by its colour. Round New York one of its pixels is 9.5 m, which is as fine as the screen at a width of about 7 km. So it holds until the streets come, and is a little soft after that.
- Stills over SoHo, at 8, 6.5 and 5 km, are as full of houses as the one at 10 km.

## What it gives up

- Between 8 and 4 km a street shows twice, each time in part, wherever the picture from above does not agree with the map. In the stills of New York no street does.
- Between 6 and 4 km the ground of the ball is now worked out once more under the cover, and closer by for as long as a page of it is late ([D-0039](0039-what-comes-late-rises-from-the-ground.md)). That costs time on the chip, and nobody has measured how much.
- From 12 to 8 km a picture loads and draws streets that nobody sees. They lie on the pages of the houses, and would have to have pages of their own.
- A ground whose ball has only a coarse picture from above looks coarse for longer.

## What it changes

`limits/limits.json` and [limits.md](../limits.md) hold the two widths. In [design.md](../design.md), "One surface, from orbit to a street" says how the ground close by begins. [D-0204](0204-the-ground-rises-out-of-the-picture.md) had one share for all of it. In the code: `coveredAt` in `engine/brain/widths.ts`, `covered` on the lands of a plan, and the stages Ground and Surface.

## How it is tested

- `tests/brain/risen.test.ts`: the share for a width. It never comes before the hills and the houses, and never jumps.
- `tests/draw/rising.chip.test.ts`: on the software chip, a town at 8 km differs from the same town on the picture from above by less than a quarter of what its cover would change. The end of the change has no step.
- It belongs to gates 4 and 14.
