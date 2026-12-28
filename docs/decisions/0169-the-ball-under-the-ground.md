# D-0169: The ball under the ground close by

- Date: 28 December 2026
- Status: accepted. Its numbers come from the owner's MacBook Pro, which is no measure laptop
- Decided by: the agent that watches where Omnia is slow
- Raised by: a ride through the real New York, in which the surfaces took 1.8 to 2.5 ms of the chip at every width below 10 km

## Decision

**A ball that fills the picture, and has ground close by on it, is drawn as a net.** The net has 48 by 32 flat squares over the whole picture. Its corners know how deep the ball lies there, and between them the chip works it out. Everything close by is drawn first, so the chip leaves out each pixel of the ball that something hides.

**Every other ball tells the depth of each pixel by itself,** as before. Its outline may show, and near that a net would be too coarse.

## Why

The shader of a ball tells the depth of each pixel that it draws. A chip cannot know beforehand what comes out, so it has to work out the whole pixel before it can see that a house stands in front. In a town nearly every pixel of the ball was worked out for nothing: its maps, its pictures from above, its water and its air.

A square of the net is flat, and the ball is not. The ground close by comes in at a width of 12 km. There the two are less than a centimetre apart, where a pixel is 7 m.

On the owner's MacBook Pro (M4 Pro, a picture of 3,024 x 1,720 pixels), drawn again and again over New York, in ms for one picture:

| Width | Before | Now |
|---|---|---|
| 9 km | 8.6 | 7.3 |
| 5 km | 7.1 | 5.9 |
| 2 km | 7.0 | 5.4 |
| 1 km | 6.3 | 5.0 |
| 100 m | 5.0 | 4.2 |

## What it gives up

Two more shaders for the ball, which are built behind the pictures together with all that draws the ground close by.

## What it changes

In the code: `engine/stages/surface`, and `fillsPicture` in `engine/plan/near.ts`. No page of the design says how deep a ball is told.

## How it is tested

- `tests/plan/near.test.ts`: whether a ball fills a picture is held against the ways that pixels all over it look.
- `tests/draw/rising.chip.test.ts` and `trees.chip.test.ts` draw a town on such a ball. Where the ground has just begun to rise, the picture is the same as without it, to 3 steps of 255.
- It belongs to gate 16.
