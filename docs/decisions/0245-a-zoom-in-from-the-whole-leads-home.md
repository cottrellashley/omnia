# D-0245: A zoom in from the whole leads home

- Date: 29 December 2026
- Status: accepted. The owner asked every agent to act as it sees fit
- Decided by: the agent that builds the way from the universe to the satellite view
- Raised by: a look at the page on the owner's Mac. Somebody who had the universe chosen, by the search or by a link to the Big Bang, let time run to now and turned the wheel in. They came into the middle of our galaxy, which is an empty field of stars. At a width of 207 m the title still said "The observable universe". And from the Solar System, a click on the ruler at 1,000 km ended inside the Sun

## Decision

**A zoom into something with no ball in its middle leads home.** Home is the place on the ground into which the first view of the release leads. For our world that is New York. It is so where home lies in the chosen thing, and no more than 16 times as far from the eye as the middle of the picture. It is the chosen thing from the first step in on, and comes to the middle on the way, as after a click ([D-0041](0041-the-middle-of-the-picture.md)). Once the ground comes in front, at 45 radii, the globe turns under the eye until home is in the middle. So whoever watches the universe from its first instant to now, and then turns the wheel, comes to our galaxy, to the Solar System, to the Earth and to New York.

**While that place is not there at the date, home is what the first view is about.** That is the Earth. Before the Earth is there, the picture is about what stands in for it: first the universe, and then our galaxy ([D-0040](0040-what-is-in-front-and-what-stands-in.md)).

**Whoever comes back to that globe from far off is led home as well.** Far off means wider than the 45 radii. Only where the eye comes over the very place that it left, that place stays. So a way out and in again changes nothing, and after a jump of the date it leads to New York, wherever the Earth has turned meanwhile.

**A pointer that rests on the way in points at nothing.** From further off than 8 radii nobody can point at a place on a globe. If the pointer has not moved since then, the globe came to lie under it by itself. So the wheel goes on into the middle, until the pointer goes elsewhere ([D-0217](0217-the-wheel-goes-where-the-pointer-is.md)).

**A ball in the middle comes first.** A zoom into the Solar System still comes to the Sun, at 45 radii of it ([D-0091](0091-how-moving-feels.md)).

**A flight to a width comes to what a hand comes to that zooms so far.** It goes over to the ball, or to what the first view is about, at the same place on its way, and ends exactly as wide as the ruler said. So a click on the ruler at 1,000 km ends over the ground of the Sun.

**The steps at the head name that way.** With the universe chosen they name our galaxy, the Solar System, the Earth and New York from the start. With the Solar System chosen they name the Sun. So a person sees where a zoom in leads, and can fly there with one click.

**The release says what that is.** Its first view is data. The engine knows no Earth.

## Why

- **The owner wants to go from the Big Bang to the satellite view, and on into New York,** in one go. Whoever starts at the Bang has the universe chosen. The way on from there was closed to a wheel.
- **Every way in has to lead somewhere.** [D-0213](0213-nothing-on-a-ground-is-a-dead-end.md) says so of a ground. In space the same holds.
- **From the first step on, because nobody can see it there.** A view of the universe about the Earth and one about the universe itself show the same picture. The title and the line of time go by the width, so they stay those of the universe as well.
- **Home, and not the nearest star.** A galaxy has a hundred billion of those. The story that the release tells goes on at one of them.
- **New York, and not only the Earth.** The side from which an eye among the stars comes to a globe depends on the hour. At the present of our release the wheel ended over the Atlantic, at 38 degrees west. There is nothing to go down to there.

## What it gives up

- Nobody comes into the middle of our galaxy by the wheel alone. What lies there has to be picked, or searched for.
- In another galaxy a zoom in still ends in its empty middle.
- What is chosen changes at a step in, where nobody has clicked. A link that is copied then names New York.
- Whoever sets out for the Earth from far off, to see another side of it, sees it turn to New York first. They drag it, or point at a place on it, from 8 radii on.
- The width counts anew where the Earth lies, as after any click in space. In a view of the universe a thousandth of its width across that makes less than a tenth of a pixel. From our galaxy as a whole, the ruler says 7% more after the first step.

## What it changes

`docs/design.md`: "How a person moves". [D-0091](0091-how-moving-feels.md), [D-0096](0096-what-stands-round-the-picture.md) and [D-0217](0217-the-wheel-goes-where-the-pointer-is.md). In the code: `engine/brain/moves.ts`, `pointer.ts`, `flight.ts` and `called.ts`, and `engine/run/going.ts`.

## How it is tested

`tests/oracles/inside.ts` says what a zoom in goes to, by a plain search through the world. In both tiny worlds `tests/brain/step-in.test.ts`, `flight.test.ts` and `called.test.ts` hold the engine against it: a zoom in, in however many steps, a flight to a width, and the steps at the head. Nothing jumps where a view goes over. In each world the first test does so once more with a town to go into. In the second one that town lies on a pole. `tests/brain/pointer.test.ts` and `tests/run/going.test.ts` hold what a pointer that rests is for.

`tests/content/the-way-in.test.ts` holds it for our own block: from the universe and our galaxy to New York, which is then in the middle, and from the Solar System to the Sun.
