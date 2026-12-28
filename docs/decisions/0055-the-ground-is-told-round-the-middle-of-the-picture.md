# D-0055: Close in, the ground is told round the middle of the picture

- Date: 28 December 2026
- Status: accepted. It amends [D-0080](0080-how-a-place-is-added-up.md), which went by the level of the tiles, and told each tile round its own middle. All numbers here are worked out, and no laptop has drawn it
- Decided by: the agent that searches for faults, and the agent that built this form of it, for change 0012
- Raised by: a globe whose ground trembles from a width of about 6 km on, on the way from the satellite view to a street

## Decision

**Close in, a point of the ground is counted from the middle of the picture, and never from the middle of the globe.** `engine/plan/near.ts` works out in 64-bit numbers, once for each picture, where the middle of the picture lies on the globe and on its tiles. The shader has the little way from there to the point under a pixel, and adds what that way makes, in 32-bit numbers (`kit/shaders/near.wgsl`).

**Nothing is left out for being small.** Seen along a side of a face, the way to the middle of the picture and the way to the point are two ways on a plane. A place on the tiles is the angle between them. Its tangent is made of products with the little way alone, so it keeps all its digits however small it is.

**This way is taken as soon as the picture shows no ground further off than half a radius of the globe.** `isNear` works that out for each globe. Until then the shader goes by the way from the middle of the globe, as before.

**A pixel lies on the face that its way goes furthest along.** Where two faces meet, two such ways are almost the same. So the page hands over how much they differ in the middle of the picture, and the shader adds how much further they grow apart. A pixel on the very edge is brought onto the last tile of its face.

**A place on the tiles is a whole pixel and a share of one, and the two are kept apart.** One number for both would lose the end of the share, where a pixel of a tile is stretched over many of the picture. For the same reason the four pixels round a place are made whole steps from the outline before they are mixed.

**One set of numbers serves all that is cut along the same axes.** It does not matter how the eye leans, nor how deep the picture is. Besides that, each sheet has the middle of the picture on its own tiles.

## Why

**The level does not say how close the eye is.** A picture is drawn from the finest tiles that a map has, and a map can end early. By D-0080 such ground went by the middle of the globe at every width.

**Both ways were held against exact numbers.** The table gives how far the ground strays at most from the pixel that shows it, in pixels of a picture whose short side has 1,440. It is the worst of 360 places for each radius, a third of them by an edge of a face and a third by a corner. The eye looks straight down, leans by 45 degrees, or has just clicked in the corner of a wide screen. The pictures are 16:9, 21:9, and that of a phone held upright. Quotients and roots are as loose as the rules of WGSL let a chip be.

| Radius of the globe, in widths | 10.2 | 160 | 230 | 640 | 10⁴ | 10⁶ | 10⁸ | 10¹¹ |
|---|---|---|---|---|---|---|---|---|
| On the Earth, a picture this wide | 620 km | 40 km | 28 km | 10 km | 640 m | 6.4 m | 6 cm | 0.06 mm |
| By the middle of the globe | 0.004 | 0.07 | 0.1 | 0.25 | 4 | 420 | 41,000 | lost |
| Round the middle of the picture, on tiles as sharp as the picture | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.001 | 0.06 |
| The same, where a pixel of a tile covers 10⁶ of the picture | | | | | | 0.07 | 0.07 | 0.09 |

The mark for a pinned point is 0.1. At 10¹¹ widths the end is set by the 64-bit numbers of the plan. All of the picture strays alike there.

**From which radius on it holds.** With the middle of the picture on the ground, in a flat view, these are the least radii at which `isNear` says yes.

| The eye | In a window of 16:9 | In one of 21:9 |
|---|---|---|
| looks straight down | 2.2 widths | 2.7 widths |
| leans by 45 degrees | 4.1 widths | 5.0 widths |
| looks along the ground | 8.2 widths | 10.2 widths |

So any globe under the eye is told this way from 10.2 widths on, which on the Earth is a picture 620 km across. Until about 160 widths the other way is right as well. So nothing jumps where one hands over to the other.

**Why not a plane with bends.** The first form of this decision told the ground by two slopes and three bends. It was right only from 230 widths on, where the other way is already at its end, and on a screen 2,160 pixels high there was a stretch where neither was.

**Why a pixel does not ask for the tile that holds it.** A tile holds its left edge and its lower one, and not the other two. Where the upper edge of one face meets the right edge of another, no tile holds the points between them.

**The depth has to be told with care as well.** How far along its way a pixel meets the globe can be told in two ways, and which one keeps its digits depends on whether the middle of the globe lies behind the picture. `meets_at` chooses by that. Without it, ground that is seen leaning strays by 3 pixels in a picture 100 m across, whatever is done afterwards.

## What it gives up

- There are still two ways to place the ground, and a radius at which one hands over to the other.
- On a map that is stretched more than a million times, the ground lies in steps of more than a tenth of a pixel. With land that ends at level 8, that is a picture of the Earth less than a quarter of a metre across.
- What is exact is exact round the middle of the picture. A ball that lies far behind it strays by a ten-millionth of that way.

## What it changes

[D-0080](0080-how-a-place-is-added-up.md), on how the ground reaches the chip, and the row on a tile in [D-0090](0090-space-is-seen-in-perspective.md). The page of [change 0012](../changes/0012-surface-far.md): what it builds, and its tests. In the code: `engine/plan/near.ts` and `kit/shaders/near.wgsl`, and the Surface stage in `engine/stages/surface`, which draws from them. It has the shader of a globe built twice, once for each way, so no pixel asks which one it is.

## How it is tested

- `tests/plan/near.test.ts` holds both ways against numbers of more than 80 digits, with each step rounded as a chip rounds it: from 10.2 widths up to 10¹¹, on levels 0 to 24. No picture of a near globe shows ground further off than half a radius. The tiles under the pixels are those that the brain looks for, in views of both tiny worlds.
- `tests/plan/near.chip.test.ts` runs the shader's part on the software chip and holds it against the same exact numbers, for 3,000 random pixels and for 800 on the lines between faces.
- `tests/draw/close.chip.test.ts` draws the land of a tiny world from a radius of 20 widths up to 10⁷, and holds each pixel against the same grid read in 64 bits. A picture on the last width of the one way is the same as one on the first width of the other.
- It belongs to gates 4 and 20: a pinned point drifts 0.1 pixel or less.
