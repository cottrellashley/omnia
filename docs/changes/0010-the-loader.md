# Change 0010: The loader and its faults

- Milestone: 1, part 1a
- Needs: changes 4, 8 and 9
- Needs the owner: no
- Gates it moves: 7, 8, 9, 19

## Why

There must always be something true to draw, whatever the line does. The loader is where that is kept, and its faults are built with it so that they can be tested from the first day.

## Build

In `engine/load`.

- Fetch a page by its name, check it against its hash, or a page of the directory against its address and the hash it gives, unpack it in a worker of its own, and hand it to the chip in whole groups.
- The root of a release, fetched first and always held. A directory page, then content: never more than two requests one after another.
- **The fixed room**: pools of a fixed size on the chip and in the page, filled by the brain's table of slots, and counted from the engine's own pools.
- **Whole swaps.** A group of pages replaces another all at once, between two pictures. A picture is never drawn from half of each.
- One interface to where pages come from, so that files and later packs sit behind it unseen.
- **Faults that can be switched on**: a dead line, a late answer, a wrong or cut-short answer, a packet that is out of date, a page that others need and that never comes, a full list of things to draw, a lost device.
- What is shown after a jump with nothing held: a plain "not here yet", with the ruler and the date right.

## Tests

- With each fault switched on, in both tiny worlds: no hole, nothing from another age, nothing from another release, input never blocked, and the room never passed.
- The line is cut for 2 s during a zoom and a change of date together.
- A page that arrives after the view has moved on is dropped and never drawn.
- A wrong hash is refused, and the picture stays as it was.
- After a lost device, the same view returns.

## Done when

- Gates 7, 8 and 19 pass on the software chip, in both tiny worlds.
- The rule against waiting on the path of a picture is in the one command, and a run with data made slow shows no late picture.

## Do not

- Do not read by byte range, and do not build packs.
- Do not guess what a person will do next, beyond the neighbours of what is in view.

## Read first

[design.md](../design.md): "The parts of the engine", promises 7, 8 and 9. Decision notes [D-0006](../decisions/0006-the-directory.md) and [D-0022](../decisions/0022-notches-and-addresses.md). [limits.md](../limits.md): "Memory" and "The line".
