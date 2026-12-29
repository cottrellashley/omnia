# D-0159: The turns of plates are rows in the pages of things, and no site is built without its first world

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that mends the cook
- Raised by: a merge that put one more thing between the galaxy and the Sun. The page of the directory for the Moon then took 257.8 KiB, where 256 are allowed. Our own universe could not be cooked, and the page was published without it

## Decision

**In the root of the directory and in the page of a thing, how a plate lies at a date is a row of four numbers.** They are the place of the date in a list, the two of the pole, and the angle. Each date stands once in that list. Whoever reads the page gets the same outsides as before, and turns on one date share it. The limit stays at 256 KiB.

**A site is not built without the world that opens first.** The build says what is wrong with that world and fails, so the host goes on with the last site that was whole. Any other world that cannot be cooked is still left out, and said.

## Why

- The page of a thing holds everything on the way to it. So the page of the Moon holds the Earth, and so does the page of each place in New York. Of the 258 KiB, 130 were the turns of 49 plates: 1,672 turns on 54 dates, with the date and three words written out for each.
- In rows those turns take 41 KiB, and the page of the Moon about 170 KiB. So there is room again for more on the way down to a thing, and for a longer history of the plates.
- A site without its universe is worse for a visitor than one that is an hour old.

## What it gives up

- The turns of a plate can no longer be read by eye in such a page. `contract/outside-rows.ts` says what each number is.
- What a parent holds of its children, in a page of its own, still writes each turn out. That page has another limit, and is far from it.
- While the first world cannot be cooked, no other change reaches visitors either.

## What it changes

`contract/`: `outside-rows.ts` and `once.ts` are new, with a change in `page-file.ts`. `tools/build/worlds.ts`. In `docs/`: `design.md`, "The directory". No limit changes.

## How it is tested

- `tests/contract/outside-rows.test.ts`: random things come back from their rows to the last digit, take less than a third as much, and hold each date once.
- `tests/cook/offered.test.ts`: every world of the block can be cooked, and no site is built without the world that opens first.
