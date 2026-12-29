# D-0178: Each lamp lays its own light on the ground

- Date: 28 December 2026
- Status: accepted. How bright and how warm that light is may change once the owner has seen it
- Decided by: the agent that keeps the look
- Raised by: the street lamps, cars and buses of [D-0136](0136-whoever-goes-along-a-line.md). At night they stood dark on a street that was lit by nobody

## Decision

**The light of the lamps on the ground is a picture of its own.** It lies flat, like the cover, and says how much of that light falls on each place, from 0 to 1. The street asks there, and so does all that stands beside it.

**Each street lamp and each car lays its light into it.** Under a street lamp that is a round pool. The lamp hangs 8 m high, and the light ends 24 m from it, or 30 m along the street. Ahead of whoever drives it is a beam of 17 m, or 19 m for a lorry and a bus. Whoever has parked has turned the lamps off. The chip has found all of them already, so each sort takes one draw more.

**Where no lamp stands by itself, a rule has its light.** A lamp is too small to be drawn in a picture wider than 1,070 m, and some pages tell of no lamps. There every street of asphalt, every bridge and every crossing has a pool each 37 m, along one side where it is up to 9 m wide, and along both sides beyond. That is how the lamps of New York are placed. The pools go over into one even band where a pixel is wide, and at both ends of a street, so no edge shows where two streets meet. The band is as light as the pools are on average.

**The rule gives way as the lamps come out,** between 1,070 and 530 m, and by the same share.

**A wall has the light that falls on the ground 4 m before it.** It has the most at its foot, and a third of that 9 m up. The crowns of trees are lit from below. Lawns and roofs have none.

**By day nothing of this is drawn, and nobody asks for it.**

All of these numbers are proposals, and no laptop has measured what this costs.

## Why

One picture serves everything near a street with one reading, however many lamps there are. Had the pass of light asked each lamp, every pixel would have to look through all of them. A pool costs only the pixels on which it lies.

In New York by night, the lit streets of SoHo have a mean red of 94, 96, 97, 107 and 118 of 255 in pictures 4,000, 2,500, 1,300, 700 and 500 m across, on the software chip. So nothing goes dark on the way in where the lamps take over.

## What it gives up

- A lamp throws no shadow, and its light goes through whatever stands in its way. So a yard behind a house may have a little of the light of the street.
- Where many lights fall on one place, it is never lighter than 1.
- The rule knows no dates. A street of asphalt has lamps for as long as it is there. A recipe of an age without lamps gives its streets another look.

## What it changes

- [look.md](../look.md), "Shade and the hours", and [design.md](../design.md), "Light".
- `kit/looks/crowds.ts`: a sort may name the light that it throws. No sort may both throw a light and leave foam.
- `kit/looks/grounds.wgsl`, `kit/shaders/` and `engine/stages/ground/`, with the new stage `lamplight.ts`.

## How it is tested

- `tests/draw/who.chip.test.ts`: the light on the ground against an oracle that adds up all lamps, on pages told by chance.
- `tests/kit/lamps.chip.test.ts`: the rule is as light from afar as close by for streets of 5 to 40 m, it gives way to the lamps, and where a street ends it is as light as where the next one begins.
- `tests/draw/traffic.chip.test.ts`: the street ahead of a cart is lighter by night, and the street behind it is not.
- `tests/draw/lamplight.chip.test.ts`: a house front before and after a street comes, by its height.
- `tests/kit/drawn.chip.test.ts` and `tests/draw/theme.test.ts`: how many lamps are lit at which hour.
