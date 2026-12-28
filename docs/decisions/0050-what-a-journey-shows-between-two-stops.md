# D-0050: What a journey shows between two stops

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It narrows the sixth rule of [D-0004](0004-fast-time.md), which called every stop of a story a jump
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the contract and the plan, before the brain was built. A journey gave its stops and the seconds between them. Nothing said what is seen on the way

## Decision

**The clock gives the share of a leg that is done, and all that changes on the leg goes by that share.** A steady leg runs at one speed. A gentle one sets off from a standstill and comes to one.

- The width goes through equal numbers of doublings in equal shares.
- The date goes through equal stretches of time in equal shares. The pace is that of the date, so each thing shows its look for speed as in any run. While the clock is held, the pace is zero.

**At a stop, the view is the one that its author gave.** Only the last stop may give a pace, because time goes on from there once the journey is over. At any other a pace would count for nothing, and it is refused. A rest is a leg to a stop with the same view. To let time run at a stop, give another stop with the same view and a later date.

**The way between two stops is told outward from the closer one.** That is the one with the narrower picture. Where both are as wide, it is the later one. On the way the view has the chosen thing, the layers and the marks of the closer stop. So on the way in they are there from the start, and on the way out until the arrival.

**The view of the closer stop is carried along as by a person who only zooms and lets time run, both at once.** What then still sets the picture of the wider stop apart is left over, in three parts:

- the side from which it is seen,
- how far the top of the picture is turned against north,
- how far the picture is slid, counted in its own widths.

It wears off evenly, from all of it at the wider stop to nothing at the closer one. With the ground in front, the way over the ground also shrinks with the width, as it does after a click.

**The picture never jumps on a leg.** Where the ground comes in front or goes, and at each instant where something begins, ends or changes, the picture stays as it is. What is still to go is measured anew from there.

**A view on the way is an ordinary view.** It holds what is still to go as a view holds what a click left over, and its pin follows the thing, as after a click. So it can be written as a link. A person who takes over goes on from the very picture that they see.

The way back between two stops of different widths is the same way.

## Why

**The pages did not say it, so the first program that needed a rule made its own.** The rig chooses the next thing as a leg begins, and moves each pair of angles by itself. Held against the oracle of the picture, that jumps at five places in the journeys of the two tiny worlds.

| Where | What the rig's way does there |
|---|---|
| First world: the ground comes in front, on the way in to the planet | The picture turns by 79.8 degrees at once |
| First world: the leg to the town begins | It turns by 1.0 degree |
| First world: the ground goes, on the way out | It turns by 58.5 degrees |
| Second world: the ground comes in front | It turns by 69.9 degrees |
| Second world: the leg to another planet begins | It turns by 139 degrees, and slides by 22,000 widths |

The journeys that the rig measures with today go over a field of plain shapes, where none of this is seen. The journey of part 1a goes through two crossings, and stories come after it.

With the rule of this note nothing jumps at those places. A search went over 814 random legs in both worlds, with 1,411 places where the ground comes or goes, or something begins, ends or changes. It found no jump.

**Why from the closer stop.** The closer picture shows the smaller place, so an error in the way is seen most there. Counted from it, what is still to go shrinks to nothing as the picture arrives.

**Why the pin lets go.** While the ground of a body still hardens, a pin on a place gives only a part of the way over the ground, and the pair of the stars gives the rest. No such view could hold the picture of every leg. The search found this. With the pin kept, the picture turned by 80 degrees at once on one leg.

These were left alone:

- **A way that the engine finds by itself,** out until both things are seen and in again. That is what a button "take me there" may want. A journey is what its author made, and a tool can add the stop between.
- **A leg as a click, a zoom and a run of the date,** one after another. What a click leaves over is gone after four doublings, however long the leg is, and the way depends on which of the three comes first.

## What it gives up

- A leg between two things that are never in one picture flies through all that lies between, in the seconds that it has. The author goes out until both are seen, and in again. No check says so yet.
- Between two places on a globe, longitude and latitude each go evenly. That is not the shortest way.
- The picture does not jump where the ground comes in front, but its turn can change speed there.
- What is still to go is held in ordinary numbers of about 16 digits. After a flight over 50 million million widths, one picture was off by a tenth of its width.

## What it changes

`contract/journeys.ts` refuses the pace, and its `progressAt` works out how far a journey has come. The brain, the rig and a page that tells a story can all ask it. `docs/design.md`: "How a person moves", "When time runs too fast to show" and "On top: stories". `docs/glossary.md`: the closer stop. `docs/changes/0013-system-and-first-crossings.md` builds the way in the brain.

## How it is tested

For gates 4, 13 and 16.

- A new oracle, `tests/oracles/travel.ts`, gives the view that a journey has come to. Its test works out legs by hand: from a star to its planet, over the ground, through the join, over the birth of a village, and while a ground still hardens.
- In both tiny worlds, no leg of a journey and no random leg jumps at its ends, at a join or at an instant. Every view on them can be opened, and goes to a link and back unchanged.
- `tests/contract/journeys.test.ts` holds the clock. In `tests/contract/bad`, a journey gives a pace in passing.
