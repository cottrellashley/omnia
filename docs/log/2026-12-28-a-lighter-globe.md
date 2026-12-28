# A lighter globe

28 December 2026.

With the real maps and the drawn city a globe took the chip more work than on the day on which the owner called it very nice and smooth. The test of [D-0071](../decisions/0071-the-speed-that-was-liked.md) stopped it on most machines at GitHub. Now a globe that fills the picture is 13% lighter on the software chip than it was in main, and so is its ground from 1,300 km. Nothing in the picture changes.

| What is saved | Where |
|---|---|
| The air is worked out with half as many roots and powers for each step. The sums are the same | `engine/shared/air.wgsl` |
| A place on a ball is laid on its cube once, and not once for each of three sorts of faces | `kit/shaders/cube.wgsl` |
| Balls without a picture have a shader that knows of no pictures | `engine/stages/surface/surface.ts` |
| Where land in a picture hides the body, nobody works out the sea under it. That is six readings of the bricks for each pixel | `engine/stages/surface/balls.wgsl` |
| Rivers and roads are looked for only where the picture is in ink, and strokes of water only where there is water | `engine/stages/surface/from-above.wgsl` |

The last two make the real Earth lighter, and the test of the cost does not weigh that one. A ride on a real chip will say by how much. The marks stay as they are, because the machines at GitHub differ by a quarter from each other.
