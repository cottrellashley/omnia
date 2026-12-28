# D-0063: Pixels go to the chip through buffers that lie open

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that measures the engine
- Raised by: the first run of the rig on a real chip, where sending tiles was the one trial beyond its number

## Decision

**The engine writes pixels straight into buffers that the chip can read.** Sixteen buffers of half a MiB lie open for writing. What is written to a slot of a pool goes into one of them. At the start of the next picture they are shut, and the chip copies the pixels to their slots. A buffer opens again when the chip is done with it.

**Nothing waits.** Where no open buffer has room, what was sent before is handed over at once, and the new pixels go by the call that the browser has for it, `writeTexture`. So what was written last is always what stays.

**Whoever uses a pool sees no difference.** The call is the same. What is written is there when the next picture is drawn, and not before.

Small numbers, such as where the eye stands, go by `writeBuffer` as before.

## Why

`writeTexture` was slow on every machine that was tried. These are milliseconds in the thread of the engine, for one picture out of 60 a second.

| 1 MiB for each picture | In the middle | For 95% |
|---|---|---|
| MacBook Pro with an M4 Pro, `writeTexture` | 1.19 | 1.27 |
| MacBook Pro with an M4 Pro, open buffers | 0.22 | 0.46 |
| A machine in the cloud, `writeTexture` | 0.60 | 0.80 |
| A machine in the cloud, open buffers | 0.30 | 0.40 |

The limit is 1 ms for 95%. The MacBook Pro is no measure laptop. It ran on its battery, its page was hidden, and the browser was Chromium 156 inside another program. So these numbers are evidence, and nothing here is measured yet. The cloud machine has 4 cores and no graphics chip. The time is work of the processor, so it says something all the same.

Other ways were tried on the MacBook Pro at the same time. One call for four tiles took 0.94 and 1.23 ms, sixteen smaller pieces 0.84 and 1.42, and a buffer that is filled by `writeBuffer` 0.95 and 1.32. Pictures that the browser holds as image bitmaps took 0.27 and 0.49. They are no faster, and a browser may change their colours on the way.

**How much a journey sends.** At one power of ten a second about 330 tiles come each second, or 5.5 for each picture. In the journey of the rig one tile of the plain ground, in three pieces, took 0.26 ms by `writeTexture` on the MacBook Pro. All of them would have taken most of the 2 ms that the engine has for a picture.

## What it gives up

- 8 MiB on the chip are always held for this. They count as data in flight on [limits.md](../limits.md).
- Pixels that are sent when no picture follows stay in the buffers. Whoever reads a slot back without a picture has to hand them over first, by `carry`.
- The chip copies rows that start at a multiple of 256 bytes. A picture with other rows is written row by row, which took twice as long on the cloud machine. So pictures of tiles should be 256 pixels across, with their border.
- It was not tried in Safari or on Windows. The rig times both ways, so a run tells whether it holds there.

## What it changes

`docs/design.md`: "The fixed room". In the code: `engine/gpu/sending.ts` is new. `engine/gpu/pools.ts` sends through it, and `engine/gpu/passes.ts` hands over what was sent before it draws. The trial of sending in `apps/rig` includes the handing over, and tells what the call of the browser costs.

## How it is tested

- `tests/gpu/sending.test.ts`, with a chip that is made up: what is sent comes in order, rows of any length come whole, a full ring goes the slow way and the last write stays, a buffer is not used before the chip is done with it, and a lost chip breaks nothing.
- `tests/gpu/pools.chip.test.ts`, on the software chip: a slot that is written to more often than the buffers can take holds what was written last.
- It belongs to gate 16.
