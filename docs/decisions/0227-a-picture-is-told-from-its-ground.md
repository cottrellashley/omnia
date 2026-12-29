# D-0227: A picture from close by is told from its ground

- Date: 29 December 2026
- Status: accepted
- Decided by: the agents that bring the ages of the Earth into the block, build the way down into New York, and make its houses
- Raised by: three faults that were seen within one hour. The ice over New York lies 500 m over the sea, and from 2 km across down to a bubble in it, half of the picture was bare yellow ground. A pavement in Midtown lies 14 m over the sea, and lost its slabs and its shade from 8 m across on. In a picture of the roof of a tower the streets far below had no cover, and no light of their lamps at night

## Decision

**In a picture without depth, the middle is taken where the line of sight comes to the ground**, as high as that has risen by then ([D-0204](0204-the-ground-rises-out-of-the-picture.md)). The brain finds the place before it works out anything else, and tells the whole picture from there. It goes by the very heights that the picture draws its land with, which are coarser from further off. So the middle lies on what is seen, and the rule reads no page that the picture does not ask for anyway.

**Nothing that is seen moves.** Such a picture is flat: whatever lies on one line of sight is seen at one point, and is equally large. Only the counting of what is nearer and what is further off begins at another place.

**The view stays as it is.** Only the picture knows of it. A link, a drag and a click say the same as before.

The middle stays where the view tells it

- in a picture more than 32 times as wide as it is from there to the land. At 16 times the middle is on the land, and in between it goes there without a jerk
- while the picture has depth, because then it says how wide everything is
- where no ground has risen in the middle of the picture, and past the rim of a ground
- while no height is known there. The land is drawn as high as the middle then ([D-0201](0201-the-land-is-a-net.md)), and nothing better can be said.

## Why

A view names a place on the ball. It says how high that place lies only after a click or a drag over a ground ([D-0205](0205-a-view-keeps-how-high-its-place-lies.md)). Whoever turns the wheel alone comes in with a middle at the level of the sea, and with the land high over it. From afar nobody sees that. From close by the land then stands many widths before the middle. For the ice over Central Park that is 3 widths at 200 m across, and 700 at 1 m. After a click on a high roof it is the other way round, and the streets beside it lie hundreds of metres below the middle.

Four parts of the picture count from the middle.

- The cover of a ground is drawn flat, as if all of it lay as high as the middle, and it reaches an eighth of a picture beyond each side ([D-0200](0200-the-cover-as-lines.md)). Land that lies higher or lower by more than some 0.18 widths takes its colour from beyond that edge, and so had none.
- The chip holds what lies up to 16 widths before the middle, or as far as the highest building reaches. Land that was nearer was cut off.
- The picture that a lamp has of all that stands in its way lies round the middle. What was outside of it had no shade.
- Which pages are asked for, and how fine, follows from how far they are from the middle.

**In a wide picture none of that matters, and the middle stays.** The land lies near enough to it there. The ball shows through the cover of a ground on the way in, and along its rim at every width. Where the middle is at the level of the ball, each pixel of the ball is one pixel of the picture. If the middle went up by a third of a pixel, the ball would be blurred by that. Along the rim of a made-up town single pixels then were up to 56 of 255 steps off.

It was no matter of the ice alone. Washington Heights lies 80 m over the sea, and Todt Hill 125 m. Whoever came down to a leaf there by the wheel alone lost the ground on the way.

Three other ways were left aside.

- **To give the view the height by itself.** A view would then change without a person doing anything, and by when the pages come. D-0205 says why that is not done.
- **To draw the cover for the height of each piece of land.** Its picture would need as many layers as the land has heights.
- **To draw the cover beside the middle, where the ground is seen.** That mends the cover alone. For the streets below a roof it was built so first, and went out again.

## What it gives up

- The brain follows the line of sight down to the land in every picture from close by. For that it looks once more which tiles of the land the picture shows. On the machine that builds, this took 0.06 to 0.15 ms of the 0.2 to 0.9 ms that the plan of a small world takes there. In a wide picture it takes 0.001 ms. No laptop has measured it.
- What a picture is told from changes when the heights come in. Nothing is seen of that but the cover, which appears.
- On a slope of more than about 1 in 5 the land at the edge of a picture still finds no cover. For that the cover would have to be drawn on the slope, and not on level ground.
- After a click on a high roof the roof lies far before the middle, and its depth has fewer digits than it had with the middle on it. On the roof of One World Trade Center, 417 m up, no pixel of a picture 30 cm across differs by that, and at 10 cm none by more than 1 of 255. What lies to the right and up of the middle has as many digits as before.

## What it changes

- A wall at the edge of a picture may have its foot past the edge of the pictures of the cover. At night it is lit as the ground is that lies nearest there, in `kit/shaders/cover.wgsl`.
- The ball that shows through the cover of a ground is laid at the height of that cover, in `engine/stages/surface/balls.wgsl`. Each place shows the spot of the ball that lies right under it. Before, it was the spot that the eye would see if it looked past the land at the bare ball. For a view of a hill 95 m high that lay 95 m beside, and on the ice it would be more than 1 km. The test that holds how light such a picture is while it moves sees other spots since then, so its bound goes from 0.5 to 0.6 of a step ([D-0169](0169-the-ball-under-the-ground.md)). With the old spots it was over 0.5 as well, at one of ten places.
- `engine/brain/on-land.ts` holds the rule, and what follows a line of sight down to the land. It asks every piece of ground on the body under the middle, also one that nobody told a size of. `scene.ts` tells the picture from there with `toldNearer` in `stand.ts`. `plan.ts` names the heights among what the picture rests on.
- [design.md](../design.md), "One surface, from orbit to a street".

## How it is tested

- `tests/brain/under.test.ts` looks at three small towns from 300 places each, at widths from 1 cm to 12 km, with views that tell the place up to 200 m too low or 300 m too high. An oracle follows the line of sight down to the land of the recipe, and to its mean where a picture from further off draws it from coarser tiles. From close by the middle lies there, in wide pictures it stays, and in between it is as far on its way as the oracle says. In half of all that holds to within 2 cm, and never less well than the curve goes that runs through the heights of a page. No page is read that the land in the picture is not drawn from. The middle also goes up with the land of a town that begins while time runs.
- `tests/brain/high-ground.test.ts` lifts the ground of both tiny worlds by 60 m, and looks at 200 places from 0.5 to 256 m across with views that know nothing of it. The middle of each picture then lies on the ground, as the oracle finds it, and everything is seen where the oracle of the picture has it.
- `tests/draw/high-ground.chip.test.ts` lifts the land of the giants by 2 km. It draws a shore from 1,500, 300 and 30 m across, once with the height in the view and once without. The two pictures are the same.
- `tests/draw/middle.chip.test.ts` looks at a street from 7, 60 and 300 m over it, by day and at night. It is the same as from its own ground.
- `tests/draw/rising.chip.test.ts` holds the rim of a ground to the bounds that it had. It draws a hill 95 m high from 7 and 5.5 km across, with the ball showing through its cover, once with the height in the view and once without. The same spots of the ball lie under it.
- `tests/draw/on-land.chip.test.ts` draws a pavement and the edge of a high roof, 600, 25 and 1.5 m across, once with the height in the view and twice with a view that puts it 20 m or more too low. The pictures are the same, and there is land in them. Gates 1 to 3.
