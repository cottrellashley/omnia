# D-0257: Air may be full of smoke, and then noon is as dark as dusk

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that built the block through time
- Raised by: [change 0021](../changes/0021-the-block-through-time.md). 66 million years ago smoke, soot and dust hid the Sun for two years, and no air of the kit could do that

## Decision

The air of a look has one more number, `soot`: how much light the smoke in its haze swallows on a way straight up. Air without it is as it was.

- **Smoke swallows blue the most**, 1.45 times as much as green, and red 0.68 times. So a body under smoke is brown, and what shows through it is brown too.
- **On the ground it takes the direct light of the lamp and the light of the sky.** The lamp stands as low as at dusk for the colours of the hour, so lamps in windows come on. With 0.62, the most that a look of the kit has, a tenth of the direct light is left.
- **Clouds and coasts still show faintly from space.** In truth nothing would. A globe in one flat brown was tried, and it looked like a mistake.
- Through smoke the light is gathered in 10 steps in place of 5, because it no longer gets thicker evenly toward the ground.

The kit has one such air, `AIR_FULL_OF_SMOKE`, and the look `sea under smoke` gives it to a body. Two looks for maps go with it: `burning sky` and `smoke`.

## Why

A look says what air a body has, and a phase says which look it has at which date. So a body gets its smoke, and loses it over 13 years, with nothing new in the contract. The other way was a sheet of smoke as a layer of a map. It hides the ground, but the light under it stays that of a clear noon, and a layer can't grow thin evenly.

## What it gives up

Smoke lies over a whole body, never over a part of it. A burning forest or a volcano needs a cloud of its own.

## What it changes

`kit/looks/air.ts`, `engine/shared/air.wgsl`, `engine/shared/light.wgsl` and `engine/shared/light.ts`. [look.md](../look.md), "In space". A row of a body in the light has one more number, in a place that was empty.

## How it is tested

`tests/draw/looks.chip.test.ts` lays clear air and smoke over the same ground, and holds that noon is darker under smoke and that the body is brown from space. The photographs hold that nothing else has changed.
