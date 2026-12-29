# D-0175: One paint for every scale, laid by the pass of light

- Date: 28 December 2026
- Status: accepted. The look itself is the owner's, who chose ink and colour on 28 December 2026
- Decided by: the agent that keeps the look of the ground
- Raised by: change 0020. The globe laid the strokes of its water by itself, and the city close by had flat water and no grain

## Decision

**The pass of light lays the paint, and no stage does.** The paint is the grain of all washes and the long strokes on water. So the globe, the ground close by, and whatever stands on it have the same paint, and it cannot change where one stage gives over to the next.

**The paint lies on the ground and keeps its size in the picture.** Each of its four patterns lies there in two sizes, one twice as large as the other. As the view comes closer, the smaller one takes over, within a fifth of the way on which the width halves. The four do so in turn, and never two at once. So most of the paint always stays as it is. The machine of the visitor works out in 64 bits where the middle of the picture lies on each pattern, and the chip adds only the little way from there. So the paint never trembles, from 1,900 km across down to a wall.

**A stage only tells what is water, and how near the shore is.** It does so by how smooth the ground is, which it has told all along. The stage of the ground finds a shore in the pictures of the cover, wherever water ends: at a bank, at a pier, or under a bridge.

**The ground tells how strong the ink is that lies on it.** Coasts, rivers and borders on a globe, and the line of a shore close by, are told as a number, where the globe used to mix black into its colour. The light lays the ink of the theme there. So a shore is gold where the ink of the theme is gold.

**Dark ink gets darker as night falls.** The washes of the night are as dark as ink is by day, and its lines would be lost on them. At night a fifth of its light is left, on a shore as round a house. Light ink stays as it is.

## Why

A visitor goes from the globe down to a street in one zoom. Two shaders with a paint of their own each would have to agree on every number, at every width, and any difference would show as a change of the look on the way.

## What it gives up

- The light reads the brick of pattern 2 times for each pixel, and 2 times more on water. While one of the patterns goes from size to size it is one reading more. The stage of the globe reads the brick 2 to 6 times less than before. No file of numbers holds what either costs a laptop.
- The paint is worked out for the one ground in the middle of the picture. Another body that is drawn in ink at the same time would have no grain. There is none today.

## What it changes

`kit/looks/paint.ts` holds the sizes, `kit/shaders/paint.wgsl` lays the patterns, and `engine/shared/paint.ts` finds where they lie. The strokes are gone from `kit/shaders/mapped.wgsl` and `kit/looks/grounds.wgsl`. The third picture of the cover has a second number for the ink of the globe. "The paint has a grain" and "Water" in [look.md](../look.md) say it too.

## How it is tested

`tests/draw/paint.test.ts` follows spots of the ground from one picture to the next. They keep their place on every pattern while the view moves, nothing changes where one size gives its place to the next, and no two patterns do so at once. `tests/draw/on-the-ground.chip.test.ts` lays two pictures over each other that lie a few pixels apart, and finds the ink along a shore. `tests/kit/drawn.chip.test.ts` holds the colours of the water in every theme.
