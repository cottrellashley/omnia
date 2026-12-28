# D-0202: The worker that unpacks a page also makes its faces

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: change 0020. [D-0105](0105-buildings-on-pages.md) says that the visitor's machine makes the walls out of the facts, and not where

## Decision

**A fetcher makes the faces of all buildings on a page as it unpacks it,** and the rows that the chip needs for the cover. So `engine/load` may use `kit`. Nothing of that runs in the thread that plans or in the one that draws.

**A face is four corners in 32 bytes.** The seen faces of a page come first, and behind them those that only throw shadows. The chip draws both lists as they are, and finds out from the table of the page who is there at the date.

**The faces of a page stand in the slot that its table has.** A slot has room for 8,192 faces, and the cook writes no page with more. The rows of the cover stand behind the faces in the same slot.

## Why

Making faces is the same program for the cook, for the tests and for the visitor. A page of 512 buildings has some 11,000 corners to work out, and a picture must never wait for that.

## What it gives up

- 384 slots of 256 KiB take 96 MiB on the chip, whether they are full or not. That comes out of the 100 MiB of main data in the peak "A globe to a town" of [limits.md](../limits.md).
- The shapes of a page stay in the memory of the page only for a page that draws by itself.

## What it changes

The table in [plan.md](../plan.md), "The repository", lets `engine/load` use `kit`, and `tools/verify/folders.json` with it. `engine/load/fetcher/cooked.ts` makes the faces. `kit/templates/building/page.ts` and `kit/templates/cover/chip.ts` are new.

## How it is tested

`tests/kit/building/chip.test.ts` holds the faces against the solids of the recipe, corner by corner. `tests/run/held.test.ts` holds the slots, and what waits while no chip is open. A page that ends too early is refused, in `tests/kit/cover/packed.test.ts`.
