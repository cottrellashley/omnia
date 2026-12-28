# Change 0009: The brain

- Milestone: 1, part 1a
- Needs: changes 3 and 8
- Needs the owner: no
- Gates it moves: 1, 2, 6, 8

## Why

Every decision of the engine is a plain function that runs without a graphics chip. The brain is those functions. It ends in one plan for each picture, and the chip side decides nothing.

## Build

In `engine/plan` and `engine/brain`.

- **The plan**: what to draw for one picture, as a value that can be saved and drawn again. It names which pages, which level and which tiles, which keys in time, how far each crossing has gone, the eye in the frame in front, and the quality in force.
- The chosen thing and its pin at any date. The tree at a date. What a view shows when the chosen thing is not there yet, or is gone.
- Places in 64-bit numbers, measured from the eye, each node counting from its own middle.
- **The frames**: which is in front for a view, the pair of angles that steers, and the conversion between the stars and the ground at the stated width.
- **The middle and the top of the picture** on the way in, and what a click or a drag leaves over, by decision notes D-0041 and D-0044.
- The level and the tiles for a view, and for each plate of a layer that moves. The tile is found by arithmetic.
- The level in time for a pace, and which keys a picture reads. The date is found by a short search in a sorted list of the directory.
- How far a crossing has gone, as a function of the width alone.
- **What is let into the fixed room**: a table of slots for each role, with two rules. The oldest goes out first, and the only parent is never dropped.
- Settled or live, and why.

## Tests

- 10,000 random changes of date, choice and width in each tiny world, against the oracles in `tests/oracles`. Nothing is lost and nothing is swapped. A click moves nothing.
- Every start and end, one tick before, on and after.
- For 1,000 random settled views, three routes give plans that are equal field by field.
- The room: the limit is never passed, the only parent is never dropped, and the same inputs give the same answer.
- A zoom just across the join between the stars and the ground, and back, gives the same picture, at a still date.
- Another date and back gives the same picture, for every thing of both tiny worlds and each sort of pin, with something left over as well.
- The brain's time for one plan is recorded, on the build machine, as a number that is not a claim about a laptop.

## Done when

- Gates 1 and 2 pass for plans, in both tiny worlds.
- The one command is green, and the test of the folder lines shows that the brain touches no chip.

## Do not

- Do not build a scheduler that prices worth against cost. The table of slots is enough for milestone 1.
- Do not fetch anything. The brain says what is needed, and the loader fetches.

## Read first

[design.md](../design.md): "The view", "Crossings", "The parts of the engine". Decision notes [D-0002](../decisions/0002-the-view.md), [D-0012](../decisions/0012-simplifications.md), [D-0017](../decisions/0017-places-up-and-tiles.md), [D-0040](../decisions/0040-what-is-in-front-and-what-stands-in.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md) and [D-0044](../decisions/0044-where-two-rules-of-a-view-meet.md).
