# D-0205: A view keeps how high its place lies

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: [D-0101](0101-how-the-eye-leans-and-which-way-is-up.md), under "What it gives up". A place that nothing stands for had no height of its own

## Decision

**A view may say how high the place lies that its ground pair names,** as `height` beside that pair: in metres over the ball of the body, and less than 0 for below it. The middle of the picture lies at that height, just as it lies at the height of a chosen thing. The height counts for as much as the ground has risen by then ([D-0204](0204-the-ground-rises-out-of-the-picture.md)). Without it, the place lies on the ball.

**A click and a drag set it, and nothing else does.** Where the same ground was in front and had begun to rise, the place that they name lies as high as the middle of the picture did before. So a drag that lets go of a town leaves the height of the town to the place under the eye. In a wider picture nothing has risen, so the place gets no height there.

**A zoom and another date leave it as it is.** So the way out and back in gives the same picture, and so does another date and the way back.

**A link holds it,** as in `height=16.3`. A height without a ground pair is refused.

## Why

In the first recipe of Lower Manhattan the town lies 16 m over the ball. Whoever looks about in it lets go of it, because the first drag takes its middle out of the picture. Then the view was about a place on the ball, 16 m under the streets. The eye leans by 45 degrees, so the two pictures differ by 0.7 times that height. That was left over, and wore off over the next four doublings. So the streets went up in the picture as somebody came closer: by 0.6 of its height, from 300 m down to 19 m.

Three other ways were left aside.

- **Another place on the ball,** the one at which the line of sight comes through it. The eye would then turn by a small angle at each such drag. A click would no longer leave the picture as it is.
- **The height of the land from its pages.** What a drag makes of a view would then follow from which pages are here. A move is a plain function from one view to the next.
- **To keep what is left over for ever.** It counts in widths of the picture, so on the way in it would grow without an end.

## What it gives up

- Nobody tells the view how high the land is where somebody comes in from afar, to a place that nothing stands for. So high land still goes up in the picture between 600 and 6 km, as D-0101 says. From 6 km down it stays.
- After a drag over hills, the height is still that of the place where the first drag began. Nothing slides because of that. Below 6 km the picture is flat and the eye leans no further, so a zoom keeps what is in the middle there, however high the view counts it.

## What it changes

- `contract/view.ts`: the angles of a view gain `height`. `contract/link.ts` writes it and reads it.
- `engine/brain/`: `stand.ts` puts the middle of the picture at that height, and `showing.ts` and `hand.ts` set it at a click and at a drag.
- [design.md](../design.md), "The view", "Three frames" and "One surface, from orbit to a street", and [glossary.md](../glossary.md).

## How it is tested

The oracles hold the same rule in exact numbers, and random views of all their tests have heights from 10 km under the ball to 10 km over it. `tests/brain/lean.test.ts` lifts the town of each tiny world to 2,000 m, and drags until it is let go, at a width of 9 km, 1 km and 100 m. What is in the middle then stays within a millionth of a width there, over five doublings of the way in. `tests/contract/link.test.ts` holds the link. The bad example is in `tests/contract/bad/exact-views.yaml`. Gates 1 and 2.
