# The way down to a wall is proved by its pictures

29 December 2026. For [change 0013](../changes/0013-system-and-first-crossings.md).

`npm run prove -- <folder of recipes>` now draws the way down to each piece of ground as well: from where the ground has not yet begun to rise out of the picture from above, to a width of 50 m. It finds every width at which something comes in a step, such as finer heights, another page of houses or a house that begins to come out. It draws the pictures just before and just after it at one and the same view, and says how far anything jumps ([D-0034](../decisions/0034-how-a-crossing-is-proved.md)).

Over the real New York it was drawn in two runs, on two states of the code. One went from the satellite view down to a width of 2.5 km, and an earlier one from 1.4 km down to 58 m. In the lower one next to nothing moved.

The upper one found jumps, and they are not mended yet:

| | Its mark | Steps drawn | Over the mark | The three worst |
|---|---|---|---|---|
| Whatever fills a place, drawn without ink | 0.25 pixel | 50 | 21, all between 12.8 km and 3.2 km wide | 1.34 at 8,126 m, 1.19 at 5,550 m, 1.02 at 7,849 m |
| Lines of ink | 1 pixel | 49 | 3 | 1.56 at 10 km, 1.28 at 8,126 m, 1.03 at 5,550 m |

These are the widths at which the ground rises and finer heights come in. Nobody has looked into each of them. Nobody has drawn the way between 2.5 km and 1.4 km either.
