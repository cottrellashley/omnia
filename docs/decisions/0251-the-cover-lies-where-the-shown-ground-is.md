# D-0251: The pictures of the cover lie where the shown ground is

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that builds change 0013
- Raised by: [D-0200](0200-the-cover-as-lines.md), under "What it gives up", and pictures of made-up hills. Close by, the lower part of a hill had no cover

## Decision

The cover of a ground is drawn beforehand, as if all ground were level, and as high as the middle of the picture ([D-0200](0200-the-cover-as-lines.md)). Higher ground is seen further up than its place there. So what covers it lies further down, and may lie past the edge of the picture.

**The pictures of the cover go up or down with the ground that is shown.** They are 1.25 times as large as the picture, as before. As long as the shown ground fits into them, they have their middle in its middle. Where it does not, they move by whole pixels, and no further than they have to. So level ground stays as sharp as it was.

**Where even that is not enough, they are coarser up and down.** That happens on a slope that falls away from the eye. Such a slope shows more ground from its top to its foot than the picture is high. It is seen from the side by as much, so nothing is lost that the eye could see.

**The brain says which part of its level ground a picture shows,** as a box in the plan: `shown` of a piece of land. It takes 16 parts of each tile of the land, and the lowest and the highest place of each. The box may be a little too large, and is never too small. Only that part of the cover is drawn.

## Why

A view that comes in from afar does not know how high the land is at its place ([D-0205](0205-a-view-keeps-how-high-its-place-lies.md)). Its middle lies on the ball, under all hills. In a picture 50 m wide, land that is 16 m high, as in Lower Manhattan, then showed no cover in the lowest tenth of the picture. On a hill of 1,020 m, half of a picture 400 m wide stood bare.

The first form took the lowest and the highest place of a whole ground. For a small picture on a hill that made the box many times too large, and the cover as many times too coarse. Over the two tiny worlds the box is now less than 1.2 times as high as the ground that is shown, in the mean.

Two other ways were left aside. Larger pictures would cost the chip more in every view, and there is always a hill that is higher. A plane that leans with the hill would make every line of the ground thicker on one side of it than on the other.

## What it gives up

- Behind a cliff that is steeper than the eye leans, the box also holds the ground that the cliff hides. The cover is then coarser than it needs to be.
- A place of a slope that the picture sees from the side alone has a cover as coarse as the picture shows it. A visitor who then turns the eye sees it sharpen in the same picture, as the plan of that picture says.

## What it changes

- `engine/plan/`: a piece of land has `shown`, and the sight of a picture says where the pictures of the cover lie. `land.ts` works that out.
- `engine/brain/shown.ts` is new. It knows how high each part of a tile lies.
- `kit/shaders/laid.wgsl` says where a place of the level ground lies in the pictures of the cover, and the way back. The stage that fills them, that of the lamps, the balls under a cover, and the land all go by it.
- [D-0200](0200-the-cover-as-lines.md) and [D-0169](0169-the-ball-under-the-ground.md).

## How it is tested

`tests/draw/hills.chip.test.ts` draws one hill twice: once with its height known, and once with the middle of the picture on the ball. At widths of 3 km, 1 km and 400 m, at most one pixel in a hundred may differ by more than 24 of 255 steps. Before, 13 in a hundred did at 1 km, and 48 at 400 m. `tests/brain/land.test.ts` asks at 600 random views of both tiny worlds whether all the ground that a picture shows lies in the pictures of the cover, and how much too large the box is.
