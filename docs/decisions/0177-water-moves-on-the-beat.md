# D-0177: Water moves on the beat, and is drawn anew 12 times a second

- Date: 28 December 2026
- Status: accepted for how a loop runs. That water moves at all while the date stands still is assumed until the owner confirms (question 10)
- Decided by: the agent that keeps the look
- Raised by: question 10, and the strokes on water of [D-0175](0175-one-paint-for-every-scale.md), which stood still

## Decision

**The engine lets the beat run.** One beat takes 12 seconds, and what moves on it ends as it began. It never touches the date.

**The strokes on water sway on it.** They grow, shrink and give way to others in the place where they lie. The broad ones go 0.3 steps of their pattern to and fro, and the fine ones 0.7. After one second about a quarter of what one sees on the water is new. The grain of the paint stands still, and so does the ink along a shore.

**A picture that stands is drawn anew only while something in it moves on the beat.** Water moves in steps, 12 drawings a second, as in a film that is drawn by hand. Samples of matter move evenly, with every picture. A picture with neither is drawn once.

**The page is told of a picture only where more than the beat has changed in it.** So whoever waits for a settled picture hears of it once.

**On two occasions the beat waits.** It does not run for a visitor whose system asks for less motion. At rest it does not run on a chip that has no time for all the pixels either, and goes on from there once the view moves.

The numbers are proposals. No laptop has measured what a loop costs.

## Why

A drawn sea that stands still looks printed. Twelve drawings a second look like a film that is drawn by hand, and take a fifth of the work of sixty.

The strokes change in their place because the pattern is moved straight up through the ground. Had it been pushed along the wind, all of the water would slide past its shores in one piece.

## What it gives up

- A chip that could rest works at each drawing while water shows. On a battery that counts.
- The page says nowhere yet that the water moves in a loop. The design asks for that.

## What it changes

- [design.md](../design.md), "The view", and [look.md](../look.md).
- [limits.md](../limits.md), "The loop that samples of matter move on".
- `engine/run/`, `engine/draw/loops.ts`, `engine/shared/paint.ts`, `kit/looks/` and `apps/omnia/page.ts`.
- `tools/browser/`: the pages of a test are opened as for a visitor who asks for less motion, so their pictures are those of a beat that begins.

## How it is tested

- `tests/draw/paint.test.ts`: a beat ends as it began, no step of it is a jump, the water never halts, and the grain stands still.
- `tests/draw/loops.test.ts`: which pictures have something in them that moves on the beat.
- `tests/run/run.test.ts`: how many pictures a second a view gets that stands, with water, with a sample and with neither, for a visitor who asks for less motion, and on a slow chip.
- `tests/draw/on-the-ground.chip.test.ts`: the water in a picture changes on the beat, and no pixel of the land does.

A picture follows from its view and its window as before, so gate 1 holds.
