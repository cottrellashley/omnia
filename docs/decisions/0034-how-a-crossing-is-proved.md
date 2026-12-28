# D-0034: A crossing is proved by its pictures, with whatever only moves taken out

- Date: 28 December 2026
- Status: accepted for how it is measured. The pass marks are still proposals
- Decided by: the agent that built change 0013
- Raised by: gate 4 and change 0013. They say what has to agree, and not how it is measured while everything moves

## Decision

**One command draws every crossing of a world and says which of them jump:** `npm run prove -- <folder of recipes>`. It takes each body that has a ground, and proves the crossing from its mark to its globe in four ways.

| Proof | What is held against what |
|---|---|
| The zoom in | Each picture of a steady zoom against the next one, wherever something comes to be drawn in another way |
| Both sides | The ball as its parent holds it against the globe out of tiles, in one view |
| Its tiles late | Pictures one after another while tiles that came late come out ([D-0036](0036-a-late-tile-comes-out-softly.md)), at three widths |
| The dates | The last tick at which something is drawn in one way against the tick after it, over all the time in which the body has a ground, at three widths |

**Whatever only moves is taken out first.** From one picture to the next everything grows, turns and shifts, as it should. So the first picture is drawn again with all its things in the places where the second one has them. What is still different then is a jump. What comes new into a picture is drawn in the places of the first one instead: whatever lay beside the picture there has come in over the edge, and has not jumped.

**A jump is told as a length.** The two pictures are held against each other in patches of 16 by 16 pixels. The length says how far an outline would have to move to change a patch by as much. It is never less than the true way, and at most twice as much. Over a flat patch, a change by 2 steps of 255 counts as a quarter of a pixel. One is what no eye finds, and three is what most do.

| What | The most it may do |
|---|---|
| Whatever fills a place in the picture | It jumps by 0.25 pixel, the mark of gate 4 |
| Lines and marks | They jump by 1 pixel, the mark that gate 20 has for strokes |
| The light of each ball, over all of its disc | It changes by 2%, the mark of gate 4. It counts for nothing while a ball in front goes clear |

**What a recipe begins, ends or switches at a date is no crossing.** A life that ends, or a layer of a map that goes over into the next at once, has to come in one step ([D-0023](0023-pages-and-grids-of-distances.md), [D-0048](0048-how-a-ball-changes-with-time.md)). It is left out of both pictures, and everything else in them is still compared.

**No step is drawn a second time.** What came out of it is kept beside the cooked pages, under a name that is made from both plans and from all the code that draws. So a change of one body costs the pictures of that body alone, and a proof that was stopped goes on where it was.

## Why

- Two pictures of one view are easy to compare, and a zoom has no two pictures of one view. A limit on the difference between neighbours would have to let through all that moves, and would then hide a jump.
- An eye finds a jump by how far something goes, and gate 4 has its mark in pixels. A share of changed pixels says nothing of the kind.
- The first runs over both tiny worlds found faults that no test had: the shadow that touches the edge of a small moon came at once, by 0.39 pixel, the air of a small planet flickered by up to four times its light, the ring of a mark broke off at the edge of the picture, and the line of an orbit came in over that edge at once. All of them are mended, and the first two are told in [D-0035](0035-a-small-ball-with-air-and-shadows.md).

## What it gives up

- It takes minutes on a software chip, so it is no part of the one command. That one runs its test, which proves one crossing and finds the faults that are planted in it.
- It holds each plan against the next. A threshold inside a shader, which depends on nothing but size, is the same in both and is not seen. Tests of the stages have to find those, as `tests/draw/balls.chip.test.ts` does for the air.
- It leaves out the stars and the gas far behind. No crossing touches them, and they took most of the time.
- A body can have over a thousand dates on which its picture changes. It looks at 48 of them at most, spread over all of its time.
- Whether a move is even, and feels right, is not its question. That is for the films, and for the owner's eye.
- It proves the crossing between a mark and a globe, in scale and in time. Every further sort of crossing gets its proof from the change that builds it.

## What it changes

`tools/prove`, and the page that draws for it, which `tests/draw` shares. [CONTRIBUTING.md](../../CONTRIBUTING.md): the command. [limits.md](../limits.md): the seconds that it takes. [design.md](../design.md), "The pass mark of a crossing".

## How it is tested

`tests/prove/compare.test.ts` moves an outline by known lengths. `tests/prove/places.test.ts` has the things that are put in the places of another picture. `tests/prove/prove.chip.test.ts` proves one crossing of a tiny world on the software chip, and plants a ball that stands a pixel aside, one that is too dark and one that lacks a layer. All of it stands for gate 4.
