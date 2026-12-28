# D-0103: What the one angle never sees is found on a flat sheet

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015
- Raised by: the owner, who wants whole models to be kept, and only what the one angle can see to be built into the universe

## Decision

**A flat sheet answers what hides what.** Near the ground everything is seen along one way for ever. Along that way each place falls onto the sheet of the ground, and at 45 degrees a place that is 1 m higher falls 1 m further from the eye. Two places hide each other only if they fall together. So the cook takes the piece of the sheet on which a side falls, and takes out of it whatever falls behind each body that stands before it. If nothing is left, the side is hidden. A side that is turned away from the eye is hidden without any search.

**A body is a convex piece of a plan** with upright walls, under one or more planes. Where a line of sight enters and leaves such a body is a sum over the place on the sheet. So the answer is exact also for roofs that slope, for yards, and for houses that stand in one another.

**Only what was there for as long as a building may hide its sides,** stand against its walls, or take sky from it. One answer then holds for every date.

**A piece narrower than 1 cm counts as hidden.** Many of them side by side count as one wide piece.

**Nothing is taken out of the shadows.** A lamp shines from any side, so whatever throws a shadow keeps all of its sides. The cook only marks what the eye sees.

**A wall that a neighbour stands against has no windows.** Something has to stand within 1 m of it along 60% of its length, and cover 4 m of its height, or half of a low wall. A wall higher than 48 m keeps its windows.

**Two bytes tell how much of the sky a wall sees at every height:** how high what stands opposite rises over its foot, and how far off it is, as if the street went on for ever. A byte b stands for b * b / 128 metres. At z metres over its foot, the wall sees this share of what a free wall sees:

    over = max(0, rise - z)
    sky  = 1 - over / sqrt(over * over + gap * gap)

A roof has one byte, from 0 for no sky to 255 for all of it. It goes by the flats and the slopes of the roof, and not by its rim or by what stands on it. What stands more than 150 m off takes no sky away.

**A ground is worked in squares.** Each square brings all that reaches into it, so what is found does not depend on the cut.

The numbers of metres and the shares are proposals. No laptop has measured them.

## Why

A search by rays misses thin gaps and costs a ray for each spot. On the sheet, one answer holds for a whole side. On the machine that runs the agents, one core took about 2 s for the hidden sides of a made-up city of 20,000 buildings, and 10 to 16 s for the light from the sky. That second part takes about a thirtieth of the time since each way walks over squares of the ground, from the nearest outward, and stops where nothing further off can count (`skyline.ts`). For 4,376 sides of a real city it took 0.7 s in place of 21 s, and every one of its numbers stayed as it was. A way now ends 10 cm before the 150 m, so that no answer hangs on how the ground is cut into squares. That moved 4 of these numbers by one or two steps of 255.

In a made-up city of straight rows, 50% of all sides go, and 62% of the walls. In a loose town it is 41%, and nearly all of those are turned away from the eye.

A row of heights along a wall would tell the sky better than two bytes, and would take many more. With two, the foot and the middle of a wall are off by 0.02 to 0.03 on average in a random town.

## What it gives up

- A wall behind a house that was pulled down is kept for all time, also for the years in which nobody can see it.
- What stands on a roof, such as plant or a tank, hides nothing. So a few sides are kept that could go.
- Heights of the ground hide nothing yet. A town behind a hill keeps its sides.
- Where a tower stands behind a low house opposite, the sky of the upper end of a wall is told less well. In one random town the worst was off by 0.26.
- A building that is turned, or another tilt, needs a new search.

## What it changes

New files in `cook/ground/`: `sheets.ts`, `standing.ts`, `hidden.ts`, `against.ts`, `sky.ts`, `skyline.ts`, `sides.ts` and `squares.ts`. No page of the design changes: "Buildings" in [design.md](../design.md) already says that the cook leaves out what the one angle can never see.

## How it is tested

`tests/oracles/rays.ts` shoots lines and tries every side. In twelve random towns of 60 buildings of many ages, 30,000 lines from the eye meet the same place with all sides and with the ones that are left. In six of these towns, fewer than 3 in 100 of the sides that are left are met by no line. `tests/cook/skyline.test.ts` holds the walk over the squares against asking every block. `tests/oracles/sky.ts` counts the free directions over the half of the sky. `tests/cook/squares.test.ts` holds three cuts against no cut. Gates 14 and 22.
