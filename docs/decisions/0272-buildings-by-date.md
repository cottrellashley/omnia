# D-0272 — Buildings go up and come down by date

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent working on how buildings change through time
- Raised by: [R67](../requirements.md) and [change 0015](../changes/0015-the-near-ground.md)

## Decision

Each house uses the same solid for its whole life. The date decides how far it stands above its foot. For the first 250 days its height grows at an even rate. In its last 250 days it comes down at the same rate. Each stretch of work takes at most a quarter of the life. With no end there is no last stretch. This is a convention for drawing the change. Nobody has said on which day a particular floor was built.

A plot in a typical town gives the life of the house even where it outlasts the page. In a recipe the house must have its own start and end. A house that simply stands from the time of a survey, a stay that tells only part of a life, a bridge and a solid that stands for a block keep their former shapes. A town has no building work just because a page changes, or because a release ends.

The [five bytes of a building's colours and looks](../../kit/templates/building/dress.ts) keep their length. The last byte holds four bits for walls and three for roofs. Its top bit now says to draw this work. All eight existing sorts of roof fit. The earlier writer left that bit clear. All earlier packs therefore keep their former behaviour. The cook sets it before the difference between a house's own dates and the dates of its ground is lost. The bit costs no extra bytes. The page needs no new kind of record, no extra date and no frames of the work.

## Why

The exact notches decide whether the house is there. For the part already built, the chip and a line of sight both use the seconds on the page. Going back, skipping ahead, or entering a city for the first time on that day gives the same height. All the corners above ground move together, including the foot of any upper part. Those below stay put. The shadow follows the same corners. The face that tells what a wall or a roof is made of follows them too.

A tower going up can leave the house behind it in full view, even if that house never changes. The cook keeps the faces of either house that the other might uncover. The sky over them is still worked out once at full height. A steep roof can show both slopes early on. Both already go to the chip for shadows. Let the eye see them too and turn away the far side only after the corners have moved.

The [vertex shader](../../engine/stages/ground/buildings.wgsl) moves the corners. The [pipeline](../../engine/stages/ground/buildings.ts) rejects the backs of the moved triangles and compares depth for each pixel. The [shadow pass](../../engine/stages/ground/casts.wgsl) uses the same height from the light's direction. A separate compute pass would repeat work the chip already does for these faces. The page contains no ordering of neighbours or dates on which a roof becomes visible.

## What it gives up

The last byte has no room for a ninth sort of roofing. Before adding one, decide how old and new packs will tell it. Keeping a [formerly hidden wall or roof](../../kit/templates/building/packed.ts) costs two bytes for the light on each such wall and one for the whole roof, before compression. A longer shape may itself need another byte to say its length. Newly visible faces count towards the same limits on a page as before. Compression and page breaks may change.

A survey may miss the earlier house and say only when a building was first seen. An open start on its own is insufficient to show building work in such a map. A change of storeys told in successive stays still happens at once. An old pack must be cooked again to show the new movement. In a wide view, whole blocks still stand for their houses. A fast move can skip the work between pictures. The seconds on the chip have less precision than the notches.

## What it changes

[Design, “Lives long and short”](../design.md#lives-long-and-short), [the handover for towns](../handoff/typical-towns.md), the cook of buildings, the kit that makes a house, the drawing of its faces and shadow, and the line of sight.

## How it is tested

[Dates and rays](../../tests/brain/building-time.test.ts), [earlier colours](../../tests/kit/building/dress.test.ts), [the buildings on a page](../../tests/cook/buildings.test.ts), [a town across two pages](../../tests/content/typical-towns.test.ts), [a house behind a tower](../../tests/cook/hidden.test.ts), [the two slopes of a roof](../../tests/kit/building/chip.test.ts) and [a tower in both directions](../../tests/draw/building-time.chip.test.ts) cover the change. The [pack test](../../tests/content/packs.test.ts) still asks for the existing pack. These checks bear on [gates 6 and 15](../gates.md).
