# D-0217: The wheel goes where the pointer is

- Date: 29 December 2026
- Status: accepted. The widths are proposals, and how it feels is the owner's to judge
- Decided by: the agent that leads the way from the satellites into New York
- Raised by: the owner's own first journey. There the wheel goes toward the pointer. In the engine it went into the middle of the picture, so whoever saw a house on the left had to drag it to the middle first

## Decision

**From the whole globe on, what lies under the pointer stays under it on the way in.** Somebody points at a place, turns the wheel, and comes to that place. Two fingers do the same for the spot in the middle between them. It comes in between a width of 8 and of 4 radii of the ball. On the Earth that is from 51,000 to 25,500 km, so from the first picture of the page on it holds in full. The globe stays in the middle of the picture meanwhile, and turns to where somebody points.

**At the edge of the disc it does not hold.** A place there is seen so much at a slant that the globe would spin to keep it. So it holds in full up to 60 degrees from the middle of the disc, and not at all at the edge.

**On the way out it holds only close to the ground.** It goes again between a width of 0.1 and of 0.5 radii, on the Earth from 637 to 3,185 km. Else the globe would turn away under the eye, and what somebody comes from would end at its edge.

**In space the wheel goes into the middle, as before.** Most of a picture shows nothing there, and a planet is to stay where it is (R37).

**Close to a wall, what was pointed at comes to the middle on the way in.** That is because the thing under the middle is what opens into its material ([D-0211](0211-what-lies-under-the-middle.md)). It begins between a width of 40 and of 10 m, and each time the width halves, a third of the way is left. On the way out nothing moves. What somebody pointed at counts until the pointer goes elsewhere, so it stays the same brick although it moves away from the pointer. Once the first sample of matter opens, the wheel leads only into that.

**From then on the view is about the body under it,** as after a click on a wall ([D-0216](0216-a-click-on-a-wall-flies-there.md)). What was chosen may lie far from there. A place that opens by itself goes on doing so.

**After a click that leads somewhere the wheel goes on into the middle,** because what was clicked comes there. It does so until the pointer goes elsewhere. The same holds after a way in from further off than 8 radii, because nobody can point at a place from there ([D-0245](0245-a-zoom-in-from-the-whole-leads-home.md)). The keys, the buttons and the ruler always go into the middle.

## Why

- Every map works like this, so nobody has to learn it.
- It is no fifth way to move. It is a zoom, with the drag that a hand would have to make for it.
- Each step takes the mean of what holds at its two ends. So closer than 0.1 radii, whoever goes in and out again by the same steps comes back to where they were.
- Close to the ground all lines of sight run side by side. So where the ground stays under the pointer, the wall before it does as well.

## What it gives up

- Whoever goes in from the globe at a spot, and out again, sees the globe from over the place that they went to, and not from where they began.
- A hand that rests anywhere on the globe no longer comes to New York by the wheel alone. New York has its ring and its name there from the first picture on, so that everybody sees where to point. Whoever comes in from far off without moving the pointer still does ([D-0245](0245-a-zoom-in-from-the-whole-leads-home.md)).
- What was chosen is let go with the first step at a spot of the ground. Its ring and its card stay for as long as it is picked.
- Where a click from space has left depth over, the wheel goes into the middle until that has worn off. That is where the clicked thing comes to.
- Right at a pole, where a town says which way is up, not every place can be held. No place of the Earth is so.
- Two fingers that move aside together turn nothing. They only zoom.

## What it changes

`docs/design.md`: "How a person moves". `docs/limits.md`: "The wheel over a ground". [D-0091](0091-how-moving-feels.md) keeps all else that it says of the wheel and of the glide. In the code: `engine/brain/pointer.ts` has the rule, the action `zoom` can say at which spot (`at`), and `apps/omnia/hand.ts` tells it where the pointer is.

## How it is tested

- `tests/brain/pointer.test.ts` zooms at a spot 1,500 times in each of two worlds, in and out. Where it is to hold, what lay there on the ground is still there, to within a 400th of a pixel. Where it is not, the picture is the one of a plain zoom. In between, a place goes no further than it would without a pointer.
- It points at places on a whole globe, in a view 4 radii wide, and goes in from there down to a width of 40 m. The place stays under the pointer all the way.
- Close to the ground it goes in and out again by ten steps, and comes back to within a 40th of a pixel.
- It goes from a width of 60 m down to 30 cm in steps of a tenth. What was pointed at comes ever closer to the middle, and never by more than 18% of its way in one step.
- `tests/omnia/hand.test.ts` holds what the page tells of the pointer, of a hand that trembles, and of a click before the wheel.
- In the pinned Chrome, `tests/omnia/omnia.chip.test.ts` turns the wheel over a town with the pointer aside.
- Gate 11.
