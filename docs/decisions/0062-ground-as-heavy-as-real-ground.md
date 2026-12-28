# D-0062: The trials draw and unpack as much ground as a real picture holds

- Date: 28 December 2026
- Status: accepted. No laptop has run it yet. It replaces the ground of the trial "Reading heights" in [D-0019](0019-the-rig.md)
- Decided by: the agent that measures the engine
- Raised by: a count of the tiles in random pictures at the fixed tilt, and a study of how few bytes a tile of real ground can take

## Decision

**The ground of the trials has 140 tiles, where it had 87.** Its number stays: 2.4 ms or less, for 95%.

**Each pixel of it does what a pixel of real ground may have to do.** It works out its slope, and how the ground bends there, from the 16 heights round it. It blends the 4 histories round it, each looked up in a list. It reads how much of the sky is open. The heights are whole steps, which no chip blends by itself.

**There is an eleventh trial: unpacking the ground of a whole picture.** 140 packed pages of ground are handed over at once to 3 workers, while pictures go on being drawn. The number is 250 ms or less for 95%, from handing them over until the last is ready for the chip. Beyond it, four tiles share one page, or the heights are packed without a picture.

This note does not decide how a page of ground is packed. It makes the two trials that the choice needs.

## Why

**The count of tiles was the count from straight above.** At the fixed tilt a picture of 1280 x 720 takes in more ground. The oracle for the tiles of a view counted them, over 2,000 random pictures at each of the levels 7, 11, 15 and 19.

| Tiles in a picture | On average | For 95% of pictures | The most |
|---|---|---|---|
| Straight above, as a level first comes | 87 | 100 | 108 |
| Straight above, as the next one comes | 27 | 32 | 36 |
| At the fixed tilt, as a level first comes | 117 | 134 | 145 |
| At the fixed tilt, as the next one comes | 36 | 42 | 47 |

These are counts, so they hold on any machine.

**A pixel used to read one height and nothing else.** Real ground asks for more. Slopes can come ready made with each tile, or the chip can work them out. In a study on 1,727 tiles of real ground, slopes that came ready made were 4.2 kB of a tile in the middle case and 16.0 kB for 95%. The plan has about 24 KB for all layers of a tile. So the way that sends no slopes is worth much, if a laptop can draw it in time. Only a laptop can say so. The file also tells what the ground costs with nothing read for a pixel, and with half as many squares along a tile. So it shows where the time goes.

**Nothing had timed the unpacking of a whole picture.** After a jump with nothing held, all the ground of a picture comes at once, and a true picture is due within a second. The line needs up to 0.6 s of that on a new connection. A quarter of a second for the workers leaves room to draw. On a machine in the cloud with 4 cores, 134 such pages took 138 to 224 ms. That says little of a laptop.

**The same heights everywhere.** A page holds a grey picture, and each browser unpacks that with a reader of its own. The trial holds the heights of its four pages against values that another reader gave. Where one height differs by one step, it gives no number.

## What it gives up

- A run takes about 40 seconds more, so about seven minutes.
- A file from before this note tells of a lighter ground under the same name. The commit in the file says which it was. There is no such file in this repository.
- The journey of the rig goes over the same ground, so it became heavier as well. It still decides nothing.
- The pages of the trial have one form. Other forms, such as four tiles in a page, are not timed.
- A browser that cannot read the pixels of a picture in a worker has no number for the new trial. It says so.

## What it changes

`docs/limits.md`: "The trials", and `limits/limits.json` with them. `docs/design.md`: "The level of a picture". `docs/plan.md`: "Milestone 0". The steps for the owner. In the code: the plain ground and its packed pages in `apps/rig/shapes`, the new trial in `apps/rig/trials`, and two more formats in `engine/gpu/pools.ts`.

## How it is tested

- The oracle counts the tiles of 200 random pictures from straight above and 200 at the fixed tilt, and holds them to the numbers above.
- The heights that a page gives are held against a slow sum with fractions, pixel by pixel. A page with one wrong bit is refused.
- `tests/rig/rig.chip.test.ts` runs both trials to their end. In a browser that gets one height wrong by one step, the new trial gives no number and says why.
- `tests/limits.test.ts` holds the reads of the shader to those on the page of limits, and the 250 ms to a quarter of the time after a jump.
- It belongs to gate 16.
