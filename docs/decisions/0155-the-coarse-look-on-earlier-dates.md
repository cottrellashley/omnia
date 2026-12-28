# D-0155: The coarse look of a long history has pages of its own

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It ends what [D-0154](0154-the-lists-of-tiles-are-cut-by-date.md) began
- Decided by: the agent that mends the cook, with the thread that writes the contract
- Raised by: the owner's wish that the whole Earth changes over time. The page of a parent held the coarse look of each child on every date, and it may take no more than 128 KiB. A made-up globe that changes all over on 8 dates was cooked, and with 16 it was refused, at 186 KiB

## Decision

**The page of a parent tells the coarse look of a map up to the present, or to its end, as far back as it has room.** Each map has 24 KiB there. Most maps change on few dates, so all of theirs fit, and nothing about them changes. A map that has ended before the present has 2 KiB, and may have nothing there at all ([D-0182](0182-an-age-that-is-over-is-loaded-when-asked-for.md)).

**Pages of their own tell all dates before that.** The parent names them in `earlier`: the map, the date `until` which its own page says nothing, and the pages with the date on which each begins. `pageOfLooksAt` in `contract/looks.ts` finds the page for a date.

**The same dates are told at several levels in time.** The first has every key, and each further one half as many. In the last, one page tells the whole history. These are the levels that tiles have.

**A picture asks for the page with the most keys that lasts a second of watching.** At rest that is the one with every key. A globe that is drawn from its tiles asks for none, and loads one beside its tiles, so that there is something behind a tile that is late.

**Two more pages are loaded before they are asked for.** One is the page with the whole history. So however fast time runs, there is a look to show. The other is the page with every key, while time runs, where it lasts 0.2 seconds or more. So where time stops, what is true on that date is there already.

**At rest, nothing from another age stands in.** A page with more keys is always true. One with fewer may show what was there some time before. While time runs, that is how all of it is read. While it stands still, it counts only in a layer that grows, as it is with tiles ([D-0025](0025-what-a-click-keeps-and-what-a-plan-holds.md)). Otherwise the ball says that its looks are not held.

The 24 KiB, the second and the 0.2 seconds are proposals. No laptop has measured them.

## Why

- **It fits the history of a whole Earth.** The same made-up globe was cooked with 500 dates, which is about what all layers of a whole Earth need together. It has 6 lands that drift and 6 fields of ice that jump, and the ice changes on every date. It was proved without a fault. All 500 dates fit in 197 pages at 7 levels, of 42 to 83 KB each, and the page of the parent has 28 KB. Those are counts from one run, and no measure of speed.
- **Whoever looks at the present needs nothing more than before.** Most views are of the present, and a click there has a true picture at once.
- **Each map has the same room, whatever else lies beside it.** The room could be shared out by who needs it. Then the pages of one planet would change with the map of another, and a cook would have to make them anew.
- **Halving the keys in the page of the parent was tried first on paper.** With 500 dates it would have kept two or three of them, and shown a warm age in the middle of an ice age.
- How a page is cut goes by a reckoning from its grids, never by its packed size. So two machines cut in the same places, and gate 22 holds. A page is filled to 96 KiB of the reckoning, because that can be wrong by some hundredths. A plain grid packs to almost nothing, and still takes 5 KB in memory. So each counts for 2 KB at least. Then a page has 256 KiB of grids at most, and 32 such pages fit in the 8 MiB that [D-0163](0163-each-map-has-its-own-pages.md) leaves for them.

## What it gives up

- On a date that the page of the parent does not tell, the first picture of a ball needs one more answer. Any page is still two requests away.
- Whoever stops time where it ran through a page with every key in less than 0.2 seconds sees the ball without its layers, until that page is here.
- The links take room in the page of the parent. With 500 dates they are 16 KB before they are packed. With some thousands of dates they would fill a good part of the 128 KiB, by estimate.
- A page is still refused where one date alone fills it. The message says what to do.

## What it changes

`contract/`: `looks.ts` is new. `outside.ts` has `earlier`, and `pages.ts` and `page-file.ts` have a page that holds `looks`. `cook/`: `outside/looks.ts`, `outside/page.ts`, `release.ts`, `prove.ts` and `directory/reach.ts`, with `outside/children.ts`, which is new. `engine/`: `brain/looks.ts` is new, with changes in `brain/things.ts`, `brain/plan.ts`, `brain/ahead.ts`, `plan/known.ts`, `plan/plan.ts`, `run/held.ts` and `run/wire.ts`. In `docs/`: `design.md`, "Crossings", "The directory" and "The fixed room"; `limits.md`, "The line"; `glossary.md`; `plan.md`, "Still to settle within milestones 0 and 1"; D-0154. No page of the tiny worlds changes.

## How it is tested

- `tests/contract/looks.test.ts`: every date has the last page that has begun by then.
- `tests/cook/looks.test.ts`: a globe with a land on each of its six faces, which drift, and ice that jumps on 120 dates is cooked and proved. From afar it shows what its recipe draws on 200 dates, and on both sides of every edge between two pages. A page that is missing is found, and so are pages out of order. One date more gives, on top of an earlier cook, what a clean cook gives.
- `tests/cook/requests.test.ts`: every page is two requests away (gate 23).
- `tests/brain/looks.test.ts`: both tiny worlds, with 80 made-up keys for each map. A ball at rest shows the last key that its date has reached. A picture asks for the right level at any pace. Nothing from another age stands in at rest (gate 7). Whoever runs over the edge of a page has asked for the next one before.
- `tests/run/looks.test.ts`: such a globe comes over an imitated line. A link to any date is whole within a second. While time runs through the whole history in half a second, in 2 or in 8, on or back, from afar and close by, no picture is without a look.
