# Change 0009: The brain

- Milestone: 1, part 1a
- Needs: changes 3 and 8
- Needs the owner: no. It is the first to build on four assumed answers: a place that follows its rock, what is shown once the chosen thing is gone, a top of the ruler that stays where it is, and north that comes to the top ([open-questions.md](../open-questions.md), questions 4, 11, 22 and 26). It draws space flat, and [change 14](0014-depth-and-flights.md) gives it depth
- Gates it moves: 1, 2, 6, 8

## Why

Every decision of the engine is a plain function that runs without a graphics chip. The brain is those functions. It ends in one plan for each picture, and the chip side decides nothing.

## Build

In `engine/plan` and `engine/brain`.

- **The plan**: what to draw for one picture, as a value that can be saved and drawn again. It names which pages, which level and which tiles, which keys in time, how far each crossing has gone, the eye in the frame in front, and the quality in force.
- The chosen thing and its pin at any date. The tree at a date. What a view shows when the chosen thing is not there yet, or is gone.
- Places in 64-bit numbers, measured from the eye, each node counting from its own middle.
- **What a ball is at a date**, by D-0048: its size, its light, and how much of each of its two looks shows while it goes from one phase to the next.
- **The frames**: which is in front for a view, the pair of angles that steers, and the conversion between the stars and the ground at the stated width. While a body changes, the smaller of its two joins counts, and the larger for something on its ground. The eye goes over to such a thing as its ground comes.
- **The middle and the top of the picture** on the way in, and what a click or a drag leaves over, by decision notes D-0024, D-0041 and D-0044. What a click keeps in detail, by D-0025.
- **What stands in front of the chosen thing** goes clear on the way in, by D-0081.
- **What each move makes of a view**, by D-0047: a click, a drag by so many widths of the picture, a zoom, another date, and a run of the date. The drag on the ground lets go of what it takes out of the picture. Every move stops at the ends of the ruler and of the release. A click, a zoom and another date give nothing while the page is not here that says what the view is about. Whoever asked for the move makes it once that page has come, so a move comes to the same however late the pages are.
- **The place that the pin takes up** as the date starts to move. The brain is handed the plate that lies under that place, because only the pages of the map can say which it is. While nobody knows yet, the place keeps its longitude and latitude. Once the answer is there, the pin is set as if it had been known from the start.
- The level and the tiles for a view, and for each plate that carries something in a layer, whether that moves, grows or jumps (D-0049). The tile is found by arithmetic.
- The level in time for a pace, and which keys a picture reads. The date is found by a short search in a sorted list of the directory.
- How far a crossing has gone, as a function of the width alone.
- **The pictures that lie ahead**, by D-0066: what the view shows so many ms from now if it goes on as it goes now, and what it would show if it were so many times as wide. The order in which their tiles are asked for is built, in `engine/brain/order.ts`.
- **What is let into the fixed room**: a table of slots for each role, with two rules. The oldest goes out first, and the only parent is never dropped.
- Settled or live, and why.

## Tests

- 10,000 random changes of date, choice and width in each tiny world, against the oracles in `tests/oracles`. Nothing is lost and nothing is swapped. A click moves nothing.
- A zoom or another date with only some pages here is the one that it is with all of them, or none.
- Every start and end, one tick before, on and after.
- For 1,000 random settled views, three routes give plans that are equal field by field.
- The room: the limit is never passed, the only parent is never dropped, and the same inputs give the same answer.
- A zoom just across the join between the stars and the ground, and back, gives the same picture, at a still date.
- Another date and back gives the same picture, for every thing of both tiny worlds and each sort of pin, with something left over as well.
- The place under the eye stays there while the date runs, and so does a thing that was clicked, on a plate as well. An answer about the plate that comes 100 pictures late ends in the same view as one that comes at once. The oracle `plates.ts` gives the answers.
- What faces the eye goes with the hand, against the oracle `hand.ts`.
- What each ball is at 1,000 random dates and at both ends of every change, against the oracle `ground.ts`.
- The brain's time for one plan is recorded, on the build machine, as a number that is not a claim about a laptop.

## Done when

- Gates 1 and 2 pass for plans, in both tiny worlds.
- The one command is green, and the test of the folder lines shows that the brain touches no chip.

## Do not

- Do not build a scheduler that prices worth against cost. The table of slots is enough for milestone 1.
- Do not fetch anything. The brain says what is needed, and the loader fetches.

## Read first

[design.md](../design.md): "The view", "Crossings", "The parts of the engine". Decision notes [D-0002](../decisions/0002-the-view.md), [D-0012](../decisions/0012-simplifications.md), [D-0017](../decisions/0017-places-up-and-tiles.md), [D-0040](../decisions/0040-what-is-in-front-and-what-stands-in.md), [D-0041](../decisions/0041-the-middle-of-the-picture.md), [D-0044](../decisions/0044-where-two-rules-of-a-view-meet.md), [D-0047](../decisions/0047-a-drag-and-the-place-under-the-eye.md), [D-0048](../decisions/0048-how-a-ball-changes-with-time.md), [D-0049](../decisions/0049-what-lies-on-a-plate-goes-with-it.md), [D-0066](../decisions/0066-the-order-of-loading.md), [D-0080](../decisions/0080-how-a-place-is-added-up.md) and [D-0081](../decisions/0081-what-stands-in-front-and-behind.md). What this change settled stands in [D-0024](../decisions/0024-what-shows-on-the-way-in.md) and [D-0025](../decisions/0025-what-a-click-keeps-and-what-a-plan-holds.md).
