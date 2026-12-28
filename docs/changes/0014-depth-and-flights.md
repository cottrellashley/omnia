# Change 0014: Depth in space, the glide and flights

- Milestone: 1, part 1a. It comes after change 9 and before change 13
- Needs: change 9 for the depth, and change 11 for the actions
- Needs the owner: no. It is the first to build on one assumed answer: what goes clear in front of the eye ([open-questions.md](../open-questions.md), question 32)
- Gates it moves: 1, 2, 4 and 10
- Built so far: all that stands under "Depth" below, and of "Moving" the glide, the pick, flights with time running, the change of pace, and the page with its names, its ruler and its line of time. The straight way of a flight comes next

## Why

The owner wants moving about in Omnia to feel as it does in Cosmoscope, from the planets up (R37). Most of that feel is depth, and most of the rest is how a move starts and ends. Both are decisions of the brain, so both can be built and proved without a graphics chip.

## Build

**Depth**, by [D-0090](../decisions/0090-space-is-seen-in-perspective.md), in the oracles, `contract`, `engine/plan` and `engine/brain`.

- How much perspective a picture has, by its width and the ball that it is about.
- What is seen where, and what lies in the picture. The width at a thing, for every rule that compares the two.
- The tiles of a globe as far as its horizon.
- What goes clear because the eye would fly into it.
- The width that is measured anew when another thing is chosen, and how much perspective is left over from before.
- The way between two stops of a journey.

**Moving**, by [D-0091](../decisions/0091-how-moving-feels.md), in `engine/brain`, `contract`, `engine/act`, `engine/run` and `apps/omnia`. The parts in the brain are plain functions with no clock of their own.

- The glide of a zoom and of a drag.
- What is picked: a field of the view, an action beside `choose`, and the first step in that goes to it.
- A flight to a thing, and one to a width, with time running on the way.
- How one pace goes over into the next.
- The ruler with named steps, a card for the picked thing with "Fly here", and the ring round it. [D-0096](../decisions/0096-what-stands-round-the-picture.md) says what else stands round the picture.

**The code that comes from OpenSpace** says so, by [D-0093](../decisions/0093-what-is-taken-from-openspace.md). The first piece brings `NOTICES.md` with it, and the check that holds the files against that page.

## Tests

- Those of D-0090 and of D-0091, against the oracles and against properties that must always hold.
- With no perspective, every plan is the one that it was before this change.
- A flight between any two things of both tiny worlds has no jump from one picture to the next, with time at rest, at each named pace, and backward. Any input but a new pace ends it, and the view that is left is the very one that was seen.
- A flight over the distances of the paper of 2017 ([D-0094](../decisions/0094-openspace-is-the-main-reference.md)): from the moon of one planet to the moon of another, 1.65 billion km away, there and back, while time runs.
- A recorded session with glides and flights, replayed as actions, gives equal settled plans.

## Done when

- In both tiny worlds a person can pick a thing, fly to it, zoom, turn and change the pace, in the page of change 11, and every plan on the way is the one that the oracles give.
- The one command is green.

## Do not

- Do not add a way to move that is no zoom, no turn and no date. A flight is a zoom and a turn.
- Do not draw anything new. The drawing reads the number for perspective from the plan.

## Read first

[design.md](../design.md): "How a person moves", "Depth in space". Decision notes [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0047](../decisions/0047-a-drag-and-the-place-under-the-eye.md), [D-0050](../decisions/0050-what-a-journey-shows-between-two-stops.md), [D-0090](../decisions/0090-space-is-seen-in-perspective.md), [D-0091](../decisions/0091-how-moving-feels.md), [D-0093](../decisions/0093-what-is-taken-from-openspace.md) and [D-0094](../decisions/0094-openspace-is-the-main-reference.md).
