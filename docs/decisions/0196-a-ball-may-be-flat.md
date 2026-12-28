# D-0196: A ball may be shorter from pole to pole than across

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that draws the planets
- Raised by: Saturn. It is a tenth shorter from pole to pole than across, which anybody sees beside its rings, and no recipe could say so

## Decision

**A phase of a body may say how `flat` it is:** how much shorter it is from pole to pole than across, as a share of that, up to a half. Its `radius` is then the one at its equator. A body goes from one phase to the next in its shape as it does in its size. Without the word it is round.

**The engine draws it as a ball in a room of its own.** That room is drawn out along the poles of the body, by just as much as the body is flat. There the body is round, and a straight way through it is still straight. So the shaders ask all that they asked before, and one line for each brings the answer back. Three numbers tell the shape: the way to the north pole, as long as the flatness makes it. For a round ball all three are 0, and nothing changes.

**A flat ball becomes round as the view flattens over its ground,** between a width of 0.3 and of 0.1 radii. By then no edge of it is in the picture. So all places on a ground, and all that stands there, are counted on a round ball as before.

**The true Jupiter, Saturn, Uranus and Neptune are flat now,** by 6.5%, 9.8%, 2.3% and 1.7%. The numbers are those of the working group of the International Astronomical Union.

## Why

**Because the eye knows the shape.** A round Saturn sits in its rings like a marble. The shadow that it throws on them has the same shape, and so does the shadow that they throw on it.

**In a room of its own, because it is cheap and leaves the rest alone.** It takes a few multiplications for each pixel of a ball. The other way would be a mesh, and every part of the engine that knows where a ball ends would have to learn it.

## What it gives up

- The air of a flat body would lie round a ball. No body in our recipes has both. The Earth is 0.3% flat and Mars 0.6%. In most pictures that is a pixel or two, so they are told as round.
- A click just over a pole of a flat body, beside its edge, still finds it. While somebody turns it by the hand, a place near a pole slips under the hand by up to as much as the body is flat.
- The brain still reckons with the round ball where it asks what is in the picture. The flat one lies inside of that, so nothing is ever missed.
- A body with three different axes cannot be told, and neither can a hollow shell. So Phobos is still a ball.

## What it changes

- `contract/parts.ts` has the word. `engine/brain/balls.ts` says how flat a body is at a date, and `engine/brain/things.ts` tells the plan.
- `kit/shaders/pressed.wgsl` holds the shape, and `engine/plan/pressed.ts` its three numbers. The surface, the light and the rings use them.
- [design.md](../design.md), "Five sorts of crossing in time" and "The ten kinds of asset". [contract-gaps.md](../contract-gaps.md) loses the flat ball.

## How it is tested

For gates 3 and 4.

- `tests/brain/balls.test.ts` holds the shape at 1,000 random dates against the oracle, which counts in fractions.
- `tests/draw/rings.chip.test.ts` draws balls that are flat by up to four tenths, in any lean and light. Where a ball hides its rings, where its shadow lies on them and where theirs lies on it is just where single rays of light say so.
- `tests/contract/bad/parts.yaml` holds what is refused.
