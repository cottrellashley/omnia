# D-0033: Orbits, marks and the glare of stars are light, laid over the picture

- Date: 28 December 2026
- Status: accepted for how it is drawn. How it looks is the owner's to judge, and no laptop has timed it
- Decided by: the agent that built change 0013
- Raised by: change 0013, and the owner's words that the way from the planets up has to feel like Cosmoscope (R37) and look awesome (R44)

## Decision

**From space nothing is inked, so what is thin there is light.**

| What | How it is drawn |
|---|---|
| The line of an orbit | As the trail of its body: bright where the body is, and fainter the longer ago it was there. After one whole turn 12% is left |
| A mark | A point, in a thin ring that keeps its size in the picture |
| The glare of a lamp | A white and burning point from far off. The closer the eye comes, the more the face of the star shows, and the less glare lies round it. How much there is at all goes by the light that reaches the eye ([D-0127](0127-stars-one-can-fly-to.md)) |

**The colour of a line and of a mark is that of its body from afar.** Each look in the kit has one such colour, and a body that gives light has the colour of that. A body on its way from one look to the next has a mix of both. So a plan says the look and the light of a body also where only its mark is drawn. The glare far out has the colour of a body that is 0.62 times as warm. That is a convention: it makes suns golden. A star much hotter than the Sun keeps its own colour, which is blue.

**Lines and marks have the size of the screen,** in however few pixels the light below them is worked. They are drawn in the pass that shows the picture, so they take no pass of their own. That pass works in amounts of light and lets the chip turn them into the numbers of the screen. So a line is as thick over the dark as over a bright planet. A canvas has to allow that view of itself.

**Each pixel of a line asks the picture below how deep it lies.** What stands before the line hides it, and what lies behind does not.

**The glare is worked with the light,** in the pass that works the light out. A look at 24 places of the lamp's disc says how much of the lamp is free, and there is as much glare. It goes clear together with the body of the lamp, and the light that the lamp gives stays ([D-0081](0081-what-stands-in-front-and-behind.md)).

**A ball grows out of its mark without a jump.** It starts under the point of the mark, which hides it, and the point is gone when the ball is three times as large. The ring fades while the ball grows from half of it to the whole.

## Why

- R44 has a globe look as a camera would see it, so a line of ink beside it would belong to another picture. In the first pictures, white rings and grey lines looked like a diagram. In the colours of their bodies the lines belong to them.
- A trail says which way a body goes, in a still picture as well.
- Ink and names stay at the size of the screen when a slow laptop works light in fewer pixels ([limits.md](../limits.md), "What gives way, and in what order"). A thin line suffers from that more than anything else, so it follows the same rule.
- A pass that takes a picture up again and lays it down costs an Apple chip the way to its memory and back, for each pixel. Two passes that are there already cost nothing more.

## What it gives up

- Where the light is worked in fewer pixels than the screen has, the edge at which a ball hides a line is as coarse as those.
- Lines and marks lie over each other in the order of the plan, and not by depth.
- The shine of a sun does not reach what lies beside it in the picture. It is laid over all of it, and lights nothing.
- A picture holds 512 orbits, 2,048 marks and 16 glares at most. What is beyond that is left out. A swarm is not drawn by this stage.

## What it changes

[design.md](../design.md), "The look". `engine/stages/system`, `engine/draw`, `engine/shared/finish.wgsl`, `kit/looks`, and three fields of a plan: `afar` of a thing and of an orbit, and `shows` of a lamp.

## How it is tested

`tests/draw/system.chip.test.ts` draws plans that are written by hand on the software chip, and holds each pixel against where the thing was. It has lines in perspective and without, a ball in front and behind, a moon that covers its star, and a picture whose light has a ninth of the pixels. `tests/draw/system.test.ts` has the ball that grows out of its mark, and `tests/brain/ball-seen.test.ts` holds what a plan says of a body from afar against the oracle.
