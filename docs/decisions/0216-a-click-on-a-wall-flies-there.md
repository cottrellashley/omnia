# D-0216: A click on a wall flies there

- Date: 29 December 2026
- Status: accepted. The widths are proposals, and how it feels is the owner's to judge
- Decided by: the agent that leads the way from the satellites into New York
- Raised by: the owner's own first journey. There a click on any wall or roof goes to it. In the engine only what had a name could be clicked, so in a city of 45,000 houses nearly every click did nothing

## Decision

**A flight can lead to a spot in the picture.** What lies there on the ground in front comes to the middle, while the view becomes as wide as was asked. It goes straight in, and never out first, because the picture shows its end already. The spot comes closer to the middle by the same share as the width goes by doublings. It stops for no time, and any input ends it, like every other flight ([D-0091](0091-how-moving-feels.md)).

**Nobody asks which wall it was.** Close to the ground all lines of sight run side by side. So a wall, and the ground that it hides, lie on one of them, and that line stays one line. Where the ground comes to the middle, so does the wall.

**From then on the view is about the body under it.** What was chosen before may lie far from there. What a zoom in leads to is what lies under the middle, as for whoever only turns the wheel ([D-0211](0211-what-lies-under-the-middle.md)). A place that opens by itself goes on doing so.

**Where no ground is in front, or the spot lies beside the globe,** the view only becomes as wide as was asked.

On the page this is what a click does where it hits nothing with a name:

| The picture | One click | Two clicks |
|---|---|---|
| Of a town, 2,100 m down to 28 m wide | Flies to what it hits. The view is 28 m wide then | The same |
| Of a town, 28 m down to 2 m wide | Takes what it hits to the middle | Comes closer: the view gets 0.36 times as wide |
| Any other | Nothing but to let go of what is picked, as before | Comes closer: over a ground to what it hits, and else to the middle |

A picture is of a town where one of the steps at the head of the page lies on a ground, and not elsewhere. The engine tells that with each step.

## Why

- The numbers are those of the owner's first journey, so it feels as it did there. The front of a house fills 28 m.
- From further up than 2,100 m single houses are too small to be meant by a click.
- One click is enough, because a wall has no name and no card that a first click could show.

## What it gives up

- In a town, a click beside all names no longer only lets go of what is picked. It also sets off.
- Right at a pole, where a town says which way is up, that way turns round the pole as the eye goes by. There not every place can be held, and the flight ends as near to it as can be. No place of the Earth is so.
- What stands high and is seen from afar, where the picture still has depth, does not lie on one line with the ground behind it. The flight then goes to that ground. No click flies from so far up.

## What it changes

`docs/design.md`: "How a person moves". `docs/glossary.md`: a flight. [D-0091](0091-how-moving-feels.md) and [D-0096](0096-what-stands-round-the-picture.md) keep all else that they say of flights and of clicks. In the code: `engine/act/actions.ts` has the goal `spot`, `engine/act/notices.ts` tells which step lies on a ground, `engine/brain/hand.ts` holds a place while the view changes, and `apps/omnia/clicks.ts` has the table above.

## How it is tested

- `tests/brain/flight.test.ts` flies to 600 spots in each of three worlds, in steps of any length. In each picture the place lies within a 400th of a pixel of where it belongs.
- `tests/brain/under.test.ts` flies to 450 spots of three towns. At the end the slow search finds the same wall, roof or street under the middle that it found at the spot.
- `tests/omnia/clicks.test.ts` holds the table, and `tests/omnia/hand.test.ts` that the second of two clicks is not told as another one.
- In the pinned Chrome, `tests/omnia/omnia.chip.test.ts` clicks on a wall, and then twice more.
- Gate 11.
