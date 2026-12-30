# D-0291. One launch and three paths for hot material

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R74, R80 and R99](../requirements.md)

## Decision

A dated [body phase](../../contract/parts.ts) may include [ejecta](../../contract/ejecta.ts). The phase begins at contact. Two directions in the body's fixed frame give the place and sense of launch. A second pair fixes the first place and orbital plane of a collecting body. The record gives the distance, period, time until collection, time taken to gather and shares of the material. It travels with the outside of the body. An author can replace the recipe without changing a camera, a clock or a destination.

The brain evaluates the three paths at the requested instant. Bound arcs end at the next crossing of the surface. Unbound arcs carry material away. An illustrative tidal arm matches the first orbit and speed of the new body. [The system stage](../../engine/stages/system/ejecta.wgsl) scatters hot particles in three dimensions and tests them against the depths of the bodies. The seed belongs to the material, including when part of the stream leaves the picture. A particle cannot be chosen in place of the body.

The arm uses the initial circular orbit for the whole collection. The solid follows its own dated tidal orbit from birth. In the rapid lunar example this gives up about 2.8 m at the last second of growth. The example checks the initial match to 5 cm and bounds this later difference by 3 m in samples ten minutes apart. Following the later keys directly would require a second body record to be present just to draw the material.

## Why

A visitor can turn the system during an impact, leave it and rewind directly into the spray. A single dated answer leaves no particles to advance or clear on a seek. Only a visible transfer calls for particle work. The ordinary body and orbit records still supply the solid centres, shadows and changing radii.

## What it gives up

The two-body arcs neglect pressure, fragment interactions and changes in the central mass. The hot material gives light to the picture without illuminating other bodies. The arm and compression are prescribed. The mass balance covers the ejected reservoir alone. Full momentum exchange, changes in spin caused by the impact, heat transport and self-gravity await a simulation. The full event uses up to 329 groups of 48 tracers. The stage has space for 512 groups, so simultaneous events can exhaust that space. No performance gate has been measured.

## What it changes

[The system stage](../design.md), the optional phase record, the plan, and the [example of rapid lunar formation](../../content/cosmos/birth.yaml). Older recipes without this field have no spray. The orbit keys use the existing reader. The historical event date and subsequent tidal evolution stay as authored.

## How it is tested

[The encounter](../../tests/content/ejecta.test.ts) checks contact against the radii, the incoming direction and speed, exact replay, the lunar orbit and the mass balance. [The drawing test](../../tests/draw/balls.chip.test.ts) places a hot knot before and behind a planet. These support [Gates 4 and 5](../gates.md). Their full routes and the hardware gates remain separate.
