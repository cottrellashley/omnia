# D-0035: The air and the shadows of a ball that is small in the picture

- Date: 28 December 2026
- Status: accepted. What it costs on a laptop is not measured
- Decided by: the agent that built change 0013
- Raised by: the first films of [D-0034](0034-how-a-crossing-is-proved.md), which showed small planets that flicker as they grow

## Decision

**Where the air at the edge of a ball is thinner than a pixel, that pixel looks along several ways through it.** Seen from afar, the air of a planet is a bright thread round its edge. With one way through the middle of each pixel, a pixel hit that thread or missed it. So each pixel at the edge now takes three ways on each side of it, the closer together the nearer they come to the edge, and each counts for the part of the pixel that it stands for. Only the pixels of the edge do so, and only while a pixel is wider than a fifth of the height of the air.

**The way through the air is counted from where it comes closest to the middle of the body, in radii of the body.** Counted from the picture, it lost its last digits on a ball that is small in it.

**Air has no size at which it begins.** It is worked out from the first pixel on. A body that has only just gathered some air gives next to no light by it, so it does not begin on a date either.

**A shadow is taken where it falls on the ground.** The outermost pixels of a ball look past its ground. They took the shadow at the place that they pass, where it comes earlier. So a shadow that only just touched the edge of a small moon was there all at once.

**A shine is as wide as the ground turns within a pixel.** The sea of a small ball had a sun in it that came and went with the pixels.

## Why

The light of a small planet was summed over its disc, while it grew from 1.4 to 270 pixels in steps of a sixth of a doubling.

| | Before | Now |
|---|---|---|
| From one step to the next | Up to 35% up and down, and twice as much at once where the air began | 1 to 5% |
| A shadow that comes over the edge of a small moon, or leaves by it | A jump of up to 0.39 pixel | 0.00 |

Three ways give the light of the thread to within 3% of what 1,000 would give.

## What it gives up

- The pixels of the edge take three to six times the work, while the ball is small. They are few, and no laptop has timed them.
- The clouds of a look are thinned out by their noise as a ball gets small, so a small planet has fewer of them than a large one. It grows out of that evenly. It is a matter for the look, and is not mended here.

## What it changes

`engine/shared/light.wgsl` and `engine/shared/light.ts`.

## How it is tested

`tests/draw/balls.chip.test.ts` lets a ball with air grow out of a point, and holds its light against that of the step before. `tests/prove/prove.chip.test.ts` has the shadow that leaves by the edge of a small moon. Both fail on the engine as it was. They stand for gate 4.
