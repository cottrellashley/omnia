# D-0227: A picture from close by is told from its ground

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that brings the ages of the Earth into the block
- Raised by: the ice over New York. It lies 500 m over the sea, and from 2 km across down to a bubble in it, half of the picture was bare yellow ground

## Decision

**In a picture without depth, the middle is taken where the line of sight comes to the ground.** The brain follows that line, which it does anyhow for what lies under the middle ([D-0211](0211-what-lies-under-the-middle.md)). Where the ground lies further from the middle than a twentieth of the width of the picture, the whole picture is worked out once more from there.

**Nothing that is seen moves.** Such a picture is flat: whatever lies on one line of sight is seen at one point, and is equally large. Only the counting of what is nearer and what is further off begins at another place.

**The view stays as it is.** Only the picture knows of it. A link, a drag and a click say the same as before.

It holds below 6 km. There the ground has come to its full height, and the picture has no depth any more ([D-0204](0204-the-ground-rises-out-of-the-picture.md)).

## Why

A view names a place on the ball. It says how high that place lies only after a click or a drag over a ground ([D-0205](0205-a-view-keeps-how-high-its-place-lies.md)). Whoever turns the wheel alone comes in with a middle at the level of the sea, and with the land high over it. From above 6 km nobody sees that. From close by the land then stands many widths before the middle. For the ice over Central Park that is 3 widths at 200 m across, and 700 at 1 m.

Three parts of the picture count from the middle.

- The cover of a ground is drawn flat, as if all of it lay as high as the middle, and it reaches an eighth of a picture beyond each side ([D-0201](0201-the-land-is-a-net.md)). Land that lies higher by more than some 0.18 widths takes its colour from beyond that edge, and so had none.
- The chip holds what lies up to 16 widths before the middle. What was nearer was cut off.
- Which pages are asked for, and how fine, follows from how far they are from the middle.

It was no matter of the ice alone. Washington Heights lies 80 m over the sea, and Todt Hill 125 m. Whoever came down to a leaf there by the wheel alone lost the ground on the way.

Two other ways were left aside.

- **To give the view the height by itself.** A view would then change without a person doing anything, and by when the pages come. D-0205 says why that is not done.
- **To draw the cover for the height of each piece of land.** Its picture would need as many layers as the land has heights.

## What it gives up

- Close to high ground, the brain works out twice what lies in the picture. No laptop has measured what that takes. On the machine that builds, it took 0.1 to 0.3 ms of the 1 to 2 ms that the plan of a small world takes.
- What a picture is told from changes when the heights come in. Nothing is seen of that but the cover, which appears.
- Between 12 and 6 km the picture still has depth, and is told from the middle that the view gives. High land there may still lack its cover at the edge of the picture. Nobody has seen it so far.

## What it changes

- `engine/brain/scene.ts` works out the scene again from the ground, with `toldNearer` in `stand.ts` and `landUnder` in `under.ts`. `plan.ts` names the heights among what the picture rests on.
- [design.md](../design.md), "One surface, from orbit to a street".

## How it is tested

- `tests/brain/high-ground.test.ts` lifts the ground of both tiny worlds by 60 m, and looks at 200 places from 0.5 to 256 m across with views that know nothing of it. The middle of each picture then lies on the ground, as the oracle finds it, and everything is seen where the oracle of the picture has it.
- `tests/draw/high-ground.chip.test.ts` lifts the land of the giants by 2 km. It draws a shore from 1,500, 300 and 30 m across, once with the height in the view and once without. The two pictures are the same.
- `tests/brain/under.test.ts` holds what lies under the middle against its oracle, as before. Gates 1 and 3.
