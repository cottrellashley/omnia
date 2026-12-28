# D-0115: Which way a surface faces

- Date: 28 December 2026
- Status: accepted. The two angles are proposals
- Decided by: the agent building change 0016
- Raised by: the first brick of New York. It lies in a wall, and until now whatever lay on the ground lay in a level surface

## Decision

**A place on the ground may say which way a surface faces,** as in `place: { ground: [-74.0050, 40.7226], height: 13.984, faces: 212.8 }`. The number is the way out of an upright surface such as a wall, in degrees from north toward east. Without it the surface is level.

**A sample is cut so that its upper side lies in that surface.** So the block of a brick lies in the face of its wall, and the lamp falls on it as it falls on the wall.

**A sample shows only where its surface can be seen.** An eye that is less than 1.7 degrees over the surface sees nothing of it, and one that is more than 11.5 degrees over it sees all. From behind nothing shows. So a wall that is seen from straight above leads nowhere, and its way down comes in as the eye leans back.

**A place that says it needs a material.** Nothing but the way down into matter goes by it, and the check says so where a recipe gives one without the other.

## Why

- The brain works out where a sample lies, and it knows places and not walls. A building is one entry in a table, and its walls are worked out by a worker for the chip.
- One number is enough for every wall that stands upright, and those are nearly all.

## What it gives up

- A surface that leans, such as a roof, cannot say so. It leads down as a level one does, and the block then lies at a wrong angle in it. A second number can be added.
- Nobody checks that a wall stands there. That is left to the one who writes the place.

## What it changes

`contract/places.ts`, `contract/fit/matter.ts` and `engine/brain/within.ts`. [glossary.md](../glossary.md): "Which way a surface faces".

## How it is tested

- `tests/contract/bad/materials.yaml`: a wrong angle, and a surface that nothing is said to be made of.
- `tests/brain/within.test.ts`: a block in a wall, seen from its front, from above and from behind. It belongs to gate 3.
