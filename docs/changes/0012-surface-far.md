# Change 0012: The Surface stage at its far levels

- Milestone: 1, part 1a
- Needs: changes 7, 10 and 11
- Needs the owner: no
- Gates it moves: 5, in part

## Why

The first real picture: a globe drawn from tiles, at two dates, in two worlds. It is the far end of the one surface that later reaches a street.

## Build

In `engine/stages/surface`, `engine/shared` and `engine/draw`.

- Tiles of a globe at one level, with the coarser parents kept behind them. Parent and child tiles are read in one step, so no hole shows while a tile is late.
- The eye in the frame of the ground: the two angles are the place under the middle of the picture. The ground holds still, and the light moves with the date.
- The picture that every stage fills: which thing is under each pixel, where on the thing, how far, which way it faces, what it is made of, and what light it gives. It must fit the 32 bytes a pixel that WebGPU guarantees.
- Light from the lamps that the block names. Nothing assumes one Sun.
- A first look: tone, and the outer outline from the picture of identities.
- `engine/draw`: a plan goes in, a picture comes out.
- Two dates of each tiny world, with land carried between its keys as the recipe says.

## Tests

- Photographs of both globes, at both dates, at three widths, added to the list.
- With tiles withheld, the coarser parent shows and nothing is empty.
- The same plan drawn twice gives the same picture.
- The second world, with two suns and another radius, draws with no change in the code.
- The count of draws does not grow with the count of looks.

## Done when

- Both globes draw at both dates on the software chip.
- The one command is green, with the new photographs.

## Do not

- Do not build the turn to the tilt, heights, cover or props. They are part 1b.
- Do not prepare strokes yet. The look in this change is tone and an outer outline only.

## Read first

[design.md](../design.md): "Four stages draw everything", "One surface, from orbit to a street", "The look". Decision notes [D-0008](../decisions/0008-the-look.md) and [D-0010](../decisions/0010-the-real-scope.md).
