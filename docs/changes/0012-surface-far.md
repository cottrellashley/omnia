# Change 0012: The Surface stage at its far levels

- Milestone: 1, part 1a
- Needs: changes 7, 10 and 11
- Needs the owner: no. It is the first to build on one assumed answer: how night is drawn ([open-questions.md](../open-questions.md), question 17)
- Gates it moves: 1, 7, 8, 9, 11 in plain form and 19, in what they ask of a picture, for the views that a globe fills

## Why

The first real picture: a globe drawn from tiles, at two dates, in two worlds. It is the far end of the one surface that later reaches a street. It is also the first picture on which a person can zoom and click, and on which the loader's faults and the notices can be seen.

## Build

In `engine/stages/surface`, `engine/shared` and `engine/draw`.

- Tiles of a globe at one level, with the coarser parents kept behind them. Parent and child tiles are read in one step, so no hole shows while a tile is late. The same step mixes the two, by one share that follows from the width alone (D-0080).
- Where the ground under each pixel lies on the tiles. From far off the shader works out the sphere from the middle of the globe. Close in it counts from the middle of the picture (D-0055). `isNear`, `middleOn` and `onTiles` of `engine/plan/near.ts` give the numbers for that, and `kit/shaders/near.wgsl` reads them.
- **Perspective** (D-0090). The plan gives one number for it, which is 0 until [change 14](0014-depth-and-flights.md). A corner of a tile that lies at `[right, up, toward]`, in widths, is drawn at `[right, up] / (1 - perspective * toward)`, and that divisor is its w. So a globe is seen as far as its horizon.
- **The size of the screen** (D-0092). Where the view is in full perspective, colour and light are worked at the size of the screen, and the level of the tiles still counts for 720 pixels.
- **The globe looks as a camera would see it** (R44), without ink. How far the ink goes is one number of the look, and it is 0 here.
- The eye in the frame of the ground: the two angles are the place under the middle of the picture. The ground holds still, and the light moves with the date. The globe has the size that its body has at the date, and shows both of its looks while the body goes from one phase to the next.
- The picture that every stage fills: which thing is under each pixel, how far, which way it faces, what it is made of, and what light it gives. It must fit the 32 bytes a pixel that WebGPU guarantees. The trial of the look needs 16, which WebGPU counts as 20, because it counts four channels of 8 bits as 8 bytes (D-0026). Where on the thing a pixel lies follows from how far it is, so it needs no bytes.
- Light from the lamps that the block names. Nothing assumes one Sun. The side that no lamp reaches is drawn by the stated convention for night: a dimmer, cooler light.
- A first look: tone, and no outline. Where a look asks for one, the outline of the ball follows from its middle and its radius. No stroke is looked for in the picture of identities (D-0026).
- `engine/draw`: a plan goes in, a picture comes out.
- Two dates of each tiny world, with land carried between its keys as the recipe says. What lies on a plate goes with it in every layer (D-0049).
- **Which plate lies under the eye**, for the pin (D-0047). The answer comes from the outlines of the map, which lie whole in pages of their own, cut by dates ([D-0150](../decisions/0150-outlines-are-cut-by-dates.md)), and not from the pixels of a tile, so it is the same at every width. The page for the date is asked for as the date starts to move, and nothing waits for it.
- What is under a pixel, read back from the picture of identities a moment later, and never waited for. With it a click chooses the thing that it lands on, and moves nothing. The chosen thing is marked in the picture.
- What is shown after a jump with nothing held, once the first page of the new place is here: a plain "not here yet" for whatever has not come, with the ruler and the date right. Until that page is here the picture before stays (question 33).

## Tests

- Photographs of both globes, at both dates, at three widths, added to the list.
- With tiles withheld, the coarser parent shows and nothing is empty.
- The same plan drawn twice gives the same picture.
- On both sides of the radius at which the one way hands over to the other, and at the finest level of each world, a point of a tile lies within 0.1 pixel of where the oracle puts it. So it does on a map that ends early and is stretched, down to a picture of a few metres.
- Across the width at which a level comes in, a settled picture does not change by more than one step in 8 bits.
- With each level mixed, the time of the pass is recorded in the rig. The trial "Reading heights" reads one level, so its number does not speak for two.
- While a settled view stands at a still date, no work is handed to the chip (D-0064).
- The second world, with two suns and another radius, draws with no change in the code.
- The count of draws does not grow with the count of looks.
- With the first world's planet chosen over land, the same rock lies in the middle of the picture at both dates. The plate that was found is the one that the oracle `plates.ts` names, at 1,000 random places and dates.

Changes 0010 and 0011 proved these on plans. Here each is proved on pictures of both globes.

- With each fault switched on: no hole, nothing from another age, and nothing from another release. The room is never passed, with the pictures that are drawn into counted.
- The line is cut for 2 s during a zoom and a change of date together. What is held is stretched, and the notice says that the picture is still coarse.
- With data and shaders made slow, no picture is late because something was waited for. A shader that is not built yet is replaced by the plain look of its kind.
- After a lost device, the same picture returns within 3 s of getting a device again. So it does after the graphics process of the browser has ended, which a test brings about with `breakDown` of `tools/browser` (D-0051).
- Three routes to one settled view give the same picture, by the mark of gate 1.
- A listener that takes a second to answer makes no picture late. With the page's thread held for a second, pictures go on and input waits.

## Done when

- Both globes draw at both dates on the software chip.
- A person can open a view of either globe, zoom, turn, choose a thing with a click and move the date, on the software chip.
- What the gates named above ask of a picture passes there, in both tiny worlds.
- The one command is green, with the new photographs.

## Do not

- Do not build the turn to the tilt, heights, cover or props. They are part 1b.
- Do not prepare strokes yet. The look in this change is tone and an outer outline only.

## Read first

[design.md](../design.md): "Four stages draw everything", "One surface, from orbit to a street", "The look", and promises 1, 7, 8, 9, 11 and 19. [look.md](../look.md): "Seven rules before all others", "Washes" and "In space". Decision notes [D-0008](../decisions/0008-the-look.md), [D-0010](../decisions/0010-the-real-scope.md), [D-0026](../decisions/0026-the-rules-of-the-ink.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0047](../decisions/0047-a-drag-and-the-place-under-the-eye.md), [D-0048](../decisions/0048-how-a-ball-changes-with-time.md), [D-0049](../decisions/0049-what-lies-on-a-plate-goes-with-it.md), [D-0051](../decisions/0051-when-the-chip-breaks-down.md), [D-0055](../decisions/0055-the-ground-is-told-round-the-middle-of-the-picture.md), [D-0080](../decisions/0080-how-a-place-is-added-up.md), [D-0090](../decisions/0090-space-is-seen-in-perspective.md) and [D-0092](../decisions/0092-as-sharp-and-as-smooth-as-the-screen.md).
