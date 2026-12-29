# D-0247: A block that stands for its houses shows their roofs

- Date: 29 December 2026
- Status: accepted. The look is the owner's, who chose ink and colour on 28 December 2026. Every number here is a proposal that no laptop has measured
- Decided by: the agent that makes New York look real
- Raised by: a look at every width on the way down to New York, on the day on which a first visit opens. Between 6 and 1.2 km across, one solid stands for the houses of a block ([D-0156](0156-a-cluster-stands-for-its-houses.md)). It has a flat top in one colour. So the city was made of blank slabs there, while it is full of life at 20 km and at 800 m

![The same streets 2.5 km across: above, each block of houses is one blank slab, and below, it has roofs, yards and walls](../look/blocks.jpg)

*Lower Manhattan 2.5 km across, before and after. © OpenStreetMap contributors, Overture Maps Foundation.*

## Decision

**A solid that stands for houses is painted as the houses would look.** A page says already that its stays stand for others. The shader of buildings then asks `kit/looks/rows.wgsl` for the top of the solid and for its walls. No recipe, no pack and nothing in the contract changes, and nothing more is loaded.

**Each pixel finds out which house would stand there.** Two rows of houses stand back to back, each 34 m deep from the street to the middle of the block. A front of 24 m is one house or up to four. A house is up to two floors lower than the highest ones, and every second one has a yard behind it. Each has a grey of its own, one roof in nine is white, and the head of the stairs stands on it. On a block that covers more than 18,000 m² all of this is larger, up to 2.4 times. The walls along the streets get the windows and shops of a row of houses, with a colour for each of them.

**The eye and the light are followed over the roofs.** So a higher house hides the yard behind it, shows its wall over the lower roof before it, and throws its shadow on the next one. The eye goes over three edges at most, and the light over one.

**A pixel shows all that lies in it.** The wall between two roofs is often thinner than a pixel. So a pixel works out how much of it each roof covers and how much the wall between them, and each of them has its own light. Without that, thin walls and shadows broke up into dots.

**Nothing pops.** Where a house gets too small to be told from the next one, it takes the height and the tone of its whole front. Where a front gets too small, it goes over into the even top of the block. With 720 pixels along the shorter side that happens between 5 and 11 km across, which is where the houses rise out of the ground.

**It says what such a block looks like, and nothing of what stands on this one.** The houses that do stand there grow through it between 2.4 and 1.2 km, and then the block sinks.

## Why

- A house is 2 to 5 pixels wide there. A picture 3 km across has room for about 25,000 stays ([D-0156](0156-a-cluster-stands-for-its-houses.md)), and the houses in it are several times as many. So they cannot be drawn by themselves.
- To paint them on the solid leaves the number of faces as it is.
- To cook a picture of the real roofs for each block would be true to the map. It would also have to be loaded, at about the size of the page of the houses themselves, for a width that a visitor passes in two seconds.

## What it gives up

- The painted houses are made up. Who watches one roof on the way down sees it give way to another one between 2.4 and 0.8 km across.
- The top of the solid stays flat. So the outline of a block against the street behind it has no steps, and the shadow on the street is that of one flat solid.
- Houses lie along the longest side of a block and across it. On a block with three sides or a bend, some of them are cut by the street.
- It costs more than a plain roof does. On the software chip a pixel of it takes about three times as long as one of a gravel roof. No laptop has measured it.

## What it changes

`kit/looks/rows.wgsl` is new. `kit/looks/buildings.ts`, `kit/shaders/lives.wgsl`, `engine/plan/plan.ts`, `engine/plan/lives.ts`, `engine/brain/lives.ts` and `engine/stages/ground/buildings.wgsl`. [look.md](../look.md), "The way down", and the [glossary](../glossary.md).

## How it is tested

- `tests/kit/rows.chip.test.ts` asks the chip for numbers. Every spot of a block lies on one lot. What the eye meets is what a walk in steps of a centimetre comes to. A picture is held against one with sixteen times as many pixels. A block keeps its colour on the whole, whether its houses are seen or not, and from one width to the next no spot changes by more than a little.
- `tests/brain/sinking.test.ts`: the pages of what stands for others say so, and no other page does.
