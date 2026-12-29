# D-0119: A sample is drawn with no more than it has

- Date: 29 December 2026
- Status: accepted. No laptop has measured any of it. The times below come from the software chip, so they only compare one way with another
- Decided by: the agent building change 0016
- Raised by: the first steps below wood and steel. One picture of the wall of a wood cell took the software chip 17 seconds

## Decision

**Each sample has shaders of its own.** The kit has some forty looks for matter. One shader for all of them has to choose among them in every pixel, and a chip pays for each that it might need. Now the shaders of a sample know the looks that this sample has, and no others. Two samples with the same looks share theirs.

**They are built as soon as the page of the sample is here,** which is long before it is seen. Until they are ready the picture stands without that sample, just as if its page had not come yet.

**A solid with flat sides is drawn as triangles.** Before, each one was a flat piece of the picture, and in every pixel of it the line of sight was followed past all of its sides. The page still holds the sides and no corners. The fetcher works the corners out in its worker, so nothing more comes over the line.

**A thread is held by a flat piece that runs along it.** Before, a thread that lay aslant in the picture was held by a square as wide as the thread is long, and nearly all of that was empty.

**Balls, eggs and threads are still followed through each pixel,** so they are round at any size. So is what is clear, and what is cut open.

**A page has limits that the check knows.** It holds at most 32 pieces, 16 clouds of dots, 64 surfaces that differ and 64 sorts of grain, and its solids have at most 8,192 corners and 16,384 triangles. The check refuses a page with more, says how many there are, and says what to do.

**The memory of the page has room for 8 samples** instead of 16. Each takes up to 480 KiB with its triangles, and all of them together 4 MiB at most, as before.

## Why

Times on the software chip, at 384 by 216 pixels:

| What | Before | Now |
|---|---|---|
| The cells of wood: the pattern of each pixel | 2,464 ms | 68 ms |
| The cells of wood: what the lamp sees, for the shadows | 1,048 ms | 228 ms |
| The cells of wood: which form is nearest | 528 ms | 230 ms |
| The wall of a cell: what the lamp sees | 16,700 ms | 600 ms |
| A block of steel: what the lamp sees | 62 ms | 10 ms |
| A block of steel: which form is nearest | 27 ms | 10 ms |

The pictures are the same. Between the old way and the new one at most one pixel in a thousand can be told apart by eye, and those lie at the rims of solids.

## What it gives up

- **Two solids may not share a face.** Where two faces of different colours lie in the same place, the chip cannot tell which is in front, and they flicker. A recipe makes one of the two a little larger. Nothing checks that yet.
- The first picture with a new sample may come a little later, because its shaders are built after its page has come. No laptop has timed how long that takes.
- With 8 places, whoever goes back up past eight steps asks for those pages again.

## What it changes

`kit/templates/solid/faces.ts` (the corners), `kit/looks/matter/matter.ts`, `engine/stages/specimen`, `engine/load/fetcher/cooked.ts`, `engine/draw/draw.ts`, `engine/run/held.ts`, `screen.ts` and `wire.ts`, `contract/specimen-page.ts` and `cook/specimen/page.ts` (the limits). [D-0114](0114-which-thing-leads-down.md) had 16 places and one set of shaders for all samples.

## How it is tested

- `tests/kit/solid/faces.test.ts`: the triangles close round each solid, look outward, and meet every line of sight where a slow oracle meets the sides.
- `tests/kit/looks/matter.test.ts`: the shaders of a sample know its looks and no others.
- `tests/cook/specimens.test.ts`: a page with too many pieces, clouds, surfaces, corners or rows gets a clear answer.
- `tests/run/matter.test.ts` and `tests/run/held.test.ts`: a sample is here before it shows, its shaders are asked for once its page is held, and the memory has room for 8.
- `tests/specimen/wall.chip.test.ts` and `tests/draw/matter.chip.test.ts`: the pictures.
- They belong to gates 1, 2 and 4.
