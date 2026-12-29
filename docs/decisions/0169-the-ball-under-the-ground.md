# D-0169: The ball under the ground close by

- Date: 28 December 2026
- Status: accepted. Its numbers come from the owner's MacBook Pro, which is no measure laptop
- Decided by: the agent that watches where Omnia is slow
- Raised by: a ride through the real New York, in which the surfaces took 1.8 to 2.5 ms of the chip at every width below 10 km. Later the same day the way between 11 and 6 km took 9 ms, since a ground goes over into its ball there ([D-0206](0206-a-ground-goes-over-into-its-ball.md))

## Decision

**A ball that fills the picture, and has ground close by on it, is drawn as a net.** The net has 48 by 32 flat squares over the whole picture. Its corners know how deep the ball lies there, and between them the chip works it out. Everything close by is drawn first, so the chip leaves out each pixel of the ball that something hides.

**Every other ball tells the depth of each pixel by itself,** as before. Its outline may show, and near that a net would be too coarse.

**Under a cover the ball is worked out only where it shows.** That is while the cover does not count in full yet ([D-0208](0208-the-streets-come-out-after-the-houses.md)), while some of it is late ([D-0039](0039-what-comes-late-rises-from-the-ground.md)), and along the soft rim of the ground. Inside the rim the cover hides it, and past the rim there is no ground that would ask.

**While something moves, the ball under a cover has a quarter of the pixels.** It is worked out at half the width and half the height, and laid under the cover between its pixels. What stands on the ground, its streets, its ink and its shadows keep all of theirs. A view that has come to rest is drawn anew with all pixels of the ball as well.

**Of the cover only that part is drawn which the picture reads.** Its pictures are 1.25 times as large as the picture itself, because high land is seen further up than its cover lies. Which part of them is read follows from the lowest and the highest place of the ground that is shown ([D-0254](0254-the-cover-lies-where-the-shown-ground-is.md)), from the lean of the eye, and from the tallest building while the town or anything in it comes up. Over New York at a width of 3 km it is 3 parts in 100.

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

The cover and the ball under it, measured in the same way on the join of 28 December 2026, while the picture moves:

| Width | Before | Now |
|---|---|---|
| 11 km | 8.7 | 7.1 |
| 9.5 km | not measured | 7.6 |
| 8 km | 9.0 | 8.1 |
| 6 km | 9.1 | 6.6 |
| 3 km | 6.5 | 6.0 |
| 1 km | 5.4 | 5.1 |
| 300 m | 4.5 | 4.2 |

At 8 km the ground was on its way up in that join. There the ball shows through all of it, so only the part past the picture is saved.

At 5 km one picture took 8.4 ms at 120 a second, and 2.2 of those went into the ball under the cover. So that part gives way while the view moves. What it takes at half size has not been measured yet.

**What was tried and left out.** The ball could be worked out only under the pixels where some street or park lies. That saves 0.7 ms of 8.0 at 8 km. But whoever looks for a shore reads the pixels beside its own as well. Where the ball was missing there, a line of ink ran through open water.

## What it gives up

While the view moves between 12 and 4 km, the ground between the houses is a little softer than it could be. In the made-up town no more than 2 pixels in 100 differ by more than 40 steps of 255, and the whole picture is lighter by no more than 0.6 of a step. At ten places of that town it was 0.26 to 0.51, at 8 and 9 km. The three pictures that it needs take up to 12 MiB of the chip.

Two more shaders for the ball, which are built behind the pictures together with all that draws the ground close by.

## What it changes

In the code: `engine/stages/surface`, and `fillsPicture` in `engine/plan/near.ts`. For the cover, `between` on the lands of a plan, `coverShown` in `engine/plan/land.ts`, `engine/stages/ground/cover.ts`, and `is_ball_in` in `kit/shaders/kept.wgsl`. No page of the design says how deep a ball is told, or how far the cover is drawn.

## How it is tested

- `tests/plan/near.test.ts`: whether a ball fills a picture is held against the ways that pixels all over it look.
- `tests/draw/rising.chip.test.ts` and `trees.chip.test.ts` draw a town on such a ball. Where the ground has just begun to rise, the picture is the same as without it, to 3 steps of 255.
- `tests/brain/land.test.ts`: whatever covers a place that a picture shows lies in the part that is drawn, in both tiny worlds, with towers and without.
- `tests/draw/rising.chip.test.ts` draws that town at four widths once more with all of the cover, and no pixel differs. Twenty pictures of two made-up towns, from 12 km to 40 m, were held against those of the engine before, and no pixel differed either.
- `tests/draw/rising.chip.test.ts` holds a view that moves against the same view at rest.
- It belongs to gate 16.
