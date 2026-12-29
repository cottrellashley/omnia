# Fields, lanes and villages by rule

For whoever goes on with what people made of the land, at any place and any date. Written on 29 December 2026.

## What it is for

The owner wants to zoom in anywhere on the Earth, at any date, down to a leaf. The engine makes the ground by rule where nobody has described any ([D-0241](../decisions/0241-typical-ground-for-a-whole-globe.md)). Known ground ([D-0246](../decisions/0246-known-ground-comes-before-the-climate.md)) tells for each degree of the Earth how much of it was farmed and grazed on 14 dates since 10,000 BC. It never says which spot was a field. So a rule lays out villages, lanes and fields ([D-0257](../decisions/0257-fields-by-rule.md)).

## Where the work stands

It works from the map down to the picture. Pull request 236 brings it into `main`, on top of the ground that the engine makes (221), and together with the typical towns (231), whose streets and houses the villages have too. The key of New York's pack stays as it is with all of this, 86cef1ff9fcc6638.

| Part | Where |
|---|---|
| The rules, as a recipe writes them | `contract/land.ts`, checked in `contract/fit/typical.ts` |
| The rules of the Earth: three ways in which villages lie, and fourteen ways to work the land | `content/cosmos/typical.yaml`, under `land` |
| What is there of the land, as a text in the names of the pages | `kit/templates/typical/land/here.ts` |
| The laying out: places for villages, lanes, sectors, fields | `kit/templates/typical/land`, from `land.ts` on |
| The fields on the net of a tile, and only on good ground | `kit/templates/typical/land/laid.ts` |
| The page of what covers the ground, and the page of what stands on it | `kit/templates/typical/page.ts` and `crowds.ts` |
| The villages as towns, so that they get streets, houses and trees | `kit/templates/typical/land/villages.ts`, and `town/near.ts` beside it |
| 23 looks for worked land, from 1,500 m down to 1 m | `kit/looks/worked.wgsl` and `grounds.ts` |

## How the laying out works

1. Over each side of the cube round the globe lies a net of squares, 1.5 to 2.4 km wide. Each has one place for a village, somewhere round its middle. The land nearer to it than to any other place is its own.
2. Whether anybody lives there goes by the share of the ground that is used, and by a number that the place has by chance. So more places are settled as more land is used, and none ever moves.
3. Lanes go to the neighbours and part the land into sectors. Each is cut in two, again and again, until the pieces are as large as a field is there and then.
4. The pieces close to the village are farmed first, those further out are grazed. Each piece knows from which year to which it is a field. Just as much is worked as the map says, within 0.03.
5. All bounds are bent by soft hills of chance. A place is pushed by the same amount whatever is asked for, so neighbours keep meeting.
6. Each finer level of tiles tells the same land with more in it. Nothing moves on the way in.
7. A piece is a field only where its middle and all its corners lie on good ground (`laidAs` in `laid.ts`). One that reaches into a town becomes a green, and one that reaches into water or onto bare rock stays wild. The trees ask the same function, so none is missing there. The outline of that belt goes by whole fields.
8. One page serves for all the years between two dates of the map. A page of what stands there is told for one date, because trees do not come and go with each field.
9. A village is told as a town with `isVillage`. The maps say on which day it was founded and on which it was left, for all years at once, so that day is the same on every page. A town keeps the streets that it began with. A village is laid out anew when the plans of its part of the world change, up to 120 years after that. Where a town comes to it, it gives way place by place ([D-0265](../decisions/0265-a-town-grows-over-its-villages.md)).
10. A village goes into the text of its own part of a piece, some 2.4 km wide, and never into the text of the whole piece. So its houses, streets and trees begin at the level 12. On coarser levels its ground comes with the land.

## How to look at it

`node cook/cook.ts content/cosmos` cooks the universe in some six minutes. Then `npm run look` draws any place on any day without a window, from a list of places ([how](adding-to-made-ground.md)). Good places: 1.6, 48.2 in 1300 (strips in three great fields), -3.8, 50.8 in 1880 (hedges), -93.5, 42.4 in 1950 (square miles), 89.6, 23.9 in 1700 (wet rice), 31, 30.7 in 200 (the Nile). Look at 12 km, 3 km, 500 m and 40 m.

Look at one place in January, May, July and October too: `by_year` in `kit/looks/worked.wgsl` changes the fields with the year. The first still of a run may show plain colours, because the shader of the fields is built only once a field is seen. So let a place come first that you don't need.

The tests are `tests/contract/land.test.ts`, `tests/kit/made/land.test.ts`, `tests/kit/made/villages.test.ts` and `tests/run/made-land.test.ts`. `tests/kit/worked.chip.test.ts` draws each of the 23 looks by itself. A village of 1300 with some fifty houses lies at 1.615886, 48.212823.

## What is known to be wrong

- **On the software chip the real page stands still for half a minute** after its first picture of made ground, 7 km wide. It says that it is at rest after 10 s, and is done with its shaders after 49 s. Such a chip builds one shader after the other, and draws nothing meanwhile. Nobody has timed it on a real chip.
- **The globe shows farmed land in one colour all through the year.** Over the fields of France in May 1300 it is brown, and the ground from close by is green with young corn. The fields come out in the colour of the globe, and their own colours follow from 4 km to 500 m wide ([D-0266](../decisions/0266-made-ground-comes-out-in-the-colours-of-its-globe.md)), so nothing changes at once. The globe would have to go by the year as `by_year` in `worked.wgsl` does.
- A page of the levels 10 and 11 takes 20 to 30 ms to make, on the machine that it was written on, and one of the levels 12 to 15 takes 11 to 19 ms. The mark is 20 ms.
- Lanes are told only from about 2 km down. `TOLD_FROM` and `THINNEST` in `land.ts` decide it.
- **Corn is a flat ground, also from 20 m down.** No single plant stands there yet.
- In the still of 33.2, 49.6 on 5 July 1970 at a width of 20 m, a thin dotted line runs across the corn, one pixel wide. It lies along the net of the tiles, and is gone at 14 m and at 40 m. Nobody has looked for its cause.
- **Small fields show through each other at some widths,** as on the Nile at 1,200 m. A picture lies between two levels there, and the coarser one tells what is smaller than 3.2 of its squares as one field. A look with small plots in it, like those of the strips, would hide the change.

## What to do next, by what shows most

1. **Lanes that lead into the streets.** A lane ends at the ground of a village, and its streets begin somewhere else.
2. **Woods from 1 km up.** A wood is brown there, because its trees are too small to be drawn. [The page on the near ground](near-ground.md) says what to do.
3. **The net of North America and Australia** follows the side of the cube, and the true one follows the compass. It leans by up to 20 degrees. A net by longitude and latitude mends it.
4. **Hedges as real bushes, and crops as plants** that one can zoom into.
5. Orchards, round fields that are watered from their middle (since 1950), terraces, the square fields of Rome, strips along canals, bridges where a lane meets a river.

## Decisions, and why

- **All is told in metres on a side of the cube,** because the pattern of the ground on the chip lies on the same axes. So rows of corn never slide over their field.
- **The bends belong to the villages and not to the ways of farming.** Else all lanes would jump on the day on which people change how they farm.
- **A way of farming comes to a village up to 60 years early or late.** So no whole country changes in one year.
- **Fields smaller than 3.2 squares of a tile's net are told as one.** Else a tile of 10 km would hold thousands.
- **A use that nobody has at a place is left out of the text.** The text stands in the name of every page there, so it has to be short.
- **How early a field is farmed goes by its nearness to the village and by chance,** and the sum of both is evened out. Before that a third of the land was grazed where the map said a fifth.

## Dead ends

- Close by, corn drawn in curved strokes looked like hair. The strokes keep one way over the whole field now, and two layers cross.
- Fields cut across a net of squares looked like a chessboard from afar. Sectors between lanes look like land.
- Strips had numbers without end, and the pattern of the ground begins again after 6,144 m. So a strip changed its colour at the edge of some pages. Now 16 numbers come again and again (`which_of` in `worked.wgsl`).
- A seed is a whole number. `seedIn` and `thrown` cut whatever they get, so a number from 0 up to 1 always gives the seed 0. That made the streets of all towns alike.
- A field of two words in the head of a page, such as `yearZero`, is refused when the engine reads the page, and the cook says nothing of it. The field is `zero`.
