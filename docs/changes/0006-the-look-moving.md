# Change 0006: The look, on paper and moving

- Milestone: 0
- Needs: change 5
- Needs the owner: yes. To name the Windows laptop, to run both laptops, and to judge the look
- Gates it moves: 20, and the owner's gate of milestone 0

## Why

The first engine failed on its look, and it was timed on plain boxes. Here the look and its cost meet before the engine is built round them. If the look cannot hold the limits, it changes now, while that is cheap.

## Build

- **`docs/look.md`: the written rules of the ink.** What a stroke is, where strokes live, the four bands on the ground, how a band grows out of the one above, the tone, and the mark for each of an example, a typical thing, a slowed motion, a loop and an untested idea. How a place is drawn at night (assumed: question 17).
- **Three stills**: a sky, a globe, and a town at the fixed tilt. Any tool may make them.
- **The moving town.** A throwaway WebGPU page, run through the rig. One hand-made piece of town, about 200 m square, in the final look, with light, shadow and ink.
  - It zooms from 2 km to 50 m across, through at least three changes of level, with tiles withheld for one second.
  - It drags the date across the birth and the end of one building.
  - It moves a low Sun across the town, and dissolves one wall into its stone.
  - It runs twice: enlarged from 1280 x 720, and with ink and names at the screen's own size.
  - It measures how far each stroke strays from the thing it belongs to.
- **The cloud of the Sun**, at rest and at speed. A second throwaway page.

Both pages are throwaway. They may break the folder lines inside their own folder, and nothing in the engine may use them.

## The owner's part

1. Name the Windows laptop ([open-questions.md](../open-questions.md), N1).
2. Open the link on each laptop and hand back the two files of numbers.
3. Look at the stills, and then at both films on a measure laptop, and say whether the look is right.

## Tests

- Both pages run to their end on the software chip, inside the one command.
- The measure of stroke stability is tested on a made-up case where the answer is known.

## Done when

- Files of numbers from both laptops lie in `docs/measurements`.
- The owner has approved the stills and both films, in words that the pull request quotes.
- Strokes stray 0.5 pixel or less for 95% of cases, and none jumps more than 1 pixel without a cause, inside the limit for one picture. If not, a decision note changes the look or the limit, and says what was given up.
- A decision note rewrites [limits.md](../limits.md) from the numbers. Each limit is then marked as measured, with the file it came from, or stays marked as a proposal.

## Do not

- Do not keep any of the throwaway code in the engine.
- Do not call a number measured unless a file in `docs/measurements` holds it.

## Read first

[design.md](../design.md): "The look", "One surface, from orbit to a street". Decision note [D-0008](../decisions/0008-the-look.md). The first engine's lesson is quoted there.
