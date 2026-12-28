# D-0081: What stands in front of the chosen thing, and what lies behind it

- Date: 28 December 2026
- Status: assumed until the owner confirms: question 32 in [open-questions.md](../open-questions.md). The widths are proposals. [D-0090](0090-space-is-seen-in-perspective.md) gives space its depth. So this note holds where the view is flat, and the stars are drawn at their true places. [D-0024](0024-what-shows-on-the-way-in.md) says that nearness counts from the middle of the picture
- Decided by: the agent that read the two OpenSpace papers
- Raised by: holding the design against the first of those papers ([review/openspace.md](../review/openspace.md)). Its eye stands at a place, so it flies past what is in the way and has the stars behind what it looks at. A parallel view has no such place, and the design did not say what then happens

## Decision

**What stands in front goes clear on the way in.** It shows whole as long as it is no more than 1 width of the picture nearer to the eye than the pin. It is gone from 4 widths on. In between it goes by doublings, and starts and stops gently, as the way in does.

- For a body, its middle counts, and it goes as a whole. For gas, each stretch along the line of sight counts by itself.
- It follows from the view alone. Going out shows it again, and nothing depends on the way that somebody came.
- Its shadow and its light stay whole. So a moon still darkens the ground that it passes over.
- While it is on its way it is drawn with the clear things, and joined after light. [D-0010](0010-the-real-scope.md) allows that only by a note, and this is the note. From the half on, a click goes to what lies behind it.
- On the ground nothing goes clear. A tower stands in front of a street as before.

**Nothing is cut off for lying far behind.** Bodies behind the chosen thing keep their order, however far they are.

**The stars behind a body are a backdrop.** They are drawn by their directions, from the side that the eye looks from, and turn as it turns. The width does not move them. The parent holds this sky for its children, as it holds their lamps. Where the true stars hand over to it is settled when the Deep space stage is built, in part 1c.

## Why

**The case is real, and close to home.** Zooming in makes the body in front grow as fast as the chosen one, so it fills the picture and stays there. The shares follow from the sizes. The oracle agrees in the second tiny world: 0.3% and 3.7%, over 5,000 random views each.

| Chosen, and what can stand in front | From any side | From a side level with its orbit |
|---|---|---|
| The moon of the second tiny world, and its planet | 0.4% of views | 3.8% of the time |
| Phobos, and Mars | 3.4% | 12% |
| Io, and Jupiter | 0.7% | 5.4% |
| Titan, and Saturn | 0.06% | 1.6% |
| The Earth, and the Sun | 0.0005% | 0.15% |

Two rules of the design gave opposite answers. The inner thing owns every pixel inside its own outline, so the moon would show straight through its planet. And gate 4 lets nothing hidden be drawn in front.

Over the ground it happens as well. Where the moon of the first tiny world passes straight overhead, it would cover a town for about two minutes.

**The widths.** Things that are looked at together lie within about one width of each other, so nothing goes clear while it is part of what a person looks at. At 4 widths the picture of the second world's moon is 19,000 km across and the moon is 63 pixels wide. Phobos is then 7. So the thing in front is gone before there is much to see on the one behind.

**The backdrop.** A picture of a planet 13,000 km high looks along a column of that size. With one star in ten cubic parsecs and 100,000 light-years of them, the chance that a single one lies in it is about 1 in 10¹⁵. The first star is to be expected at a width of about 4 × 10¹⁴ m, far outside the planets. So a flat view of anything smaller has an empty sky, and the still of the globe that the owner is shown has stars.

## What it gives up

- For two doublings a body is half there, which no eye would see. A lens would fly past it instead.
- A backdrop is no place. A star in it cannot be chosen by zooming, only by a click that names it, and it does not come nearer.
- Titan with Saturn behind it, as in the sixth figure of the paper, cannot be drawn like that. Where Titan fills the picture, Saturn is 23 pictures wide behind it. Only a lens gives both, which is question 3.

## What it changes

`docs/design.md`: "One projection". `docs/limits.md`: a row under "Pictures". `docs/open-questions.md`: questions 3 and 31. `docs/changes/0013-system-and-first-crossings.md`. `docs/glossary.md`.

## How it is tested

- The oracle `tests/oracles/front.ts` says how much of a body still shows. It agrees with cases worked by hand, and while a moon goes round its planet, nothing in it jumps.
- Change 0013 draws the moon of the second world from behind its planet, and two bodies far behind the chosen one.
- It belongs to gate 3, always in, and to gate 4.
