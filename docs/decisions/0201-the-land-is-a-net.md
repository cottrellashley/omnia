# D-0201: The land is a net of even squares over the heights

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: change 0020. [D-0102](0102-heights-in-tiles.md) says how heights lie in tiles, and not how they are drawn

## Decision

**A piece of ground is drawn as a net, and its heights raise the corners.** All of a picture has one level, at which a square of the net is 4 to 8 pixels across. Closer than the finest heights the net gets finer still, and follows the curve that runs through them. So a picture has 64 tiles of the net at most, however near or far the eye is. That number is a proposal, and no laptop has measured it.

**What is on its way has a stand-in.** While the heights of a tile are not here yet, those of the finest tile over it that is held raise the net. Where nothing is known, the net is flat, as high as the middle of the picture.

**It is there only where the picture is flat.** The net begins at a width of 12 km, where the view has no perspective left on a body as large as the Earth ([D-0204](0204-the-ground-rises-out-of-the-picture.md)).

**No gap shows between two tiles.** Each goes one square further than it reaches, and hangs down there.

**Only what a picture may show of its tiles is drawn.** The chip works out every corner that it is given, and a picture shows a part of most of its tiles alone. So the brain says for each tile which rows and columns of squares the picture may show, with one more on every side. In the two tiny worlds that is less than half of all the squares in their tiles.

**The ball never hides its own land.** Where some of a ground lies lower than the ball, the ball is drawn that much deeper, and the light counts it back.

**A ground says how low and how high it lies.** An eye that leans back sees high ground further up in the picture. So the brain needs both numbers to find all the tiles at the edge.

**A pixel shows the land or the ball, never half of each.** The land shows where its cover fills at least half of the pixel.

## Why

One net with one level needs no choice at each place, so nothing can flicker while somebody zooms. The heights are read on the chip, and the brain only places a few tiles.

## What it gives up

- Steep ground gets no finer squares than flat ground does.
- The heights fall to 0 toward the rim of a ground, so hills there are lower than they are. How its cover ends is in [D-0206](0206-a-ground-goes-over-into-its-ball.md).

## What it changes

`contract/outside.ts` has `lowest` and `highest` beside the levels of the heights. `engine/brain/land.ts`, `engine/brain/land-ahead.ts`, `engine/plan/land.ts` and `engine/stages/ground/land.ts` are new. `engine/run/held.ts` has room for the heights of two pictures. "Close-by ground" in [design.md](../design.md) says it too.

## How it is tested

`tests/brain/land.test.ts` takes places of the ground in both tiny worlds one by one, with an eye that looks straight down and one that leans back. An oracle raises each as high as the recipe says. Whatever shows in the picture lies on one tile of the net, whose heights say the same. The square that it stands on is among those that are drawn. It also holds what stands in for heights that are missing, and what is asked for. A test that reads the drawn picture back is still owed, and comes with the next piece of change 0020.
