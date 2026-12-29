# D-0249: A block that stands for its houses shows their roofs

- Date: 29 December 2026
- Status: accepted. The look is the owner's, who chose ink and colour on 28 December 2026. Every number here is a proposal that no laptop has measured
- Decided by: the agent that makes New York look real
- Raised by: a look at every width on the way down to New York, on the day on which a first visit opens. Between 6 and 1.2 km across, one solid stands for the houses of a block ([D-0156](0156-a-cluster-stands-for-its-houses.md)). It has a flat top in one colour. So the city was made of blank slabs there, while it is full of life at 20 km and at 800 m

![The same streets 2.5 km across: above, each block of houses is one blank slab, and below, it has roofs, yards and walls](../look/blocks.jpg)

*Lower Manhattan 2.5 km across, before and after. © OpenStreetMap contributors, Overture Maps Foundation.*

## Decision

**A solid that stands for houses is painted as the houses would look.** A page says already that its stays stand for others. The shader of buildings then asks `kit/looks/rows.wgsl` for the top of the solid and for its walls. No recipe, no pack and nothing in the contract changes, and nothing more is loaded.

**As many rows of houses as fit lie on a block, from edge to edge.** A row is about 34 m deep under level roofs, with the yards behind its houses. On a block that covers more than 18,000 m² it is deeper, up to 2.4 times. A block that is thinner than that has rows as deep as it is thick, so a thin one has one row and no yards. How many rows there are, how deep they are and where their middle lies is worked out from the plan of the block when its page is loaded, in 5 to 8 µs each (`kit/templates/building/rows.ts`).

**Each pixel finds out which house would stand there.** A front of 24 m is one house or up to four. A house is up to two floors lower than the highest ones, and every second one has a yard behind it, on the side of the middle of the block. Each has a grey of its own, one roof in nine is white, and the head of the stairs stands on it. On thin rows the houses differ less in height and their yards are smaller, so that no block is darker than another. The walls along the streets get the windows and shops of a row of houses, with a colour for each of them.

**Old houses have roofs that slope.** The cook mixes the colours of all roofs of a block into one. Tiles, shingles and thatch are darker and redder than the gravel of level roofs, so that colour tells how many of the roofs slope. Those are painted with two sides at 30 degrees, each in its own light, and a ridge that runs along the street or across it. Their rows are 22 m deep, and up to 0.3 of that is yard. Where the colour is that of grass, as on the walls of a fort, no houses are painted at all.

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
- How many roofs slope is told from a colour, and not from the map. Held against the houses that are cooked, it says 0.94 where 0.91 of the ground lies under sloping roofs (the tip of Manhattan in 1776), 0.43 for 0.47 (1850), 0.11 for 0.21 (1905), 0.51 for 0.53 (Staten Island today) and 0.03 for 0.02 (SoHo today). The next cook could write down the sort of roof of each block.
- A slope is painted on a flat solid. So a ridge does not stand out against the sky or the street behind it, and it throws no shadow.
- On an afternoon a block with painted houses is about a seventh darker than the even top that it has from further off, and up to a third darker where all of its roofs slope. That comes in between 11 and 3 km across.
- It costs more than a plain roof does. On the software chip a pixel of it takes about three times as long as one of a gravel roof. No laptop has measured it.

## What it changes

`kit/looks/rows.wgsl` and `kit/templates/building/rows.ts` are new. `kit/looks/buildings.ts`, `kit/templates/building/page.ts`, `kit/templates/building/dress.ts`, `kit/shaders/faces.wgsl`, `kit/shaders/lives.wgsl`, `engine/plan/plan.ts`, `engine/plan/lives.ts`, `engine/brain/lives.ts` and `engine/stages/ground/buildings.wgsl`. [look.md](../look.md), "The way down", and the [glossary](../glossary.md).

## How it is tested

- `tests/kit/rows.chip.test.ts` asks the chip for numbers. Every spot of a block lies on one lot. What the eye meets is what a walk in steps of a centimetre comes to. A picture is held against one with sixteen times as many pixels. A block keeps its colour on the whole, whether its houses are seen or not, and from one width to the next no spot changes by more than a little. A slope has the light of the spot that the eye comes down to on it, held against a walk in small steps. And the chip reads out of a page how the rows of each block lie, while every house keeps the number that its windows and its bricks are made from.
- `tests/kit/building/rows.test.ts`: rows fill a block from edge to edge, whichever way it lies, and its colour tells how many of its roofs slope.
- `tests/brain/sinking.test.ts`: the pages of what stands for others say so, and no other page does.
