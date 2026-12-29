# D-0275. Showing a surface

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent implementing the first History View
- Raised by: [R21 and R23](../requirements.md#what-the-engine-must-make-possible) and [R72 and R78](../requirements.md#how-the-parts-serve-the-goal)

## Decision

When the picture centres on a round, mapped globe, its [notice](../../engine/act/notices.ts) can include `surface`. This gives the body's id, its centre and radius in widths of the picture, the directions of its three ground axes and the perspective of that picture. All are plain data from the same plan that drew it. A width is the short side.

A View can [place a mark](../../apps/omnia/history/project.ts) at a longitude and latitude on that globe. The site decides which places matter at this date and scale, and what a click means. It leaves out places beyond the horizon or outside the picture. Nothing about a subject goes into the engine.

## Why

A stop on a journey may have no named thing there. The angles of the view alone would miss a turn left by a click, the lean of the eye and [the change of perspective](0090-space-is-seen-in-perspective.md). The [one notice for a picture](0053-one-door.md) already reaches every caller. Sending the geometry once lets each caller place its own marks without asking the worker about each one.

## What it gives up

The coordinates belong to the globe at the date shown. They do not follow a moving plate. The notice leaves out the surface when the ground begins to rise into hills and streets. A mark there would need a height and a way to tell what hides it. The first projection tests for the globe's own horizon. It cannot tell whether another body passes in front.

## What it changes

[What the universe tells](../design.md#what-the-universe-tells), the picture notice in `engine/act`, its preparation in `engine/run` and its use in the site. The controls, saved views and release format stay the same.

## How it is tested

[The projection tests](../../tests/omnia/project.test.ts) compare positions with the picture oracle in both tiny worlds, from orbit down to a tilted map. They also check that a mark lands where the engine puts the town after a turn and a shift. They cover the far side, the edge of the picture and leaving the globe. These are checks for [gates 4 and 11](../gates.md#the-twenty-three-gates).
