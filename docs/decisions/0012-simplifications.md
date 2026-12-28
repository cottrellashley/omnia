# D-0012: The simplifications taken now, and those left open

- Date: 28 December 2026
- Status: accepted
- Decided by: the designer
- Raised by: the simplifications that the three reviews offered. None gives up anything the owner asked for

## Decision

**Taken now.**

| Simplification | What it replaces | Offered by |
|---|---|---|
| A designed look for speed | True averages of the finished look, kept as levels in time (D-0004) | Opus max, Fable max |
| One uniform line of time, with finer clocks only where needed | Whole ticks in named stretches everywhere (D-0003) | Opus xhigh, Opus max |
| One engine worker | A brain in a worker and the chip in the page (D-0007) | All three |
| One page to a file until hosting is tested | Packs read by byte range from the first milestone (D-0006) | Opus max, Fable max |
| Lives sorted into bands by their length | Lists of who stands, kept every 256 changes | All three |
| A clip adds no drawing path | A clip as a tenth path on the chip (D-0010) | All three |
| One path on the chip for the far and near ground | Two paths with a join between them (D-0010) | Opus xhigh, Opus max |
| One means of shadow first: a small depth picture from the lamp near by, and relief shading prepared with the tile far away | Marching over heights, about 30 million reads a picture. It is added only if milestone 4 measures a need | All three |
| A table of slots for the fixed room in milestone 1 | A scheduler that prices worth against cost. It comes when a recorded journey shows the table failing | Fable max |
| Plain WGSL files, joined by a small build step | WESL, which the reviews found still below version 1 | All three |
| The measure laptops draw the photographs on a real chip at the end of each milestone | A hosted Mac every night. Decided again at milestone 2 | Opus xhigh, Opus max |
| The page draws at most 40 names, by rank, in milestone 1 | A full system for names. The real one is decided by a note before milestone 2 | Opus max |
| A parallel view in all four stages for the first thread | A lens with depth in space (assumed: D-0013, question 3) | All three |
| The cook does not check stories | A law of the cook that plays every story. Checking the stories that the site ships is a step of the site's release | Fable max |

**Left open, with the milestone that decides each.**

| Open | Decided | The choice |
|---|---|---|
| Two drawing programs, one that turns freely and one for the ground, with the four stages as settings | Milestone 1b, when the Specimen stage is built | Opus xhigh offers it as the largest saving. The other two keep four stages. Build the Specimen stage as a setting of the turned program unless something forces a difference |
| Who draws names | Before milestone 2 | The engine on the chip from letters that the cook prepares, or the page over the picture |
| Where raster ground stops | Milestone 4 | Nineteen levels to about 7 cm a pixel, or stop at about 1 m a pixel and use shapes and materials closer in. One reviewer's estimate for one date of Rome is 26 MB in place of 6.6 GB |
| Packs, and where they are hosted | After the hosting test, before milestone 2 | Pack sizes, byte ranges and the host |
| Pictures with depth for props | Milestone 4 | Shared models with hidden faces removed come first. A picture with depth is used only where it beats a model at the same look |

## Why

The owner asked for "simplifications and also more detail". Each row removes a part that the first milestone does not need, or replaces a part that could not be built as written.

## What it gives up

Each row says what it replaces. Nothing the owner asked for is among them.

## What it changes

`docs/design.md` and `docs/plan.md` throughout. The proposed tools no longer include WESL. The nightly run on a hosted Mac leaves milestone 0.

## How it is tested

No test of its own. Each open row is closed by a decision note at its milestone.
