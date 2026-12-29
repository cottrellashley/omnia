# D-0219: A picture is counted from the land in its middle

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that builds the way down into New York
- Raised by: a ride down to a pavement in the shade of a house. It turned bright and brown at a width of 50 cm. [D-0205](0205-a-view-keeps-how-high-its-place-lies.md) says why, under "What it gives up": nobody tells a view how high the land is where somebody comes in from afar

## Decision

**In a flat picture the middle lies on the land.** It is the place where the line of sight through the middle comes to the land, as high as that has risen by then ([D-0204](0204-the-ground-rises-out-of-the-picture.md)). The plan finds it in the pages with heights that are held, and counts everything from there: the ball, the cover, all that stands, the lamps and the depths.

**The view stays as it is.** It goes on telling the place that it told, at the height that it told. So no link, no drag and no flight changes, and no move follows from which pages are here.

**Nothing in the picture goes anywhere.** In a flat picture every place on the line of sight through the middle gives the same picture. So the plan may take the one that serves best.

The middle stays where the view tells it

- while the picture has depth, because then it says how wide everything is
- where no ground has risen in the middle of the picture, and past the rim of a ground
- while no height is known there. The land is drawn as high as the middle then ([D-0201](0201-the-land-is-a-net.md)), and nothing better can be said.

## Why

What covers the ground is drawn first, into pictures that reach a quarter further than the picture itself ([D-0200](0200-the-cover-as-lines.md)). It is drawn as if all of the ground lay as high as the middle. The land then looks there for what lies on it. An eye that leans back by 45 degrees sees something that lies 14 m higher 10 m further up. In a picture 60 m wide that is a sixth of it, and the land at the edge no longer finds its cover. In one 8 m wide it is more than the whole picture. Then no land was drawn at all.

In Midtown the streets lie 10 to 14 m over the ball. So whoever came there by the wheel or by a link saw this:

| Width | What was seen |
|---|---|
| 60 m and more | The land |
| 15 m | The land in the upper half, the bare ball in the lower one |
| 8 m and less | The bare ball alone: no slabs, another colour, and the shadows of something 14 m lower |
| 50 cm and less | The ball without any shade, because it lay outside the picture of the lamp |

It is the other way round after a click on a high roof. The middle then lies hundreds of metres over the streets beside it, and those are gone in the same way.

Three other ways were left aside.

- **Cover that reaches further.** At 50 cm it would have to reach forty times as far.
- **A height for the cover alone.** The ball that shows through the cover, the picture of the lamp and the order of the depths each count from the middle too. Each would need the same number once more.
- **The height of the land in the view.** D-0205 says why not: what a zoom makes of a view would then follow from the pages that are here.

## What it gives up

- The middle goes up and down a little along the line of sight as the view goes over hills, and once when finer heights come. Nobody sees that, but a test that reads how far something lies toward the eye has to count it in.
- On a slope of more than about 1 in 5 the land at the edge of a picture still finds no cover, as before. For that the cover would have to be drawn on the slope, and not on level ground.
- A picture rests on one more page with heights now and then, where a finer one than it asks for is still held.

## What it changes

- `engine/brain/on-land.ts` is new. It holds the rule, and what follows a line of sight down to the land, which `under.ts` had for itself. It asks every piece of ground on the body under the middle, also one that nobody told a size of.
- `engine/brain/stand.ts` can take the middle of a flat picture along the line of sight, and `scene.ts` does so for every plan. What `under.ts` tells is counted from that middle too.
- "One surface, from orbit to a street" in [design.md](../design.md).

## How it is tested

- `tests/brain/under.test.ts` looks at three small towns from 300 places each, at widths from 1 cm to 12 km, with views that tell the place up to 200 m too low or 300 m too high. An oracle follows the line of sight down to the land of the recipe. In half of all the middle lies there to within 2 cm, and never further off than the curve goes that runs through the heights of a page. Nothing has gone to a side.
- `tests/draw/on-land.chip.test.ts` draws a pavement and the edge of a high roof by three views of one line of sight that tell three heights. All three pictures are the same, at widths from 100 m to 1.5 m, and there is land in them.

Gates 1 and 2.
