# D-0204: The ground close by rises out of the picture from above

- Date: 28 December 2026
- Status: accepted. The two widths are proposals, and no laptop has measured them. What covers the ground comes out later, by a share of its own ([D-0208](0208-the-streets-come-out-after-the-houses.md))
- Decided by: the agents that draw the near ground and the way down to it
- Raised by: the join of the two halves. From above, a town is a picture of its ground ([D-0172](0172-the-ground-as-seen-from-above.md)). Close by, it is streets, hills and buildings drawn from their own lines ([D-0200](0200-the-cover-as-lines.md)). Nothing said how the one turns into the other

## Decision

**One share says how far the ground has risen.** It follows from the width alone: 0 at 12 km along the shorter side of the picture, 1 at 6 km, and softly in between. It goes by metres and not by radii, because a house is as large on every body.

**All that stands goes by that share, and what covers the ground follows it.**

- **What covers the ground** lies over the look of the ball like a sheet that turns opaque: colours, gloss, and how the look says that the ground leans. That begins at 8 km ([D-0208](0208-the-streets-come-out-after-the-houses.md)). Where nothing covers it, the ball itself shows, just as it does later.
- **Hills and buildings** have that share of their height. A building begins flat, in the colours of the ground under it, and takes on its own as it rises.
- **Lines of ink and shadows** come with them.

**At a share of 0 nothing of the ground close by is drawn or asked for.** So a wider picture costs what the globe costs.

**What is still rising is lit as the ball is.** The land says so to the pass of light. So the first picture with land in it shows the same light as the last one without.

## Why

- Two pictures laid half over each other show each street twice wherever the two do not agree. Here the ground stays one surface at every width, and only what lies on it changes.
- On the software chip, one view was drawn with and without the ground close by, just inside 12 km. No pixel differs by more than 2 of 255 steps. At 6 km the end of the rise and the risen town differ by more than 3 steps in 4 of 10,000 pixels. Before that, houses flickered there in stripes, because they were shaded as if they leaned like the ground of the ball does.
- Over real New York the widths are those at which the satellite picture runs out of detail, and towers reach three pixels.

## What it gives up

- Whatever stands on the ground shows in no picture that is wider than 12 km. A town is its ground there, and the picture from above has to tell its houses by their colour.
- What the look of a ball gives by itself, such as glowing lava, is not laid under the cover. It is gone as soon as land covers it.
- Up to 4 km the ground of the ball is worked out once more under the cover, and closer by wherever the rim of the ground is in the picture ([D-0206](0206-a-ground-goes-over-into-its-ball.md)). That costs time on the chip, and nobody has measured how much.
- Hills are told lower than they are until 6 km.

## What it changes

`limits/limits.json` and [limits.md](../limits.md) hold the two widths. In [design.md](../design.md), "One surface, from orbit to a street" says how the one turns into the other. In the code: `risenAt` in `engine/brain/widths.ts`, `risen` on the lands and the stays of a plan, `kit/shaders/laid.wgsl`, and the stages Ground and Surface.

## How it is tested

- `tests/brain/risen.test.ts`: the share for a width, heights that go by it, and plans that name nothing close by at 12 km and more.
- `tests/draw/rising.chip.test.ts`: on the software chip, a picture just before the ground rises and one just after it are the same, and so are the end of the rise and what has risen.
- It belongs to gates 4 and 14.
