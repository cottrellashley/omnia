# D-0227: A picture from close by is told from its ground

- Date: 29 December 2026
- Status: accepted
- Decided by: the agents that bring the ages of the Earth into the block, build the way down into New York, and make its houses
- Raised by: three faults that were seen within one hour. The ice over New York lies 500 m over the sea, and from 2 km across down to a bubble in it, half of the picture was bare yellow ground. A pavement in Midtown lies 14 m over the sea, and lost its slabs and its shade from 8 m across on. In a picture of the roof of a tower the streets far below had no cover, and no light of their lamps at night

## Decision

**In a picture without depth, the middle is taken where the line of sight comes to the ground**, as high as that has risen by then ([D-0204](0204-the-ground-rises-out-of-the-picture.md)). The brain finds the place in the pages with heights that are held, before it works out anything else, and tells the whole picture from there.

**Nothing that is seen moves.** Such a picture is flat: whatever lies on one line of sight is seen at one point, and is equally large. Only the counting of what is nearer and what is further off begins at another place.

**The view stays as it is.** Only the picture knows of it. A link, a drag and a click say the same as before.

The middle stays where the view tells it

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

It was no matter of the ice alone. Washington Heights lies 80 m over the sea, and Todt Hill 125 m. Whoever came down to a leaf there by the wheel alone lost the ground on the way.

Three other ways were left aside.

- **To give the view the height by itself.** A view would then change without a person doing anything, and by when the pages come. D-0205 says why that is not done.
- **To draw the cover for the height of each piece of land.** Its picture would need as many layers as the land has heights.
- **To draw the cover beside the middle, where the ground is seen.** That mends the cover alone. For the streets below a roof it was built so first, and went out again.

## What it gives up

- The brain follows the line of sight down to the land in every picture of a ground. On the machine that builds, that took 0.04 to 0.07 ms of the 0.3 to 0.5 ms that the plan of a small world takes. No laptop has measured it.
- What a picture is told from changes when the heights come in. Nothing is seen of that but the cover, which appears.
- On a slope of more than about 1 in 5 the land at the edge of a picture still finds no cover. For that the cover would have to be drawn on the slope, and not on level ground.
- After a click on a high roof the roof lies far before the middle, and its depth has fewer digits than it had with the middle on it. On the roof of One World Trade Center, 417 m up, no pixel of a picture 30 cm across differs by that, and at 10 cm none by more than 1 of 255. What lies to the right and up of the middle has as many digits as before.

## What it changes

- A wall at the edge of a picture may have its foot past the edge of the pictures of the cover. At night it is lit as the ground is that lies nearest there, in `kit/shaders/cover.wgsl`.
- `engine/brain/on-land.ts` holds the rule, and what follows a line of sight down to the land. It asks every piece of ground on the body under the middle, also one that nobody told a size of. `scene.ts` tells the picture from there with `toldNearer` in `stand.ts`. `plan.ts` names the heights among what the picture rests on.
- [design.md](../design.md), "One surface, from orbit to a street".

## How it is tested

- `tests/brain/under.test.ts` looks at three small towns from 300 places each, at widths from 1 cm to 12 km, with views that tell the place up to 200 m too low or 300 m too high. An oracle follows the line of sight down to the land of the recipe. In half of all the middle lies there to within 2 cm, and never further off than the curve goes that runs through the heights of a page. It also goes up with the land of a town that begins while time runs.
- `tests/brain/high-ground.test.ts` lifts the ground of both tiny worlds by 60 m, and looks at 200 places from 0.5 to 256 m across with views that know nothing of it. The middle of each picture then lies on the ground, as the oracle finds it, and everything is seen where the oracle of the picture has it.
- `tests/draw/high-ground.chip.test.ts` lifts the land of the giants by 2 km. It draws a shore from 1,500, 300 and 30 m across, once with the height in the view and once without. The two pictures are the same.
- `tests/draw/middle.chip.test.ts` looks at a street from 7, 60 and 300 m over it, by day and at night. It is the same as from its own ground.
- `tests/draw/on-land.chip.test.ts` draws a pavement and the edge of a high roof, 25 and 1.5 m across, once with the height in the view and once with a view that puts it 50 m or more too low. The two pictures are the same, and there is land in them. Gates 1 to 3.
