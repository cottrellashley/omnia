# D-0097: When a ring makes room, and how a flight ends at a town or at rings

- Date: 28 December 2026
- Status: accepted. The numbers are proposals, and the look is the owner's to judge
- Decided by: the agent that builds the way from the universe to the satellite view
- Raised by: looks at the page. From far out the rings of the inner planets lay on each other round the Sun, and nobody could tell one from another. Once New York lay under the eye, its ring and its name still stood in the middle of a street. And the threads that build New York and the planets asked for two things: that thirty places in the city do not come out at once, and that a flight to Saturn does not end over the dark side of its rings

## Decision

**A ring makes room for that of something that counts for more.** What is chosen counts for the most, then what a click has picked, and then the others by their rank. Up to one radius of a ring apart, the lesser ring has gone. From two radii on, where the two only touch, it is there in full. Its name goes with it. The point in its middle stays, because the thing is there.

**What lies round a thing counts for as much as the thing itself, and comes before it.** So on the way in the ring of a planet stands until there is room beside it for that of its moon, even where the moon is chosen.

**In a town the large places come out first,** as on any map. Each comes out of the mark of the town by its own size: at 45 of its reaches it begins to, and at half of that it is there in full. A quarter of 400 m shows from a view of 18 km on, a house of 15 m from 700 m on, and a brick from 5 m on. None does before the town itself. What is chosen, and what that lies in, is there from as far out as before. On the globe of a body all places that somebody can go into come out together, so New York is seen from space.

**A place that says no size, and has no ground of its own, is a name on the map.** Nothing opens there. From space it would only be in the way of the places that somebody can go into. So it comes out once the globe fills the picture: from 2.5 radii of the globe on it begins to, and at half of that it is there in full. The towns of the past are such places.

**A recipe says how large a town or a brick is,** with the `reach` that any thing may have which is no ball. A flight then ends where it fills 80% of the picture, as with all that is no ball ([D-0091](0091-how-moving-feels.md)). New York reaches 9.2 km, so a flight ends 23 km wide. A brick reaches 11 cm, and the flight ends 27 cm wide.

**A place on the ground loses its sign once the picture lies in it.** That begins at the width at which a flight to it ends, and it has gone at half of that. In space a mark keeps its sign, because nothing else shows there that a thing can be entered.

**On a ground close by, a mark is drawn over all that stands there.** Its name is written over the houses, so its ring and its point are too. The eye leans back over a ground, and a house before a place would cut the ring, or hide all of it. What comes before the whole ground, as a moon does, still hides the mark. So does the ball itself, where the place lies behind its edge. For this, nothing that stands on a ball counts as higher than a thousandth of its radius.

**A flight to a ball with rings comes 20 degrees over the side of them that the lamp shines on.** The side counts from the plane of the rings then, and not from the line to the lamp. From below, or from the dark side, rings are hardly seen.

**The steps at the head also name the places on the ground that a zoom in leads into,** the largest first, whether anybody chose them or not. So New York is a step from the first view on, and a click on it goes there. [D-0098](0098-a-town-opens-by-itself.md) says which places these are.

## Why

- **Nothing is lost.** A planet whose ring made room is still a point of light, and comes back with its ring and its name as soon as there is room for them.
- **The plan decides it, and not the page.** The ring is drawn on the chip and the name by the page. If each left out its own, a ring would stand there without a name, or a name without a ring.
- **It goes by how far two marks are apart in the picture,** so it follows from the view alone, and nothing pops while a zoom runs.

## What it gives up

- A click can pick only what still has its name or its ring. In a crowd, a person zooms in first.
- At the moment when something is chosen or picked, its ring comes at once and the one that it lies on goes at once.
- The rank of a thing decides who stands in a crowd. Two of the same rank stand in the order of the recipes.

## What it changes

`docs/design.md`: "Names". `docs/limits.md`: "Where a flight arrives". In the code: `engine/brain/signs.ts`, `called.ts`, `things.ts`, `round.ts`, `widths.ts`, `rings.ts` and `flight.ts`, `engine/plan/plan.ts`, and `engine/stages/system/numbers.ts` and `marks.wgsl`. In the recipes: `content/new-york/town.yaml`.

## How it is tested

- `tests/brain/signs.test.ts`: no two rings stand on each other, what is clear of all others stays as it is, and a ring goes without a jump. The places in a town come out where the oracle says, by how large each is, and what was chosen among them goes gently after another click.
- `tests/brain/signs.test.ts` also: a place that is only a name is not there from space, comes out once the globe fills the picture, and is there from any distance for whoever has chosen it.
- `tests/draw/system.chip.test.ts`: the ring of a place is whole over the house before it, and goes behind a moon.
- `tests/brain/called.test.ts`: a name goes with its ring.
- `tests/brain/flight.test.ts`: a flight to a ball with rings ends over the side of them that is lit.
- It belongs to gate 11.
