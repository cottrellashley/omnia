# D-0040: Which frame is in front, where the eye stands, and what stands in for a chosen thing

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It restates the first three rules of the frames in [D-0002](0002-the-view.md). One part is assumed until the owner confirms it: question 11 in [open-questions.md](../open-questions.md). [D-0041](0041-the-middle-of-the-picture.md) adds to the third rule: the ground of another body gets its pair anew as well. [D-0044](0044-where-two-rules-of-a-view-meet.md) says where the date converts nothing, and which origin is the nearest. [D-0048](0048-how-a-ball-changes-with-time.md) says where the join lies while a body changes. [D-0052](0052-the-build-waits-for-nobody.md) says what the marks of a crossing ask where another thing comes to stand in
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged plan, before the brain was built. Each fault was shown with the oracles and the tiny worlds

## Decision

**The ground comes in front at a width of 45 radii of its body.** Its disc is then 32 pixels across in a picture that is 720 pixels high. At exactly that width the stars are still in front. The size of the window and the quality in force have no say. So the frame in front follows from what is chosen, the date and the width, and from nothing else. The number is still a proposal.

**With the ground in front, the eye stands over the place that lies under the middle of the picture.** Where the pin follows the body of a thing on the ground, that is the thing's own place. Where the pin follows a place, or where a body itself is chosen, it is the place that the ground pair names. While the middle is still on its way to the pin, the place under it lies on the way between the two.

**A frame that comes in front gets its pair from the eye as it stands,** whether the width or the date brought it there.

- By the width, the pair is converted at the date on which the zoom passes the join.
- By the date, it is converted at the instant at which a chosen body gains its ground or loses it. Going back over that instant undoes it.
- Where the width and the date change in one step, the date goes first.
- A view may have the ground in front and give no pair for it. The pair is then converted at the date of the view, and written down before the date moves.

**What is chosen never changes with the date.** While the chosen thing is not there, the view says so, and something may stand in for it.

| The date | What stands in |
|---|---|
| Before its start | The nearest thing that it came from and that is there: the one that lies the fewest steps back. Of several, the one that gave the largest share, and the first that the recipe names where no share is larger |
| From its end on | What its recipe says it became, and what that became in turn. Where the last of these is gone too, the view stays where that was |
| Either, where that gives nothing | Nothing. The view stays at the place where the chosen thing was or will be, and shows what lies round it |
| Either, where that place is not there either | Its parent. A place in space is there while the parent is, and a place on the ground while the body under it is a ball |

The pin goes to the middle of what stands in. The width, the date and both pairs of angles stay as they are, so the chosen thing is seen as before when the date comes back to its life.

## Why

- **The join.** It was given as 32 pixels, so it depended on the window and on the quality. The planet of the first tiny world, seen 229,356 km wide, is 40 pixels across in a picture 720 pixels high, and 27 in one 480 high. The first shows the side that the ground pair names, and the second the side that the stars' pair names. A resized window, or a laptop that lowers its quality, would have turned the globe.
- **The eye.** With the town of the first tiny world chosen in its first view, the eye stood over the ground pair, 11.9° away from the town. The one fixed tilt (R12) is measured at the middle of the picture, so every town would have been seen from an angle of its own.
- **The missing pair.** The third stop of the second world's journey has a disc 336 pixels across in a picture 720 high, and no ground pair. The oracle stopped there.
- **The choice.** The design said that the chosen thing stays chosen, and gate 2 tests it. It also said that a thing passes to its successor, or to its parent, when it ends. If the choice moved on with the date, running the date back would come to another thing.

## What it gives up

- The disc at the join has another size in pixels in every window: 48 where the picture is 1080 pixels high.
- Two bodies that become one lie at two places, and the picture jumps at that instant from the one to the other. The happening between them is what has to be shown there.

## What it changes

`docs/design.md`: "Three frames", and "Four sorts of crossing in time". `docs/limits.md`: the join between the stars and the ground. `docs/open-questions.md`: question 11. The comments in `contract/view.ts` and `contract/things.ts`. `docs/changes/0013-system-and-first-crossings.md`. The oracles in `tests/oracles`.

## How it is tested

The brain is held against the oracles, for gates 1 and 2.

- `about.ts` says what a view is about at a date. It agrees with a world whose lives are worked out by hand, and with both tiny worlds one tick before, on and after their births and ends.
- `pin.ts` says which frame is in front, where the pin is, and where the eye stands. The eye stands straight above a town on every date of its plate, whatever the ground pair names. A missing pair gives the eye that the stars have, over a pole as well.
- Every view that the two tiny worlds give has a frame, a pin and an eye.
- One test holds the 45 radii against the 32 pixels.
- Change 0013 films a body that gains its ground, for gate 4.
