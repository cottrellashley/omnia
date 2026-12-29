# D-0117: A surface gives way to its sample

- Date: 29 December 2026
- Status: accepted. The widths are proposals, judged by eye on stills. No laptop has measured what it costs
- Decided by: the agent building change 0016
- Raised by: a film of the way in on the owner's Mac. The wall went from full light to near black within one doubling of the zoom, and the block stood out against it as a small dark square

## Decision

**The surface takes on the look of its sample.** From a width of 18 reaches on, the grain of the block shows where its face lies. By 11 reaches it has spread over the whole picture. The surface keeps its own colour, its shadows and its joints, because its light is only multiplied with that grain. What has another colour than the face, such as a joint, takes on only what is light and dark in it.

**Then the surface sinks back round the sample.** Up to 7 reaches it lies a hair over the face, so no edge can be seen. From there to 2.7 reaches it goes down by one reach. So the block comes out of the wall, throws a shadow on it, and is darker where the two meet.

**A heap comes out of its ground in the same way.** Sand, gravel and turf have no flat face that all of a ground could look like. So their recipes say how the ground looks round them, from 45 reaches on ([D-0118](0118-the-ground-round-a-heap.md)). Where a recipe says nothing, the ground keeps the look that it had, shows the shadows of what comes out of it, and sinks.

**Behind it lies the dusk of that surface, and never the dark.** The light on the surface closes to a soft pool round the sample. Outside that the picture goes over to the colour of the surface, half of it grey, and dim.

**The first sample keeps the colour of the very surface that it is cut from.** Whatever of it has the colour that its material shows outside takes on the one that this wall has. So a yellow brick opens into a yellow brick, and what lies inside a painted board is still wood. The brain reads that colour out of the page of the building, for a wall and for a roof. Of a street, a lawn or the rim of a roof nobody tells it yet, and there the sample has the colour of its recipe.

**What nobody tells it, the picture does, as long as that is a matter of light.** The sample gets as much red, green and blue as the surface round it has on the mean. That is right for a wall in the shade or in a low sun, whose light is more blue or more orange. It is wrong for a green sod in dry grass. Dry grass gives far more red and blue for its green, and dyed like that the brown earth of the sod was magenta, and so was the ground round it. So where the green alone falls behind, the sample gets as light as the surface and keeps its own colours, and the surface takes on only what is light and dark in it. That begins where the green is 1.3 times too little for the red and the blue, and is whole at 1.8 times. Both are judged by eye.

![Nine pictures on the way from a brick wall 23 cm across into one brick. The wall takes on the grain of the brick, sinks back round a small block and goes into a warm dusk, and the block is left standing alone](../pictures/from-a-wall-into-its-brick.jpg)

*From a wall into its brick, at widths of 23 cm down to 1.25 cm. A plain wall stands in for the real one, and in the last two pictures a visitor has turned the block. Drawn on the software chip.*

**Everything follows from the width of the view,** so the way out is the way in backwards. The widths count in reaches of the sample. The block of brick reaches 12.5 mm, and its last column is in centimetres.

| | From | To | For the brick |
|---|---|---|---|
| The grain of a block comes in | 18 | 9 | 22.5 to 11 cm |
| It spreads from the middle over the whole picture | 18 | 11 | 22.5 to 14 cm |
| The grains of a heap come in | 45 | 28 | |
| They grow from the middle to the whole heap | 12 | 6 | |
| The dusk comes in | 15 | 4 | 19 to 5 cm |
| The light closes to a pool round the sample | 9 | 3 | 11 to 3.8 cm |
| The surface sinks back by one reach | 7 | 2.7 | 8.8 to 3.4 cm |
| The block lets go of the joints and shadows that lay on its face | 6 | 4.2 | 7.5 to 5.3 cm |
| The last of the surface goes | 3.9 | 2.6 | 4.9 to 3.3 cm |
| The sample goes over to a light, a perspective and a lens of its own | 4.6 | 2.4 | 5.8 to 3 cm |
| The turn of a visitor begins to count, and counts fully | 3 | 1.8 | 3.8 to 2.3 cm |

## Why

- A small square of something else in the middle of a wall says that the wall and the block are two things. Where the whole wall turns into what the block is made of, there is no square to see.
- The light falls over two doublings of the zoom now. In stills of the brick the mean of the picture goes from 157 of 255 to between 81 and 88. Before, it fell to 53 within one.
- The bricks of New York alone are brown, red, pale and white, and its steel is painted in as many colours. A sample for each would be the same work many times.

## What it gives up

- Between 18 and 2.6 reaches the look of the sample is worked out for every pixel of the picture. On the software chip such a picture takes as long as one that the block fills.
- The surface counts as a flat one that goes on for ever. Near the corner of a house the grain shows on whatever lies past the corner too, until that has gone into the dusk.
- Only what has just the colour of the outside is coloured anew. The grains of sand in a yellow brick are those of the red one.

## What it changes

[D-0112](0112-the-way-into-a-specimen.md), which told this step before, and still tells all the others. [design.md](../design.md), "Crossings". [limits.md](../limits.md): a block begins to show at 18 reaches. `contract/way-down.ts` says whether the first sample is a block, and `contract/specimen-page.ts` which of its forms that is. `engine/brain/under.ts` finds the colour of the wall with the wall. `engine/brain/matter.ts`, `engine/plan/samples.ts`, `engine/stages/specimen` and `kit/looks/matter`.

## How it is tested

- `tests/brain/matter.test.ts`: nothing of a surface that has gone comes back, the grain covers the picture before the surface sinks, the colour stays with the first sample and goes no further down, and no number jumps.
- `tests/specimen/wall.chip.test.ts` draws it on the software chip, for a wall and for a heap. All of the wall takes on the grain and keeps its light, the brick keeps the colour of its wall, the dusk has that colour too, small steps of the zoom change little, and dry grass does not turn magenta round a green sod.
- `tests/brain/under.test.ts` holds the colour of a wall and of a roof against an oracle that reads the recipes.
- They belong to gates 3 and 4.
