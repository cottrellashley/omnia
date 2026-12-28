# D-0071: The globe stays as quick as on the day it was liked

- Date: 28 December 2026
- Status: accepted. The owner tried the globe on a MacBook Pro and wrote "It's very nice and smooth"
- Decided by: the agent that built change 0012
- Raised by: the owner's words on that day. More will be drawn on the globe from now on, and each addition takes time

## Decision

**A picture of the globe takes a chip no more work than on 28 December 2026.** A test holds three pictures to that: the whole globe, a globe that fills the picture, and its ground from 1,300 km.

**The test weighs work, and not time.** It draws each picture on the software chip, and next to it a plain pass whose work never changes. That pass is made of the same sorts of work as a globe was on that day: storms that turn a place, readings of a brick, steps through air, and whole numbers. How many times the plain pass a picture takes is its weight. The weights of that day are the marks, in `tests/draw/marks.json`. The test fails when a picture weighs more than 1.25 times its mark.

**The sky behind the globe has a mark of its own.** There was none on that day, so the three pictures are weighed without it, and a fourth is the whole globe before its stars ([D-0121](0121-how-deep-space-is-drawn.md)).

**The shader holds the looks of that globe, and no others.** A software chip works out every look that it is given at every pixel, and a real one only the look that it needs. Three looks that this globe does not have made its pictures up to 30 in 100 heavier on the software chip. On the MacBook Pro they took as long as before.

**A mark goes down whenever a picture gets cheaper.** It goes up only with a decision note that says what the work buys, and what it does to the numbers below.

## Why

**No machine that runs the tests has a graphics chip.** So none can say how many milliseconds a picture takes. But the shaders do the same work everywhere, and how the pictures compare with each other was nearly the same on both:

| The work of | Software chip | MacBook Pro |
|---|---|---|
| A globe that fills the picture, against the whole globe | 2.3 times | 2.3 times |
| Its ground from 1,300 km, against the whole globe | 1.7 times | 1.9 times |

**Two machines nearly agree on the weights.** The marks are close to the upper ones.

| | Intel, 2.3 GHz, three readings | Intel Xeon 6973P at GitHub |
|---|---|---|
| The whole globe | 2.1 to 2.3 | 2.1 |
| A globe that fills the picture | 5.1 to 5.6 | 4.8 |
| Its ground from 1,300 km | 3.9 to 4.1 | 3.4 |

A first plain pass was made of readings and roots alone. With that one, two machines were a quarter apart.

**What was read on the owner's MacBook Pro on that day.** It has an M4 Pro, which is much quicker than the two measure laptops. So these numbers are evidence, and measure no limit. The chip was kept busy with one picture after another, of 1953 x 1529 pixels inside and 2284 x 1788 on the screen, in the first tiny world by day.

| Width of the view | Tiles | Mean | 95% of the readings are below |
|---|---|---|---|
| 15,500 km, the whole globe | 33 | 2.2 ms | 2.3 ms |
| 9,000 km | 47 | 4.4 ms | 4.5 ms |
| 3,700 km, a globe that fills the picture | 19 | 5.1 ms | 5.2 ms |
| 1,300 km | 4 | 4.2 ms | 4.3 ms |
| 600 km | 3 | 4.2 ms | 4.3 ms |

A picture has 16.7 ms at 60 a second. Reading twice gave the same numbers within 1 in 100.

**Each part was then taken out by itself,** to see what it costs. Of the 5.1 ms at 3,700 km, 1.4 go into four lists that every pixel keeps of the layers over it, 1.1 into the air, 1.1 into the pattern of the land and 1.1 into the clouds. The light takes less than 0.1. Those first four are where to save.

## What it gives up

- The test sees a picture that got a quarter dearer, and not one that got a twentieth dearer. The marks stay where they are, so small additions add up until it does.
- A software chip does not show what a real one is slow at for other reasons, such as moving many bytes. Only the run on the laptops shows that, and gate 16 still rests on it.
- It weighs the work of the chip. The work of the engine's own thread is held by `tests/brain/speed.test.ts`.

## What it changes

`tests/draw/cost.chip.test.ts` and what it stands on, in `tests/draw`. No limit and no gate changes.

## How it is tested

It is a test itself. It stands in front of gate 16, "It is on time", and does not take its place.
