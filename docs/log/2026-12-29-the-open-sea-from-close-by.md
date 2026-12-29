# The open sea has waves of its own, and no crack runs through the ground

29 December 2026. The thread that draws the ground.

## What came in

**The open sea is a natural ground now, the sixteenth.** Most of the Earth is sea at every date, and until now it looked the same from 5 km up down to 30 m: long strokes of the wind. The strokes stay from high up. From 5 km on they give way to waves of seven sizes, from 335 m from crest to crest down to 8 cm. In the gusts crests break. Their foam opens into cells with round holes, then into threads and drops, and in calm water lies a net of light. `kit/looks/wilds/open-sea.wgsl` holds all of it, and `content/cosmos/typical.yaml` gives it to the sea of the Earth at every date.

**Open water tells how much of its own look shows.** The engine painted its strokes over all water. Open water has no ink, so the number that tells of ink elsewhere tells this there. Beside a shore the strokes stay, and so do the line of the shore and the pale water along it.

**A thin dark line is gone.** It ran straight up or straight across natural ground from about 20 m on down. A page tells the corners of a cover in steps of 3 cm, and the finest tiles went over their edges by 1.5 mm. So between two tiles there often was a crack, up to 3 cm wide. The ball showed through it, and the pen drew a line along it. Now each tile goes over its edge by a little more than half a step. This holds for every ground that the engine makes, and not for the sea alone.

## How it was tested

- The middle of the Atlantic and the south coast of Portugal, drawn in the whole engine from 20 km down.
- The six rules for natural ground hold for the sea too, and `tests/draw/wilds.chip.test.ts` has a new test: the sea has white crests close by, and hardly any from high up.
- `tests/kit/made/covers.test.ts` asks 384 places on the edges of tiles, down to the finest level, whether a cover lies there. The code from before fails it.

No laptop has timed the sea.

## What is left

- Surf. Where the sea meets a shore it has the strokes of the wind and pale water, and no wave breaks there.
- The waves stand still. Boats, cars and people go with the clock, and waves do not yet.
- They run the same way everywhere, whatever wind a place has.

Decision note: [0228](../decisions/0228-natural-ground-is-laid-out-of-prints.md).
