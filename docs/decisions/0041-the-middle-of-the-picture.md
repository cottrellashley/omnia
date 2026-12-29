# D-0041: Where the middle of the picture is, and what a click leaves over

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to [D-0002](0002-the-view.md), gives the widths that the sixth rule of [D-0017](0017-places-up-and-tiles.md) left open, and adds a case to the third rule of [D-0040](0040-what-is-in-front-and-what-stands-in.md). [D-0024](0024-what-shows-on-the-way-in.md) says when the top of the picture turns, [D-0025](0025-what-a-click-keeps-and-what-a-plan-holds.md) what a click keeps in detail, [D-0044](0044-where-two-rules-of-a-view-meet.md) what holds where two of these rules meet, and [D-0047](0047-a-drag-and-the-place-under-the-eye.md) how far a drag goes and when a thing is let go. One part is assumed until the owner confirms it: question 27 in [open-questions.md](../open-questions.md)
- Changed by: [D-0091](0091-how-moving-feels.md). A click on the picture only picks, and the first step in chooses. What this note says of a click holds from there on. Question 27 is closed. [D-0223](0223-the-middle-glides-over.md): the middle goes over from twice as far out, and by the width itself
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the merged plan, before the brain was built. "A click moves nothing" and "the middle follows from what is chosen and the width" cannot both hold with the fields that a view had

## Decision

**On the way in to a thing, the middle and the top of the picture go from what lies round it to the thing.**

- The middle goes from the middle of what lies round the thing to the middle of the thing. It does so between a width of 8 times and of 1 times the distance between the two ([D-0223](0223-the-middle-glides-over.md)).
- The top of the picture goes from the up of what lies round the thing to the thing's own. It turns the shorter way, by the angle between the two as the picture shows them. It starts with the middle, and is done at a 32nd of that distance, or at 45 radii of the thing's ball at its largest where those are more ([D-0024](0024-what-shows-on-the-way-in.md)). So it is done before the ground comes in front.
- Every thing above it in the tree does the same with what lies round that one, and is never behind it (D-0044).

**A click keeps the picture, and the view holds what is left over.** The view is on its way to another picture from then on, and one optional field, `away`, says how the picture still differs from that one.

| It holds | What that is |
|---|---|
| The width of the picture at the click | All of the rest counts at this width |
| Three lengths, in widths of the picture | Where the middle that the view is on its way to lay, seen from the middle of the picture: to the right, upward, and toward the eye |
| One angle | How far the picture was turned against the one that it is on its way to |
| How deep the picture was, where it is not as deep as the rest of the view gives | In space a click can go from what is seen flat to what is seen deep ([D-0090](0090-space-is-seen-in-perspective.md)) |
| How wide the picture was before the click, where that is another width | In space a click measures the width anew, at what it chooses. What stands in front still counts from where the middle was |

**It wears off by the width alone.** At a 16th of the width of the click nothing of it is left, and at 16 times that width as well. On the way in, the three lengths also shrink with the width, so they never grow in the picture. Once nothing is left the view holds it no longer, and going back to the width of the click does not bring it back.

**On the ground, the eye goes over the ground.** At the click it stands over the place that the ground pair names. From there it goes straight to the chosen thing's own place, whatever that lies in, by the share that the three lengths have lost. It goes along longitude and latitude, the shorter way round, with north at the top.

**What is left over counts anew in two cases,** from the width that the view then has.

- At a second click. It keeps the picture as it stands, on the way as well.
- Where a zoom brings the ground in front and the chosen thing lies on it. The eye sets off toward it from where it stands.

**A drag goes on counting from the width of the click.** Two fingers zoom and turn at every picture, because no hand holds quite still. Were it to count anew at each of them, it would never wear off, and what was clicked would never come to the middle.

- The drag changes the picture as D-0047 says. Among the stars the eye goes round the place in the middle of the picture, and that place stays in the middle.
- What is left over after it is divided by the share that still counts at this width. So the picture is the one after the drag, and it wears off by the same widths as before.
- With the ground in front and a thing on it chosen, the ground pair names the place from which the eye would have set off at the click to stand here now. The view is on its way to the thing, as before.
- It counts anew where no more than a sixteenth of it still counts. It also does where the view cannot say what it would have been at the click: a turn of more than half a turn, or a way over the ground that leads further than half round, or over a pole.
- Where nothing was left over before, what a drag leaves over counts from the width of the drag.

Once a drag on the ground takes the thing out of the picture it is let go (D-0047).

**The date leaves it as it is.** So what is chosen keeps its place in the picture while time runs, and what was chosen before moves away (assumed, question 27).

**The ground of another body gets its pair anew.** Where the date ends a thing, and the ground of what stands in for it comes in front, the ground pair is set from the eye as it stands. That is the same rule as for a frame that comes in front. Where something on the ground is chosen or stands in, the date converts nothing (D-0044).

All these widths go by doublings, and start and stop gently: at a share *s* of the doublings, 3*s*² − 2*s*³ of the way is done. The widths are proposals.

## Why

- **The two rules could not both hold.** In the first tiny world, choose the planet with the town at the width of its join, and then the giant. What lies round the giant is the whole system, so the middle had to go to the sun, 522 widths away.
- **The size of the chosen thing cannot say when the middle moves.** When the moon of the first tiny world is 32 pixels across, it lies 5 widths from the middle of its planet. It would have left the picture long before.
- **A slide, a turn and a depth are enough.** The projection is parallel, so a click can only slide the picture and turn it in its own plane. The third length changes no picture. Without it, the first drag after a click would swing the picture round a place that may lie thousands of widths away.
- **The top turns by the angle that is seen.** Turning the axis itself spun the picture by up to 1,297 degrees in one doubling, where the eye looks almost along that axis. By the angle that is seen, and over seven doublings, it is at most 39 for each step of the tree.
- **The ball counts at its largest.** With its radius at the date, the picture turned by itself at the instant at which a ball came or grew.

## What it gives up

- A view and its link hold one more field for up to four doublings after a click. Two views can show the same picture now, and another one after the next zoom.
- On the way in, a thing that was clicked can be up to 0.3 widths further from the middle for a moment than it was at the click. One near the edge can leave the picture for that moment.
- Where what stands in for a thing has another up, the top of the picture turns at that instant. The picture jumps there as well, from one place to the other (D-0040).
- A thing in the very middle of what lies round it, with no ball, never brings its own up to the top.
- After a drag on the way in, a zoom out again to the width of the click brings back up to 16 times what that drag has left over. It comes evenly over those doublings.
- Right by a pole of the clicked thing, or of the ground, a hand that trembles still turns the picture. What was clicked comes to the middle there as well.
- What was clicked near the edge can leave the picture for a moment on the way in. A drag at that very moment lets go of it.
- A thing that is not in the picture can be chosen too, from a list say. The middle then crosses all that lies between in four doublings. A journey is better there: out until both are seen, and in again.

## What it changes

`contract/view.ts` and `contract/link.ts`. `docs/design.md`: "How a person moves", "The view" and "Three frames". `docs/limits.md`: two rows under "Pictures". `docs/changes/0009-the-brain.md`, `0011-actions-and-page.md` and `0013-system-and-first-crossings.md`. `docs/open-questions.md`: question 27. `docs/glossary.md`.

## How it is tested

Two more oracles stand in `tests/oracles`, and the brain is held against them. `picture.ts` says which place is in the middle of a picture, and which way right and up in it lie. `moves.ts` says what a click, a drag, a zoom and another date do to a view.

- They agree with a world whose pictures are worked out by hand.
- In both tiny worlds, a click on anything that is seen moves nothing, in the middle of a way as well. What was clicked stays in the picture on the way in, and ends in the middle.
- `tests/brain/trembling.test.ts`: 60 clicks on what is seen and stays in the picture on the way in, in both tiny worlds, with the stars and with the ground in front. After each comes a zoom in of 32 times in 120 pictures, with a hand that trembles by a third of a pixel at each. What was clicked ends within 36 pixels of where it does without the hand. The picture is turned by less than 5 degrees, unless the eye stands within 5 degrees of a pole, where the least drag turns it by much. The one town of the second world lies at a pole, so there the test does not hold the turn over the ground. With a count that began anew at each drag, 119 of the 120 on the ground ended further away than that, and 22 of the 120 among the stars.
- The picture is the same on both sides of the width at which the ground comes in front. The eye stays on its side over every date on which a ball comes, goes or changes, and going back undoes it.
- 10,000 random views, half of them with something left over, go to a link and back unchanged.
