# D-0057: Ground that is not here yet is a plain grey disc

- Date: 28 December 2026
- Status: accepted for when it shows. How it looks is the owner's to judge
- Decided by: the agent that mended faults of the globe, for change 0012
- Raised by: a search for faults. While its first pages were on their way, a planet showed as bare ground without its land, or as black night at noon

## Decision

**A person never sees a false globe.** A ball shows its ground only once it is known what lies on it, and what lights it. Until then it is a plain and even disc in a dim grey, with nothing on it. It has no day side, no night side, no air and no clouds.

| What is still on its way | What the ball shows |
|---|---|
| Its coarse looks | The plain disc. Once its tiles alone make up the picture, each tile that is here shows, and the disc stays where one is not |
| Every lamp | The plain disc, but for a body that shines by itself |
| Finer tiles only | Its ground, a little coarser, as before |

Where all pages that could tell of a lamp are here and nothing shines, it is night, and that is drawn.

**It goes over in one step.** The disc gives 0.05 to 0.06 of the light of white ground at noon. That lies between night and day, so the step is small. It happens once after a jump, and does not go back while the ball stays in the picture, because a page that a picture rests on stays held.

## Why

- Change 0012 and gate 7 ask for a plain "not here yet" for whatever has not come. The plan said of each ball whether its looks are held, and nothing that draws read it.
- A grey that is the same all over cannot be taken for ground, for night or for a hole in the sky.

## What it gives up

- The step is not faded. A picture follows from its plan alone, and a plan holds no clock. A fade would need to know when a page came.
- Where one of several lamps is on its way, the ball shows in the light of the others.

## What it changes

`engine/plan/waiting.ts` says how much of a ball may be drawn. `engine/stages/surface` and `engine/shared/light.ts` read it. No limit and no gate changes.

## How it is tested

`tests/draw/waiting.test.ts` holds each case. `tests/draw/not-here-yet.chip.test.ts` draws them on the software chip: the disc, a globe without its lamp, and one of which half the tiles are here. Both stand in front of gate 7.
