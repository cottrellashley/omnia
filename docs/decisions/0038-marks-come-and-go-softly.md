# D-0038: Marks come and go softly while time runs

- Date: 28 December 2026
- Status: accepted for how it works. The half second is a proposal
- Decided by: the agent that built change 0013
- Raised by: the birth of the Solar System at a million years a second. Each small world that struck another one vanished with its line and its name within one picture

## Decision

**While time runs, the mark of something that has just begun comes out over half a second of watching. The mark of something about to end goes over as long.** Its line, its name and its point of light go with it. The way there is by the same soft steps as on the way in.

**The date and the pace alone say how far that is.** The brain takes the time to the nearer end of the thing's life, and divides it by the pace. So the date can run back through a birth, and a picture still follows from its view and from no history.

**While time stands still, a mark is there in full from its first tick to its last.** Then nothing comes or goes on the screen, and a picture at a date says exactly what there was.

**Two things don't take part.** What a person has chosen, and all that this lies in, is there in full for as long as it lasts. A ball that shows its size is there or not at the exact tick, because no solid body fades in from nothing.

**A picture from above and a piece of ground go by the same half second, where they begin or end while their ball stays.** The one comes out over what lies under it, and the other rises out of the picture from above as it does on the way in. Neither is a new body. Both tell more of a ground that was there before.

## Why

| A mark in full brightness, 60 pictures a second | The most that it changes from one picture to the next |
|---|---|
| At once, as until now | All of it |
| Over half a second | 7% of it |

Around the birth of the Solar System there are sixteen small worlds within a few seconds of watching. Each one blinked out by itself.

## What it gives up

- While time runs, a thing shows a little less at its birth and before its end than it was there. At a million years a second that is half a million years.
- What lasts less than a second of watching never comes out in full. A mark for a passed happening tells that something was there.
- The ball of a small world that strikes a planet still goes at once, and gives no flash. That belongs to the happening.

## What it changes

`Here.alive` in `engine/brain/round.ts`, and what reads it in `things.ts` and `points.ts`. `aliveAt` in the same file, and what asks it about a map in `things.ts` and about a ground in `land.ts`. [design.md](../design.md): "Five sorts of crossing in time". [limits.md](../limits.md): the half second.

## How it is tested

- `tests/brain/ends.test.ts`: every start and every end in both tiny worlds, run through at 60 pictures a second. No mark, line or light changes by more than one soft step, and at rest each is there in full from its first tick to its last.
- `tests/brain/pictured.test.ts` and `tests/brain/risen.test.ts`: a picture from above and the ground of a town, run through their first and last dates in the same way.
- `tests/brain/dates.test.ts`: away from births and ends, the pace changes nothing of what is there.
