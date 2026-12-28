# D-0176: The picture of the lamp is laid over what the eye sees

- Date: 28 December 2026
- Status: accepted. It changes the order of the passes in [D-0203](0203-shadows-ink-and-edges.md)
- Decided by: the agent that keeps the look of the ground
- Raised by: change 0020. Close by, straight roofs threw shadows with teeth

## Decision

**The picture of the lamp covers what the eye sees of the ground, and nothing more.** Until now it reached from the lowest ground up to the top of the highest thing near by, because that could show. In lower Manhattan that is a tower of 541 m. So in a park beside it, seen 100 m across, a pixel of the lamp was 37 cm long on the ground, and the edges of all shadows had teeth. Now it is 9 cm there, and 3 cm in place of 31 where 30 m show.

**The chip finds out what the eye sees.** The stages fill the picture first. Then a small pass looks at every second pixel of it in each direction, and lays the picture of the lamp over just those places. After that the lamp gets its picture, and then comes the light. The passes stand in this order: the cover, the surfaces, the room for the shadows, the shadows, the light, the ink and the finish.

**The pixels of the lamp still keep their places on the ground.** They lie on one of four grids there, or on a half of it, or a quarter, and so on. The machine of the visitor says in 64 bits where these grids lie. So no shadow trembles while the view slides.

## Why

A picture of the lamp has 2,560 pixels a side at 1,600 by 900. They are enough for sharp shadows at every width, if none of them is spent on places that nobody sees. A larger picture would cost memory in every view, and still be too coarse beside a tower.

The machine cannot know what shows without asking the chip, and no picture may wait for such an answer. So the chip does it alone.

## What it gives up

- A pass more, which reads a quarter of the depths of the picture. No laptop has measured it.
- As something high comes into the picture, the pixels of the lamp grow by a fifth at a time. That moves the edge of a shadow by less than a pixel.

## What it changes

`engine/shared/shade-fit.ts` and its shader are new. `engine/shared/shade.ts` still says how the lamp sees all that could show, and now also where the grids lie. A pass that works something out can say that a picture does not need it. "Light" in [design.md](../design.md) says it too.

## How it is tested

`tests/draw/on-the-ground.chip.test.ts` draws the shadow of a straight roof 40 m across, beside a tower of 700 m, and holds its edge against a straight line: no place of it is off by more than three quarters of a pixel. It also lays two pictures over each other that lie a few pixels apart.
