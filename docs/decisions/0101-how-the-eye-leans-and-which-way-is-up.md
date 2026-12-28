# D-0101: How the eye leans back on the way in, and which way is up

- Date: 28 December 2026
- Status: accepted for how the eye leans, and assumed until the owner confirms for one heading to each piece of ground (question 12)
- Decided by: the agent that builds change 0015
- Raised by: requirement R12, one fixed angle over the ground, and by [D-0100](0100-a-piece-of-ground.md), which says from which side a piece of ground is seen

## Decision

**The lean follows from the width.** The eye looks straight down until the view is as wide as the first of two widths. By the second it has leaned back by 45 degrees, and it never leans further. In between, each doubling of the width counts alike, and the lean begins and ends gently. Among the stars the eye never leans.

**The two widths** are data of the body, its `tilt`. Without them they are 0.1 and 0.004 of the radius of its ground, where that is smallest. The first may never be more than 0.1 of that radius, because in a wider view the picture still has perspective. The check of the recipes refuses more. While a ball is smaller than that, as before its ground is whole, both widths are smaller by as much.

**So no view of its own has both a lean and perspective.** The picture has gone flat by the width at which the eye begins to lean ([D-0090](0090-space-is-seen-in-perspective.md)). Only a click on the ground from something in space that is close by leaves perspective over there, for up to four doublings. Meanwhile the lean counts for as much as the picture is flat. So an eye that looked straight down goes on doing so, what is in the middle stays there, and the lean comes in as the depth goes.

**What is in the middle stays there.** Over a mere place that is the ground under the eye, as high as the ball. Over a thing on the ground it is the thing itself, at the height that it lies at. The middle of the picture lies at that height, the width counts there, and the eye goes round it as it leans. So a brick high up in a wall is in the middle of the picture on all of the way in. A height counts for as much as the ground has risen by then ([D-0204](0204-the-ground-rises-out-of-the-picture.md)).

**A ground that comes or goes** brings the lean with it, by as much as there is of the ground. Where a ground is there at once, the eye leans at once. So that the eye has the time to lean, the ground of a chosen body is in front all through such a change, from the width on at which the eye begins to lean. In a wider view the stars are, as in [D-0048](0048-how-a-ball-changes-with-time.md).

**Up is north,** until a piece of ground with a heading comes near. The heading holds as far as 1.5 widths of the picture beyond its edge, and beyond the height of the tallest thing on it, because so far something there can show. From 6 widths on, north is up. Between two pieces of ground, up goes over from one heading to the other while the two are as near to within half a width. The heading comes in with the lean.

**Which grounds there are** the outside of the body tells, as `headings`. So the way that is up is known before any other page is here, and no page that comes turns a picture.

**What a click left over of a turn** turns the ground under the eye, and then the eye leans. So what stands on the ground always stands upright in the picture. After a click on another body, the pair of the ground names the place from which the eye sees the same picture with the lean that it has there.

**A drag** moves the ground so that the place under the hand stays under the hand. From where the hand has gone to, the line of sight leads on until it meets the ground, and so far does the ground go. An eye that leans sees the ground shortened upward, so a hand that goes up moves it by 1.41 times as much at 45 degrees. Up is that of the picture, also where a click has left the picture turned. The one rule holds for a picture with perspective as well. Beside a pole, too, a hand turns the picture by no more than one turn for each width.

All of these numbers are proposals. How they look has not been judged yet.

## Why

Everything follows from the place under the eye, the width and the date. So every way to a view ends in one picture, which gate 1 asks for.

Had the eye leaned about the ball, a town at a height of 37 m would leave a picture that is less than about 50 m wide. A turn about the line of sight could not have kept a picture through a click on another body, because no place has north up in every such picture.

Had the lean come in full at a click from space, the eye would have had to go round the ball to get there. From straight above, a town that was clicked from 0.02 radii up went behind the eye on the way in. A click on the body itself ended 2,381 km from the place that had been in the middle, on a globe as large as that of the first tiny world. Now both stay in the middle all the way.

Had the stars stayed in front of a chosen body until its ground was whole, all of the lean would have come at once with the ground.

Had the width counted on the ball below a thing, a flight to that thing would have ended before it or behind it by as much as the thing is high.

## What it gives up

- A mere place has no height of its own yet, so the eye leans about the ground as if that lay as high as the ball. Below 6 km, where the lean and the rise are done, whatever is in the middle stays there on the way in. Above that a street that nothing stands for goes up in the picture, by about 0.7 times as far as the land lies high. On land 1,600 m up that comes to 0.2 widths at 6 km. The same happens over four doublings after a drag has let go of a chosen thing that lies high. To mend both, a view has to keep the height of its place.
- An eye that looks aslant at something low over a ground sees that ground at another angle than the view does that a click on it leads to. On the way in it goes round the middle of the ball. Seen 20 degrees aslant from 0.005 radii up, or 30 degrees aslant from 0.03, a town that was clicked goes behind the eye for a while. A click on the body itself ends over another place than the one in the middle. That was so with D-0090 alone as well. But whatever is reached from leaning ground is seen aslant, so it comes up more often now. No block has anything that flies so low yet.
- While a picture goes from a heading back to north, it turns about its middle. There, a place at the edge of the picture leaves the hand a little.
- Without a ground on it, a pole is still a place about which north turns. Every rule for north has one such place on a ball. A rule that puts it elsewhere is not built.
- The outside of a body grows by about 80 bytes for each piece of ground on it. A body with thousands of towns needs headings for whole regions first, which question 12 is about.
- Where two pieces of ground with different headings overlap, the picture shows a mean of the two. No check refuses that yet.

## What it changes

- `contract/`: `tilt.ts` says how near a heading holds. The outside of a body gains `tilt` and `headings`. The check of recipes gains one rule.
- `cook/outside/outside.ts` writes both.
- `engine/brain/`: a new file `lean.ts`, and `stand.ts`, `showing.ts`, `hand.ts` and `round.ts` use it. The eye of a plan gains `tilt`, and its `turned` is the heading over a ground.
- [design.md](../design.md), "Three frames", "Depth in space" and "One surface, from orbit to a street", and [glossary.md](../glossary.md).
- [D-0048](0048-how-a-ball-changes-with-time.md): where the ground of a chosen body comes or goes, it is in front close by.

## How it is tested

`tests/oracles/lean.ts` has the same rules in exact numbers, and `tests/brain/stand.test.ts` and `moves.test.ts` hold the engine against it. `tests/brain/lean.test.ts` holds the lean, the heading, a drag at any spot of the picture and in one that a click has turned, and that nothing jumps over 1,000 random zooms and drags. It also puts something 10, 100 and 400 km over each town. A click from the ground to that and one back move nothing, and on the way in the lean comes as the depth goes. `tests/brain/lost.test.ts` holds that no view of its own has both. `tests/oracles/hand.test.ts` works a drag by hand, and `tests/oracles/moves.test.ts` goes over every instant at which the ground of a body comes or goes. How high anything on a ground reaches, `tests/oracles/heights.ts` works out from the recipe, and the cook has to tell the same number. The bad examples are in `tests/contract/bad/parts.yaml`. Gates 1, 2 and 4.
