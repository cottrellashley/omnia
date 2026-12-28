# D-0181: A tile is weighed with those in view beside it

- Date: 28 December 2026
- Status: accepted. The bytes that the line brings are a proposal ([limits.md](../limits.md)), and no laptop has measured them
- Decided by: the agent that brings the block through time
- Raised by: the drifting continents of change 0021. Up to 34 plates lie on one tile of the whole Earth, and together they take 75 KB there

## Decision

**The 30 heaviest tiles of one level of a map, on one date, take no more than 30 times 24 KB together.** That is 720 KB. The cook refuses a map that breaks this. Before, it refused any tile of more than 24 KB.

The line, the pace of a steady zoom and the 30 tiles in view of [limits.md](../limits.md) stay as they are.

## Why

- **It is the same sum.** The line brings 2.4 MB a second, and a steady zoom passes 3.3 levels a second. So there is time for 720 KB in each level. The 24 KB for a tile came from sharing that out evenly over 30 tiles. What a picture has to wait for is the whole of them, and not any one.
- **No picture can need more than this.** The sum takes the 30 heaviest tiles of a level, wherever they lie. A picture shows 30 that lie beside each other, and those are never heavier.
- **At the coarsest levels there are no 30 tiles.** The whole globe has six at level 0, and 24 at level 1. A check that expects 30 there asks for six times less than the line can bring. The continents of the last 470 million years take 247 KB for all of level 0, 462 KB for level 1 and 861 KB for all 96 tiles of level 2. Counted from the pages of one cook.

## What it gives up

- **One tile may come later than the others.** One of 75 KB takes 31 ms where one of 24 KB takes 10 ms, on the line that the limits propose. Until it is there, the coarser one shows.
- A very heavy tile between empty ones passes now. It would have to hold more than 720 KB by itself to be refused.

## What it changes

`cook/directory/weights.ts` and `cook/prove.ts`. In `docs/`: `limits.md`, "The line", below the table of what follows, and `design.md`, "Things, happenings and templates". No limit has another number.

## How it is tested

- `tests/cook/weights.test.ts`: the heaviest sight by hand, over pages cut by date, and against a slow count over 40 random maps.
- `tests/cook/planted.test.ts` and `commands.test.ts`: a map that is too heavy is found, with its level and its date.
