# Every crossing is proved by its pictures

28 December 2026. For [change 0013](../changes/0013-system-and-first-crossings.md).

`npm run prove -- <folder of recipes>` draws every crossing of a world from the mark of a body to its globe: going in, from both sides, with its tiles late, and at every date on which something comes to be drawn in another way. It takes out whatever only moves, and says how far the rest has jumped, in pixels ([D-0034](../decisions/0034-how-a-crossing-is-proved.md)).

Both tiny worlds are proved whole, in 1,588 steps. Nothing that fills a place in the picture jumps by more than 0.24 pixel, where 0.25 is allowed, and no line or mark by more than 0.43, where 1 is allowed. It takes about 1.3 s for each step on a machine with four cores and no graphics chip.

The first runs found faults that no test had, and they are mended.

- **The air of a small planet** flickered by up to four times its light while the planet grew. It is even now, and blue from the first pixel on ([D-0035](../decisions/0035-a-small-ball-with-air-and-shadows.md)).
- **A shadow at the edge of a small moon** came all at once, by 0.39 pixel. It comes evenly now.
- **The ring of a mark** broke off at the edge of the picture, and the line of an orbit came in over that edge at once, by 2 pixels. Lines came out of the dark in a leap. All of them come evenly now.

What lies inside a shader and depends on size alone, this proof cannot see. The tests of each stage have to find that.
