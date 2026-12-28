# D-0098: A town opens for whoever only zooms in

- Date: 28 December 2026
- Status: accepted. The one number is a proposal, and the look is the owner's to judge
- Decided by: the agent that builds the way from the universe to the satellite view
- Raised by: the way into New York, and the thread that builds the city. What lies in a thing shows once that thing is chosen. Somebody who only turns the wheel chooses nothing. So they came down over the middle of New York and saw its mark, but none of its quarters or landmarks. Its own name was gone from 414 km down

## Decision

**A place opens where the middle of the picture lies in it.** What lies in a place on the ground comes out as if the place were chosen, for as long as the line of sight through the middle of the picture meets it. A quarter in a town opens in the same way, and so does a house in a quarter. Each thing in it still comes out by its own size, as [D-0097](0097-when-a-ring-makes-room.md) has it.

**It opens by and by.** At the edge of the place nothing shows yet. A quarter of the way in, all of it does. So nothing comes or goes at once while a hand moves over a town. What lies in a place in a place shows by both.

**Nothing is chosen by that.** It follows from the view alone, so a link shows the same picture, and a click keeps it. What the picture is about, its line of time and the way into matter are still those of what somebody has chosen.

**A place on the ground keeps its ring and its name until the picture lies in it,** also where it is chosen or open. That is from the width at which a flight to it ends, down to half of that.

**The steps at the head name what a zoom in leads into.** They are the places that would have the middle of the picture in them at the end of a zoom in, the largest first. So they stay the same all the way down. Where there are none, the place that counts for the most on that globe stands in. A click on it flies to the place itself. So whoever looks at the Pacific still finds New York.

**Its pages come ahead.** What lies in those places is asked for last of all, long before it shows.

## Why

- **The owner wants to zoom from the whole Earth into New York** (R48), and that is a wheel and nothing else.
- **A town is no wall.** If a zoom chose the town, the picture would slide to the middle of it while somebody aims at a street at its edge.
- **It costs little.** Only the marks of what lies in those places are added. At New York that is one page of the directory and some ten marks.

## What it gives up

- Where the middle of the picture is just outside a town, the town stays shut, however much of it is in the picture.
- A place that says no size never opens by itself, because nobody can say where it ends.
- Where two places lie over each other, both are open.
- The steps change while a hand moves the ground from one quarter into the next.

## What it changes

`docs/design.md`: "How a person moves" and "Names". [D-0097](0097-when-a-ring-makes-room.md): which places the steps name. In the code: `engine/brain/places.ts` is new, and `ways.ts`, `round.ts`, `things.ts`, `plan.ts`, `called.ts` and `ahead.ts` use it. `Around` in `engine/act/notices.ts` says where a step only stands in. On the page: `apps/omnia/steps.ts` and `ruler.ts`.

## How it is tested

`tests/brain/places.test.ts`, with towns, quarters and houses strewn over the globe of each tiny world, many of them over the edge of what they lie in:

- What lies in each shows as strongly as the oracle in `tests/oracles/under.ts` says, by how far in the middle of the picture lies and by its own size.
- The steps name just those that the oracle has under the middle at the end of a zoom in, from the largest down, or the one that stands in.
- A click takes away nothing that has opened.

`tests/brain/growth.test.ts`: when the sign of a place goes. `tests/omnia/ruler.test.ts`: where a click on a step flies. It belongs to gate 11.
