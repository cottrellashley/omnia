# No square on a cape any more

29 December 2026. The thread that draws the ground.

**What was wrong.** On the south-western cape of Portugal lay a square of another tint, as wide as one pixel of the picture of the Earth is there, about 1.2 km. It was seen from 20 km down to where the ground close by takes over.

![The cape from 20 km and from 9 km, each before and after](../pictures/no-square-on-a-cape.jpg)

**Why.** Beside a shore the numbers that tell of snow and leaves are mixed out of land and water. So a pixel there reads them up to 2.8 pixels of the picture further from the shore, where the numbers are those of the land alone. Which way that is was told from the four pixels round the place. Within a square between four pixels this way hardly turns, and at the edge of the square it turns at once. Along an even coast nobody sees that. On a cape the shore turns, and one square read its leaves from the water on the other side.

**What changed.** The way is told from a pixel on each side of the place (`past_shore` in `engine/stages/surface/dated.wgsl`). So it turns evenly. Only a pixel so near to a shore reads the picture four times more, and none does from afar.

## How it was tested

- `tests/draw/by-date.chip.test.ts` draws a narrow cape whose land is like straw in winter. From one pixel of the picture to the next its colour changes less than twice as much as in summer, when only the grain of the paper is left. The code from before fails this at both widths: it changes by 11 and 13 steps of 255, where less than 6 and 8 is asked for.
- The cape of Portugal was drawn out of the cooked world on the software chip, from 20 km and from 9 km. The picture above shows both.
- The other tests that draw the globe from above pass, and no photograph changed.

No laptop has timed it.

## What is left

Today's coasts run straight from pixel to pixel of the picture of the Earth, so close by they have corners. Old coasts get capes by rule (`past_the_outline` in `engine/stages/surface/balls.wgsl`), and those of today do not yet.
