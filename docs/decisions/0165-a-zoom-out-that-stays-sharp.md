# D-0165: A zoom out that stays sharp

- Date: 28 December 2026
- Status: accepted. Its numbers come from a simulation, and a ride on the owner's MacBook Pro bears them out
- Decided by: the agent that watches where Omnia is slow
- Raised by: two rides over the real Earth with its pictures from above, on the owner's MacBook Pro. While the view zoomed out between 130 km and 8,400 km, not one picture had all its tiles

## Decision

**A quick machine sends more to the chip for one picture.** While the view moves, 1 MiB goes for one picture, as before. After that more goes, up to 2 MiB, for as long as less than half of the time is gone that the trial of sending gives to 1 MiB. So a machine that needs all of that time sends no more than it did.

**While the view moves, up to 8 MB may come at once,** as fast as the line brings them. Then 2 MB come back in each second. So no 20 s bring more than the 48 MB of the [limits](../limits.md).

**What the fetchers have kept takes nothing of that.** It comes over no line.

## Why

**The way out needs its tiles faster than they were let in.** At one power of ten a second a new level comes every 0.3 s. A tile of the real Earth with its picture from above takes 348 KB on the chip, and 1 MiB is three of them. A level needs 60 to 120 new tiles, and 54 got through. So the picture fell further behind with every level.

This is a zoom at one power of ten a second over the real Earth, in a window of 3,024 x 1,720 pixels. The brain, the loader and the pages are those of the engine. The line is imitated, with 1,000 Mbit/s and a round trip of 2 ms, and there is room for 256 pictures of tiles. It ran on a machine in the cloud.

| Pictures that lack a tile | Before | Now |
|---|---|---|
| On the way in, from 14,000 km to 1 km | 43% | 43% |
| On the way back out | 56% | 3% |
| On the way out, 1.5 s after a jump to 1 km | 70% | 3% |

From 2,000 km outward the picture was one level and more too coarse in the mean, and up to five in places. Now it is less than a tenth of one.

**What is missing on the way in is hardly seen.** Those are the tiles at the edge that leave the picture within 150 ms, and the order leaves them out on purpose ([D-0066](0066-the-order-of-loading.md)). They belong to a level that has just begun to come in and counts for little. Over the whole picture 0.07 of a level is lost at most. To ask for them all the same took 70% more bytes, so it stays as it is.

**Tiles also have to be unpacked in time.** In the simulation the gain is gone as soon as a page takes more than 10 ms to unpack in each of the three fetchers. On the owner's MacBook Pro a ride with this change alone stayed as coarse on the way out as before. That engine chose finer tiles than this one does, and a tile took 5.2 ms to unpack. Now a tile takes 3.5 ms, and the level counts for a picture of 720 pixels at most ([limits.md](../limits.md)). With all three, the pictures that lack a tile fell from 42% to 2% on the way out, and from 40% to 22% on the way in. A ride with six fetchers in place of three was no better, so there are still three.

**2.4 MB in each second was the wrong way to keep 48 MB in 20 s.** A zoom over 14 levels asks for 10 MB in 4.4 s and then for nothing. It is over long before the 20 s are.

**2 MiB, and not 4.** With 4 the simulation gave the same. The buffers that lie open for the chip hold 8 MiB, and a buffer takes about three pictures to come back ([D-0063](0063-pixels-go-through-open-buffers.md)).

## What it gives up

- On a line of 30 Mbit/s a zoom may take the whole line for as long as the 8 MB last. Whatever else uses that line feels it.
- A person who goes on zooming and dragging for longer gets 2 MB a second, where it was 2.4.
- The time of sending is read from the clock of the browser, which may go by steps of 0.1 ms.
- On a slow machine, the way out stays as coarse as it was. Its tiles would have to be lighter, or quicker to unpack.

## What it changes

`docs/limits.md`: "The line". It takes the place of what [D-0066](0066-the-order-of-loading.md) says of the bytes a second, and of what [D-0069](0069-how-pages-are-fetched-and-taken-in.md) says of the 1 MiB while the view moves. In the code: `engine/load/loader.ts`.

## How it is tested

- `tests/load/loader.test.ts`: 8 MB come as fast as the line brings them, and none of the 20 s in a ride of 45 s brings more than 48 MB. Kept pages take nothing of that. A quick machine sends 2 MiB for a picture, and one that needs all the time for 1 MiB sends that.
- `tests/brain/order.test.ts`: over a quick line, on the way out from a place that one has just jumped to, nine of ten pictures are one level behind at most. Before, it was so in 9 of 100.
- It belongs to gates 7 and 16.
