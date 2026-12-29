# D-0116: A sample for every material of a town

- Date: 28 December 2026
- Status: accepted. How close the numbers of the looks come to the real things is judged by eye
- Decided by: the agent building change 0016
- Raised by: the owner's words "every asset we'll have their OWN animation transition for material scale detail then user can ALWAYS ALWAYS have an nice transition when they zoom". New York named thirteen materials, and only brick and water led anywhere

## Decision

**All towns take their materials from one place,** `content/matter/materials.yaml`. A town writes a record of its own only for something that no other town has. New York has none any more.

**Each of them has a first sample.** Brick, granite, wood, earth, turf, sand, gravel, steel, copper and glass each have one with a look of its own. Rock leads into granite. Concrete, asphalt, cut stone and roofing felt have a plain block for now, out of looks that were made for others.

**A sample need not be a block.** Earth has crumbs, roots and old leaves, turf has blades with drops of dew on them, and sand and gravel are heaps of loose grains. Each is made of real forms, so it throws real shadows. What lies less than a thirtieth of its reach under its face shows while it still lies in the ground.

**A look can say that something is bare metal.** Metal lets no light in, and mirrors what is round it in its own colour. The picture that holds which way things face had one number to spare: above 0 it is light of the thing's own, and below 0 it is how much of it is metal.

**What is clear can be a solid.** The look of glass follows the line of sight inside the block, bent as it goes in and mirrored where it cannot get out, until it looks out into the room. So a piece of a window has true edges, and is laid over the wall as any other block is.

**The light of a sample is matched by what is drawn of it.** While it lies in its surface, its light was multiplied so that the colour in its recipe came out as that of the surface. Now the mean of its face as it is drawn is taken in place of that colour. So a look can hold anything, and still begins as bright as the wall round it.

## Why

- A visitor who zooms in anywhere has to come into something. A plain block is better than an end, and a rich one takes its place without a word changed elsewhere.
- What a street is made of is the same in every town. With a copy in each folder, a better sample would reach only one of them.
- Glass laid over the picture, as skins and drops are, has no place in depth. So nothing could tell where a block of it ends and the wall begins.

## What it gives up

- A look that says it is metal cannot give light of its own too. Red-hot iron has to be told as something that glows.
- The shader that holds all looks has grown from 15 to 30 of them, and takes longer to build. It is built late, and no picture waits for it. How long it takes on a laptop is not measured.
- Earth, turf, sand and gravel are of many hundred forms. On the software chip they take two to three times as long to draw as the brick. No laptop has timed them.
- The green of the glass is three times as strong as was measured, because so small a piece would hardly show it. Its recipe says so.

## What it changes

`kit/looks/matter/`, `engine/stages/specimen/`, `content/matter/`, `content/cosmos/materials.yaml` and `content/new-york/`.

## How it is tested

- `tests/specimen/wall.chip.test.ts` holds the brick against the wall round it, in the Sun and in the shade, as before.
- The cook refuses a sample to which no way leads, and the whole block of our universe cooks with all of them.
- `check` refuses a town with a material that has none ([D-0213](0213-nothing-on-a-ground-is-a-dead-end.md)).
- Each sample was looked at from several sides, from the wall down to a fiftieth of its reach.
