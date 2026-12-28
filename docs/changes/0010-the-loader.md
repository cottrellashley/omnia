# Change 0010: The loader and its faults

- Milestone: 1, part 1a
- Needs: changes 4, 8 and 9
- Needs the owner: no
- Gates it moves: 7, 8, 9 and 19, in all that needs no picture. What they ask of a picture passes in [change 0012](0012-surface-far.md), which draws the first plan

## Why

There must always be something true to draw, whatever the line does. The loader is where that is kept, and its faults are built with it so that they can be tested from the first day.

## Build

In `engine/load`.

- Fetch a page by its name, check it against its hash, or a page of the directory against its address and the hash it gives, unpack it in a worker of its own, and hand it to the chip in whole groups.
- The root of a release, fetched first and always held. A directory page, then content: never more than two requests one after another.
- **The order**, by D-0066. `nextTiles` in `engine/brain/order.ts` gives the tiles to ask for, first things first. The loader takes from it while the line has room, and the note says how much that is, when the order is made anew, and which pages of the directory come with a tile.
- **The fixed room**: pools of a fixed size on the chip and in the page, filled by the brain's table of slots, and counted from the engine's own pools.
- **Whole swaps.** A group of pages replaces another all at once, between two pictures. A picture is never drawn from half of each.
- One interface to where pages come from, so that files and later packs sit behind it unseen.
- **Faults that can be switched on**: a dead line, a late answer, a wrong or cut-short answer, a packet that is out of date, a page that others need and that never comes, a full list of things to draw, a lost device.
- What a plan says after a jump with nothing held: a plain "not here yet", with the ruler and the date right.

## Tests

No plan can be drawn before change 0012. So these tests look at the plans, and at what is asked for, held and let go.

- With each fault switched on, in both tiny worlds: every plan can be drawn from what is held, with nothing from another age and nothing from another release. A change of the view never waits, and the room is never passed.
- The line is cut for 2 s during a zoom and a change of date together. The plans go on, stretch what is held, and say that they are still coarse.
- The loader rides over the imitated line of `tests/home-line.ts`, in place of the small loader in `tests/brain/ride.ts`, and is held to the marks of `tests/brain/order.test.ts`.
- A page that arrives after the view has moved on is dropped, and no plan names it.
- A wrong hash is refused, and the plan stays as it was.
- After a lost device, the room holds the same pages again, and the view has the same plan.

## Done when

- Gate 8 passes on any machine, on the journeys of both tiny worlds. Gates 7 and 19 hold there in all that needs no picture.
- The rule against waiting on the path of a picture is in the one command. With data made slow, there is still a plan for every picture.
- The one command is green.

## Do not

- Do not read by byte range, and do not build packs.
- Do not guess what a person will do next. The view goes on as it goes now, and beyond that only what lies round it is asked for.

## Read first

[design.md](../design.md): "The parts of the engine", promises 7, 8 and 9. Decision notes [D-0006](../decisions/0006-the-directory.md), [D-0022](../decisions/0022-notches-and-addresses.md) and [D-0066](../decisions/0066-the-order-of-loading.md). [limits.md](../limits.md): "Memory" and "The line".
