# D-0100: A piece of ground is told in metres, and a building by its footprint

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015, with the agent that owns the contract
- Raised by: the owner, who wants today's Earth to look real, with its buildings, in a way that a whole map of the Earth can be built on. The contract had no form for ground

## Decision

**The kind "ground" can be used.** A piece of ground belongs to a thing that lies on a body, such as a town. A thing has one at most. It is round, and may be up to a tenth of the radius of its body wide. It holds heights, layers of cover, styles and buildings (`contract/ground.ts`, `contract/buildings.ts`).

**Everything on it is told in metres,** to the east and to the north of the place of its thing. The metres lie on a flat sheet that touches the ball there, and each place goes to the ball along the way from the middle of the ball (`contract/plane.ts`). So what is straight stays the shortest way, and nothing is said in degrees.

**Heights** are a grid of any step, in metres above the ball. Between them the ground goes over smoothly, by the curve of Catmull and Rom. The thing stands on its ground, to within a metre, or the check says so.

**Cover** is layers of outlines and of ways with a width. Each shape has a life of its own, so nobody has to repeat a whole layer to add one road.

**A building** is a footprint, with its yards, a height, a shape of roof and a style. A style holds what many buildings share: the look and the colour of walls and roof, how steep the roof is, how high a floor is, and how far one window lies from the next. Each building may differ in height, roof, colour and years. The cook makes the walls and the roof out of that.

**From which side it is seen** is told in one file for the cook and the engine (`contract/tilt.ts`). The eye leans back between two widths. A body may give them as its `tilt`, and otherwise they follow from its radius: from 0.3 of it down to 0.015. Close in it looks down at 45 degrees. A ground gives its `heading`, which way is up in the picture. Without one, north is up. On a pole, north is the way that the longitude of the place gives it.

## Why

Open maps know most buildings as a footprint, and many of them with a height. So the form that every place on the Earth can fill comes first, and a whole model stays for the few that deserve one.

A town in degrees would need ten digits for each corner, and nobody could write or read it. D-0017 had left open how a town is told in metres.

One file for the angle keeps the cook and the engine from ever disagreeing about which wall is seen.

## What it gives up

- A piece wider than a tenth of the radius has to be cut in two. At the edge of the widest one, a place lies off by 1 part in 1,200, and a length by up to 1 part in 400.
- Heights do not change with the date yet. A hill that is dug away waits for the effects of part 1c.
- A roof has one of six shapes. Anything else is a model.

## What it changes

- `contract/`: new files `plane.ts`, `tilt.ts`, `ground.ts`, `buildings.ts` and `fit/pieces.ts`. A body gains `tilt`. The kind `ground` has a reader.
- [contract-gaps.md](../contract-gaps.md) loses the two widths of the tilt and the heading of a region.
- [design.md](../design.md), "One surface, from orbit to a street", says where both are told. [glossary.md](../glossary.md) gains five words.

## How it is tested

`tests/contract/plane.test.ts`, `tests/contract/tilt.test.ts`, and the bad examples in `tests/contract/bad/grounds.yaml`. Gates 3 and 14.
