# The way down to a wall is proved by its pictures

29 December 2026. For [change 0013](../changes/0013-system-and-first-crossings.md).

`npm run prove -- <folder of recipes>` now draws the way down to each piece of ground as well: from where the ground has not yet begun to rise out of the picture from above, to a width of 50 m. It finds every width at which something comes in a step, such as finer heights, another page of houses or a house that begins to come out. It draws the pictures just before and just after it at one and the same view, and says how far anything jumps ([D-0034](../decisions/0034-how-a-crossing-is-proved.md)).

Over the real New York it was drawn in two runs, on two states of the code early that morning. One went from the satellite view down to a width of 2.5 km, and an earlier one from 1.4 km down to 58 m. In the lower one next to nothing moved.

The upper one found jumps:

| | Its mark | Steps drawn | Over the mark | The three worst |
|---|---|---|---|---|
| Whatever fills a place, drawn without ink | 0.25 pixel | 50 | 21, all between 12.8 km and 3.2 km wide | 1.34 at 8,126 m, 1.19 at 5,550 m, 1.02 at 7,849 m |
| Lines of ink | 1 pixel | 49 | 3 | 1.56 at 10 km, 1.28 at 8,126 m, 1.03 at 5,550 m |

**The cause of the worst ones is found.** A picture shows at most 192 pages of what stands on the ground. To keep to that, the size from which a house comes out went down by up to a third between two pictures. So hundreds of houses stood a third taller all at once. Finer heights come in at 6,833 m and at 3,416 m, and there nothing moved by more than 0.61 pixel.

With the pack of New York that came later on that day the size goes down evenly, by 7% at most in the middle of a picture. That is worked out from the plans. Nobody has drawn the way again with that pack, which takes an hour or more, and nobody has drawn it between 2.5 km and 1.4 km.

`npm run look` helps with ground that the engine makes. With each picture it says now what ground was made there, whether nothing covers it, and the link that opens the same view in the page. With `--words` it draws nothing, and a hundred views take a minute.
