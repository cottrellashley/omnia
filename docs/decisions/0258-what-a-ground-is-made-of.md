# D-0258: A ground shows what it is made of

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that builds the way down into New York
- Raised by: a look at the way down, picture by picture. From about 8 m across to where the sample of a material opens, a lawn, a street and a flat roof were each one soft wash with nothing in it

## Decision

**Each ground shows what it is made of as soon as a pixel is small enough for it.**

| Ground | What shows, and how large it is |
|---|---|
| Lawn, pitch, marsh, field | Blades that lie over each other, 9 mm wide and 3 to 14 cm long |
| Street | The stones in its tar, 15 mm |
| Paving | Sand, stains, and the groove between two slabs, 5 cm wide with its edges |
| Bare earth | Crumbs, dark holes between them, and a stone here and there, 3 cm |
| Gravel, the bed of a railway, a flat roof under gravel | Loose stones, 30, 50 and 24 mm |
| Sand and rock | Grains and ripples, and layers with lichen on them |
| Floor of a wood, scrub | Leaves, 5 cm |
| Pier, sleepers of a railway | The grain of a board, with its nails |
| Hard court | Paint that many feet have worn |

A field also has rows now. Which of four it is goes by chance: corn that ripens to gold, a crop that stays green, hay, or open earth. Rails are polished steel on sleepers of wood.

**What shows is a factor, and its mean is 1.** The wash of a ground says its colour, as before. The pattern only shares that light out. So a ground gets neither lighter nor darker while somebody comes closer.

**It comes in little by little.** A blade begins to show when it is one pixel wide, and is whole at four.

**Its tones never jump.** The tone of a stone follows from the chance that its cell has, up and down. If it jumped anywhere, single stones would twinkle while somebody zooms: on a flat roof the least move changed one pixel in ninety.

**Each spot counts from a corner close by.** The place that comes again after 96 m tells how far it lies from there ([D-0228](0228-natural-ground-is-laid-out-of-prints.md)).

**It is cut out of the noise that the engine has anyway,** aslant, so that nobody sees where that begins again. No picture is loaded for it, and a page holds nothing of it.

## Why

A wall had its bricks and a tree its leaves (D-0092, D-0137), but whoever came down beside them saw a painted floor. Every part of the way down is to have a change of its own into its material, and the ground is the part that most ways end on.

The factor was measured on the software chip, sort by sort, and is divided by its mean. Before that, gravel was 0.63 times as bright from close by as from afar, leaves 0.70 and grass 0.83. Each of them would have darkened under the eye.

A number on the chip has seven digits. The pattern of the ground begins again after 6,144 m, and so far from its beginning two neighbours are half a millimetre apart. A blade of grass would be a stair there.

A picture of real grass was left aside. It would have to be loaded and held for each sort of ground, it comes again after a few metres, and it brings a light and a colour of its own that no theme can change.

## What it gives up

- A pixel of the ground reads the noise up to five times more, in pictures from close by only. From further off nothing is read. No laptop has measured what that costs.
- The shader of buildings has one more picture to read from, the cells of the noise. That makes 14 things that are handed to it.
- The sample that opens at the end has grains of its own. They are as large as those of the ground, but do not lie where those lay.
- Every 6,144 m the ground counts from its beginning again ([D-0228](0228-natural-ground-is-laid-out-of-prints.md)), and the patterns of the two sides do not go on into each other there. It is a line of cut blades, and shows from close by only.
- Water and ice are not among them. Each has a way of its own.

## What it changes

- `kit/looks/grounds-close.wgsl` is new and holds the patterns. `grounds.wgsl` uses one for each sort, and `roofs-close.wgsl` uses the loose stones and the worn stone.
- `engine/stages/ground/buildings.ts` hands over the cells of the noise.
- [look.md](../look.md), "A part has three looks".

## How it is tested

- `tests/kit/grounds.chip.test.ts` asks the chip for 14 grounds. Each is as bright on the whole as from afar, to within 8%, at pixels from 2 cm to 1.25 mm. Each shows what it is made of, and no single step of the zoom brings half of it.
- The same file holds that a pattern is as fine 6 km from its beginning as at it, and that two pages which count from corners of their own show the same ground.
- `tests/draw/on-land.chip.test.ts` tells one place in three ways, on a pavement and at the edge of a roof, and holds that the grains stay where they are.
- `tests/kit/walls.chip.test.ts` holds the roof.
