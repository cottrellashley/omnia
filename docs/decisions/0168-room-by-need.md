# D-0168: Room by need

- Date: 28 December 2026
- Status: accepted. Its numbers come from rides on the owner's MacBook Pro, which is no measure laptop
- Decided by: the agent that watches where Omnia is slow
- Raised by: rides through the real New York. 522 MiB were held on the chip at every width, and the limit is 512. Two pictures on the way in stood for 26 and 36 ms

## Decision

**The faces of a page take as much room as they fill.** They stand on shelves of 16 MiB. A page takes whole pieces of 32 KiB there, one after the other. There are four shelves at most, and each is made when the first page comes to it. So a globe that shows no town keeps no room for one.

**A page goes where the least is lost.** It gets the lowest free run of 1, 2, 4 or 8 pieces that is large enough. Where none is free, it takes the run whose pages have been out of use for longest. A page that a picture needs is never driven out.

**A large picture is there only while something needs it.** That holds for what the lamp sees, for the three pictures of the cover of the ground, for the pictures in which the glow of a galaxy is worked out, and for the 15 pictures of a sample of matter. Those take 53 bytes for each pixel, which is 273 MiB in a window of 3,024 x 1,720. Each is made for the first picture that needs it, and given back 120 pictures after the last one that did. So a view that goes to and fro at the edge of a ground does not make them anew each time.

## Why

Until now each of 384 pages had 256 KiB for its faces, whether it filled them or not. The pages of the real New York hold 31 KiB of them in the mean, 66 KiB for 90 of 100, and 206 KiB at most.

On the owner's MacBook Pro (M4 Pro, a window of 3,024 x 1,720 pixels), in a ride from the largest view of all down to a wall and back:

| | Before | Now |
|---|---|---|
| Held on the chip in space | 522 MiB | 357 MiB |
| Held on the chip in New York, at most | 522 MiB | 457 MiB |
| The longest from one picture to the next, on the way in to New York | 35.6 ms | 20.0 ms |

Making a picture takes the chip some milliseconds, because its memory is new. No step of that ride took longer than 21 ms where one was made.

## What it gives up

- The room for faces is 64 MiB at most, where it was 96. The fullest pages fill 256 of them, and 192 is the most that one picture asks for.
- A shelf that has been made stays.
- What is drawn from the faces is drawn shelf by shelf, so a picture has up to four draws where it had one.

## What it changes

`docs/design.md`: "The fixed room". [D-0202](0202-a-worker-makes-the-faces.md) no longer says how the faces stand on the chip. In the code: `engine/gpu/spare.ts`, `engine/brain/room.ts`, `engine/run/pool.ts`, `engine/stages/ground`, `engine/stages/space/space.ts`, `engine/stages/specimen/stage.ts` and `engine/shared/shade.ts`.

## How it is tested

- `tests/brain/room.test.ts`: pages of random sizes come and go for many pictures. No two of them ever share a piece, and none that is needed is driven out.
- `tests/gpu/spare.test.ts`: something is there from the first picture that needs it until a while after the last.
- `tests/specimen/wall.chip.test.ts`: the pictures of a sample are given back a while after the last one, and the next sample looks as it did before.
- `tests/draw/close.chip.test.ts`, `trees.chip.test.ts` and `rising.chip.test.ts` draw a town out of these shelves.
- It belongs to gate 16.
