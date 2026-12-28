# D-0010: The drawing paths, the crossings in scale and in time, and who owns a pixel

- Date: 28 December 2026
- Status: accepted as the count to plan by. The tables are corrected as each part is built. [D-0048](0048-how-a-ball-changes-with-time.md) adds a fifth sort of crossing in time
- Decided by: the designer
- Raised by: review, blocking fix 6 (Fable max A3; both other reviewers in part)

## Decision

**The design's summary understated the engine.** "Ten kinds, four stages and one way of crossing" is replaced by three tables in `docs/design.md`.

1. **Kinds against stages.** A kind is drawn in more than one stage, and a swarm of galaxies seen from any side is a different path on the chip from a swarm of people on tilted ground. The count to plan by is about fifteen drawing paths.
2. **Ten sorts of crossing in scale**, from the diagram at the top of the ruler down to the diagrams at the bottom, with one that the design never described: from space straight into a sample of gas, where nothing is chosen.
3. **Four sorts of crossing in time**, each with a rule: a thing is born or ends while chosen; a happening hands over to a stable form; things merge or split; the substance under the pin changes with the date.

**Two kinds add no path of their own.** A map on a globe and ground are two recipes and one path on the chip: the far and near levels of one pyramid. A clip is a prepared happening whose parts are ordinary swarms, clouds and bodies with keys close together in time.

**Who owns a pixel in an overlap.** Identity and depth have one owner at each pixel. Colour is joined after light. Three methods are allowed, and each crossing names the one it uses.

| Method | Used for |
|---|---|
| Parent and child are read in one step | Tiles: the levels of one pyramid |
| The inner thing owns every pixel inside its own outline, and the outer thing owns the rest | A mark that grows into a body, and a surface that opens into a specimen. This is the default |
| Two lit layers are joined after the ink | Only by a decision note, where neither of the others can work |

Ink is drawn after the owner of each pixel is settled, from that owner's strokes.

**A crossing has a pass mark**, proposed from the second design: a jump of at most 0.25 pixel at the handover, a pinned point that drifts at most 0.1 pixel against a high-precision answer, and light that agrees within 2%.

**The tiny worlds hold one of every row** of all three tables by the end of milestone 1.

## Why

Change 10 builds the first crossing, and milestone 1 claimed to prove "every crossing". Nobody had listed them. Crossings along time had no rule at all, though the owner's core requirement is that time is always smooth: a person who holds a place at 100 m across and drags the date over the moment a body gains its surface passes from a clip to tiles, and nothing in the design covered it. The cook's check of cover finds holes. It cannot see a jump between two pictures that are both covered.

"Blended part by part, with shares that add up to one" cannot be done to an identity, which is a whole number. And if two sides share pixels in proportion, then halfway through half of all neighbouring pixels belong to different sides, and a step that finds lines from changes of identity finds them everywhere.

## What it gives up

The comfort of a small count. Milestone 1 is larger than "small", which is one reason it is split in three (D-0011).

## What it changes

`docs/design.md`: the lead, "Four stages draw everything", "Crossings", "The ten kinds of asset", promise 4. `docs/plan.md`: milestone 1.

## How it is tested

Gate 4. Each crossing is filmed going in, coming out, with its tiles arriving late, and with the date run forward and back across every birth, end and change of stage, at three widths.
