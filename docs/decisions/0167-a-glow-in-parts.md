# D-0167: While something moves, a glow is worked out in parts

- Date: 28 December 2026
- Status: accepted. Its numbers come from the software chip and from rides on the owner's MacBook Pro
- Decided by: the agent that watches where Omnia is slow
- Raised by: a ride by the clock of the chip. From 22,000 km outward to a million light-years, the glow of the Milky Way took 8 to 11 of the 9 to 12 ms for a picture. All else together took about 1 ms

## Decision

**While pictures follow each other, each works out one pixel of the glow in four.** The other three come from the picture before, from where the same matter lay in it. After four pictures each pixel has had its turn.

**Where the matter lay is worked out for each pixel.** From outside, the light of a galaxy comes from where a line of sight crosses its disc. From inside it comes from far away, so only a turn of the eye moves it. A thing without a disc counts as if all of it lay at its middle.

**A picture at rest has every pixel worked out,** and so has the first one after a jump. When a move ends, one more picture comes with all of the glow. Until then a picture says that it is still coarse.

**What was hidden is not taken over.** Where a globe stood in the picture before, the glow is filled in from the new pixels round that place, and the other way round.

## Why

The glow is followed along each line of sight in up to 64 steps, through ten sorts of matter, and that was done anew for every picture. But it is soft, and from one picture to the next next to nothing in it changes. Round a planet nothing does: the eye would have to go some light-years to see the Milky Way from another side.

These are pictures of the real galaxy at 960 x 600 pixels, on the software chip. Nine or ten were drawn one step of the zoom apart, and the last was held against the same picture with every pixel worked out. A pixel goes from 0 to 255.

| Width | Zoom for each picture | The middle difference | 99 of 100 pixels differ by less than |
|---|---|---|---|
| 22,000 km, and 6 × 10⁸ km | 2% | 0.00 | 1 |
| 3,900 light-years | 3% | 1.2 | 5 |
| 16,000 light-years | 3% | 1.9 | 11 |
| 62,000 light-years | 3% | 1.1 | 7 |
| 250,000 light-years | 3% | 0.1 | 2 |

A zoom of 3% for each picture goes six times as far out in a second.

**Between its pixels, the old glow is read along a curve.** A plain mean of the four nearest pixels blurs it a little more each time that it is taken over.

**The order of the four pixels changes all the time.** With a fixed order, a glow that moves along with it would never be worked out anew.

## What it gives up

- Two more pictures of a quarter of the screen's pixels and one of a sixteenth, 13 MiB in a window of 3,024 x 1,720.
- Clouds that lie very near move a little differently from the disc. While the view goes through them they are up to three pictures old.
- When a move ends, one picture costs the chip as much as every one did before.

## What it changes

`docs/design.md`: "One engine worker". It adds to [D-0121](0121-how-deep-space-is-drawn.md). In the code: `engine/stages/space`, and `leansBack` in `engine/draw/draw.ts` and `engine/run`.

## How it is tested

- `tests/draw/past.test.ts`: a point of the disc is put into two pictures by plain geometry, and found again. After a jump there is no past.
- `tests/gpu/space.chip.test.ts`: a made-up galaxy on the way out, as it is turned and from inside looks the same after seven pictures in parts as in one whole. Behind a wall that goes away its glow is there at once.
- `tests/run/late-looks.test.ts`: when a move ends, the picture comes once more, and only then it is settled.
- It belongs to gates 1 and 16.
