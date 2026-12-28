# D-0072: The globe is drawn in fewer steps, and looks the same

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that built change 0012
- Raised by: the parts of a picture that were timed on the owner's MacBook Pro ([D-0071](0071-the-speed-that-was-liked.md)), and three faults that a review of the globe found

## Decision

**A pixel keeps no lists of its own.** It goes through the layers of a ball from the uppermost down, and stops where nothing below can be seen. Before, it asked all of them first and wrote the answers down. The numbers of a ball now say which layers it has, and each layer says which plates carry it. So a ball may have any number of layers. A layer that shows nothing in a picture is left out before the chip hears of it.

**The air is worked out where it is thick.** Nearly all of the air on the way to the ground lies close to the ground. So the steps through it stand closer together there, and fewer of them are needed:

| The way that a pixel looks | Steps before | Steps now |
|---|---|---|
| Down on the ground. That is 88 in 100 pixels of a globe | 12 | 5 |
| Along the ground, more than about 70 degrees from straight down | 12 | 10 |
| Past the edge of the globe | 12 | 12 |

**The storms in the clouds stand in the shader one by one,** where every pixel worked them out anew. Each now ends softly. Before, a ring showed where one ended, and clouds were cut there by 30 to 65 km.

**Air gives no light where something stands before its lamp.** A planet that lies wholly in a shadow kept a bright blue edge.

**Where a picture has more than 256 balls, the smallest are left out,** and never what the picture is about. Before, the last ones in the plan were left out, and those are the deepest in the tree.

## Why

**Some chips are slow at lists that every pixel keeps.** Each part was changed by itself on the owner's MacBook Pro, with an M4 Pro. The chip was kept busy with pictures of 1953 x 1529 pixels inside and 2284 x 1788 on the screen. These numbers are evidence, and measure no limit.

| | A globe that fills the picture | The whole globe |
|---|---|---|
| As it was | 5.1 ms | 2.2 ms |
| A trial of a ground without the lists | 3.6 ms | 1.8 ms |
| The new air alone | 4.6 ms | 2.0 ms |
| The new storms alone | 5.0 ms | 2.2 ms |

The ground as it stands here was timed there later the same day, on the public page and with the same load. Each number is the mean of the pictures, and 95 in 100 of them took at most 0.2 ms more.

| How wide the view is | Before | Since |
|---|---|---|
| 15,500 km | 2.2 ms | 1.6 ms |
| 9,000 km | 4.4 ms | 2.8 ms |
| 3,700 km | 5.1 ms | 3.0 ms |
| 1,300 km | 4.2 ms | 2.7 ms |
| 600 km | 4.2 ms | 2.0 ms |

**The new ground gives the same picture.** Seven views were drawn with both, from the whole globe to 600 km and in the middle of a crossing. No pixel differed.

**The new air is closer to the truth than the old one.** Both were held against an air with 256 steps, in five pictures of 640 x 400. This is how far the pixels are off, in steps of 255:

| | Before, in the middle | Now, in the middle | Before, at most | Now, at most |
|---|---|---|---|---|
| The whole globe | 0.23 | 0.09 | 3 | 3 |
| A globe that fills the picture | 0.63 | 0.20 | 2 | 1 |
| Its edge | 0.25 | 0.09 | 3 | 3 |
| Mostly night | 0.08 | 0.02 | 5 | 4 |
| In perspective, close to its edge | 0.73 | 0.27 | 3 | 4 |

Four steps were tried as well. They lost the last blue light over the edge of night, which hangs high above ground that is dark already.

## What it gives up

- Five steps are right for air as thin as that of the Earth. In air ten times as thick they are off by up to 5 steps of 255. Whoever makes a look with such an air has to look at it.
- The software chip gains little. It is not slow at lists. So the marks of `tests/draw/marks.json` stay where they are, and only a real chip shows what this is worth.
- On a globe with very many plates each pixel asks for each plate whether it can lie there. That was so before.

## What it changes

`balls.ts`, `balls.wgsl` and `surface.ts` in `engine/stages/surface`, `air.wgsl`, `light.wgsl` and `light.ts` in `engine/shared`, and `clouds.wgsl` in `kit/looks`.

## How it is tested

`tests/draw/balls.test.ts`: which balls are drawn when there are too many, and that every layer has its place. `tests/draw/balls.chip.test.ts`: the uppermost of 25 layers shows, and air in a whole shadow is dark. Those of what was wrong fail on the engine as it was before. They stand for gate 1.
