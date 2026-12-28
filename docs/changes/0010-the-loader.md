# Change 0010: The loader and its faults

- Milestone: 1, part 1a
- Needs: changes 4, 8 and 9
- Needs the owner: no. One assumed answer is used: until the first page of a new place is here, the picture before stays ([open-questions.md](../open-questions.md), question 33)
- Gates it moves: 7, 8, 9 and 19, in all that needs no picture. What they ask of a picture passes in [change 0012](0012-surface-far.md), which draws the first plan

## Why

There must always be something true to draw, whatever the line does. The loader is where that is kept, and its faults are built with it so that they can be tested from the first day.

## Build

In `engine/load`, and in `engine/run`, which joins it to the brain and to the loop.

- Fetch a page by its name, unpack it in a worker of its own, and check it: a page of content against its hash, and a page of the directory against its address and the hash it gives. Both are taken of the bytes as they are unpacked. Hand the grids to the chip in whole groups. What reads a page is given to the fetcher as a `Form`. The one for the pages of the cook stands on `contract/page-file.ts`.
- The root of a release and the page of the chosen thing, asked for together. The root is always held. From there a directory page, then content: never more than two requests one after another. So a link with nothing held but the root takes three in a row ([limits.md](../limits.md), "The line").
- **"No such page" is an answer,** and no fault of the line. Where the host says that nothing lies at an address, the loader hands that on and does not ask again, unless a page that is held says that there is one (D-0069). So a link to a thing that is not in the release opens the first view (D-0043). And where there is no page of the directory for some tiles, each of them looks like the tile over it (D-0032). Silence, a broken answer and a host in trouble count as a dead line, and there the loader asks again.
- The pages of the directory at hand say where there are more. A view that opens far down has none at hand, and asks for those of its own level and of every level above it, all at once.
- **The order**, by D-0066. `nextTiles` in `engine/brain/order.ts` gives the tiles to ask for, first things first. `nextPages` in `engine/brain/ahead.ts` turns that into pages, over all the maps of a picture, with the pages of the directory that come with a tile. The loader takes from it while the gauge lets it. The note says when the order is made anew. The order comes in three parts, by [D-0160](../decisions/0160-the-order-of-loading-in-parts.md). At a `pause` the loader stops, and goes on once `moved` is called again. So the loop calls it at every turn, whether a picture is drawn or not.
- **How much is under way**, by D-0067. `wait` of the loader tells how long a page will take, for the pictures that the order looks at. The directory says how many bytes a page has for tiles alone. For its own pages, and for what lies in a thing, the loader has to guess ([D-0032](../decisions/0032-the-directory-cover-and-the-record.md)).
- **The fixed room**: pools of a fixed size on the chip and in the page, filled by the brain's table of slots (`tableOf` in `engine/brain/room.ts`, by [D-0025](../decisions/0025-what-a-click-keeps-and-what-a-plan-holds.md)), and counted from the engine's own pools. The loader takes it as a `Room`.
- **What the brain asks**: the loader answers `Known` in `engine/plan/known.ts` from what is held, at once. A page of the directory that the cook never wrote is answered by an empty list.
- **A worker that calls `serve`**, with the form of the cook's pages. The page starts three of them beside the worker of the engine, and gives that one a port to each, so `engine/act` has to know its address. The engine shares its errands among them with `shareAmong`.
- **Whole swaps.** A group of pages replaces another all at once, between two pictures. A picture is never drawn from half of each.
- One interface to where pages come from, so that files and later packs sit behind it unseen.
- **Faults that can be switched on**: a dead line, a late answer, a wrong or cut-short answer, a packet that is out of date, a page that others need and that never comes, a full list of things to draw, a lost device, and a lost device with its worker (D-0051). Those of the line and of its answers are in `engine/load/fetcher/faults.ts`. `keepChip` can lose the device.
- What is seen after a jump with nothing held. Until the page of its thing is here, the picture before stays, and at the very start the page says that the world is being opened. This is an assumed answer ([open-questions.md](../open-questions.md), question 33). From then on the width and the date are those that were asked for, and the notice says that the picture is still coarse.

## Tests

No plan can be drawn before change 0012. So these tests look at the plans, and at what is asked for, held and let go.

- With each fault switched on, in both tiny worlds: every plan can be drawn from what is held, with nothing from another age and nothing from another release. A change of the view never waits, and the room is never passed.
- The line is cut for 2 s during a zoom and a change of date together. The plans go on, stretch what is held, and say that they are still coarse.
- The loader rides over the imitated line of `tests/home-line.ts`, and is held to the marks of `tests/brain/order.test.ts`.
- A page that arrives after the view has moved on is dropped, and no plan names it.
- A wrong hash is refused, and the plan stays as it was.
- An address with nothing at it is told as such after one request. A dead line, a late answer and a host in trouble are never taken for it.
- With nothing held but the root, the first tiles of a link are asked for after two answers in a row, and no later.
- After a lost device, the room holds the same pages again, and the view has the same plan. So it is when the worker is lost too, and another starts with nothing but the view that stood.

## Done when

- Gate 8 passes on any machine, on the journeys of both tiny worlds. Gates 7 and 19 hold there in all that needs no picture.
- The rule against waiting on the path of a picture is in the one command. With data made slow, there is still a plan for every picture.
- The one command is green.

## Do not

- Do not read by byte range, and do not build packs.
- Do not guess what a person will do next. The view goes on as it goes now, and beyond that only what lies round it is asked for.

## Read first

[design.md](../design.md): "The parts of the engine", promises 7, 8 and 9. Decision notes [D-0006](../decisions/0006-the-directory.md), [D-0022](../decisions/0022-notches-and-addresses.md), [D-0023](../decisions/0023-pages-and-grids-of-distances.md), [D-0032](../decisions/0032-the-directory-cover-and-the-record.md), [D-0043](../decisions/0043-an-opened-link-fits-its-release.md), [D-0051](../decisions/0051-when-the-chip-breaks-down.md), [D-0066](../decisions/0066-the-order-of-loading.md), [D-0067](../decisions/0067-how-much-is-under-way.md), [D-0068](../decisions/0068-a-check-against-waiting.md) and [D-0160](../decisions/0160-the-order-of-loading-in-parts.md). What this change settled stands in [D-0069](../decisions/0069-how-pages-are-fetched-and-taken-in.md) and [D-0054](../decisions/0054-the-engine-is-joined.md). [limits.md](../limits.md): "Memory" and "The line".
