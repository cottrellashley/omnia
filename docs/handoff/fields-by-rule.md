# Fields, lanes and villages by rule

For whoever goes on with what people made of the land, at any place and any date. Written on 29 December 2026.

## What it is for

The owner wants to zoom in anywhere on the Earth, at any date, down to a leaf. The engine makes the ground by rule where nobody has described any ([D-0241](../decisions/0241-typical-ground-for-a-whole-globe.md)). Known ground ([D-0246](../decisions/0246-known-ground-comes-before-the-climate.md)) tells for each degree of the Earth how much of it was farmed and grazed on 14 dates since 10,000 BC. It never says which spot was a field. So a rule lays out villages, lanes and fields ([D-0257](../decisions/0257-fields-by-rule.md)).

## Where the work stands

It works from the map down to the picture, and is not in `main` yet. It lies on the branch `claude/project-thread-2k6fq1`, on top of three pieces of work by others: the ground that the engine makes (pull request 221), the natural grounds (215), and the typical towns. So it can go in only after those. When they are in `main`, join `main` into the branch. This page is newer on the branch than in `main`, as long as the branch is open.

| Part | Where |
|---|---|
| The rules, as a recipe writes them | `contract/land.ts`, checked in `contract/fit/typical.ts` |
| The rules of the Earth: three ways in which villages lie, and fifteen ways to work the land | `content/cosmos/typical.yaml`, under `land` |
| What is there of the land, as a text in the names of the pages | `kit/templates/typical/land/here.ts` |
| The laying out: places for villages, lanes, sectors, fields | `kit/templates/typical/land`, from `land.ts` on |
| The fields on the net of a tile, and only on good ground | `kit/templates/typical/land/laid.ts` |
| The page of what covers the ground, and the page of what stands on it | `kit/templates/typical/page.ts` and `crowds.ts` |
| 23 looks for worked land, from 1,500 m down to 1 m | `kit/looks/worked.wgsl` and `grounds.ts` |

## How the laying out works

1. Over each side of the cube round the globe lies a net of squares, 1.5 to 2.4 km wide. Each has one place for a village, somewhere round its middle. The land nearer to it than to any other place is its own.
2. Whether anybody lives there goes by the share of the ground that is used, and by a number that the place has by chance. So more places are settled as more land is used, and none ever moves.
3. Lanes go to the neighbours and part the land into sectors. Each is cut in two, again and again, until the pieces are as large as a field is there and then.
4. The pieces close to the village are farmed first, those further out are grazed. Each piece knows from which year to which it is a field. Just as much is worked as the map says, within 0.03.
5. All bounds are bent by soft hills of chance. A place is pushed by the same amount whatever is asked for, so neighbours keep meeting.
6. Each finer level of tiles tells the same land with more in it. Nothing moves on the way in.
7. One page serves for all the years between two dates of the map. A page of what stands there is told for one date, because trees do not come and go with each field.

## How to look at it

`node cook/cook.ts content/cosmos` cooks the universe in some six minutes. Then `node tools/prove/look.ts` draws any place on any day without a window. Good places: 1.6, 48.2 in 1300 (strips in three great fields), -3.8, 50.8 in 1880 (hedges), -93.5, 42.4 in 1950 (square miles), 89.6, 23.9 in 1700 (wet rice), 31, 30.7 in 200 (the Nile). Look at 12 km, 3 km, 500 m and 40 m.

The tests are `tests/contract/land.test.ts`, `tests/kit/made/land.test.ts` and `tests/brain/made-land.test.ts`.

## What is known to be wrong

- **Iowa in 1950 at a width of 7 km** did not come to rest within 8 minutes on the software chip, where other places take two. Find out why before this goes in: a page may be too full there, or be asked for again and again.
- A page of the levels 10 and 11 takes 20 to 30 ms to make, on the machine that it was written on, and one of the levels 12 to 15 takes 11 to 19 ms. The mark is 20 ms.
- The check "folders" finds one fault: the brain takes `settledRound` from the kit. That belongs into `contract/settled.ts`.
- Lanes are told only from about 2 km down. `TOLD_FROM` and `THINNEST` in `land.ts` decide it.

## What to do next, by what shows most

1. **Houses in the villages.** Each village has a patch of ground and no house. The typical towns know houses and plans for places that reach less than 300 m, and `villagesIn` in `land.ts` names the villages in a box. So give those near a tile to `townsOnGround` as if they were towns, from level 13 on:
   - The text of the land needs the part of the world and the climate, because a town asks for both.
   - A page of houses needs days, as towns have them, because houses are built anew. Put them into the text of the land for that page alone. `isSettled` in the brain then has to say yes wherever land is worked.
   - The fields may not take a village for a town, or those beside it vanish. So ask `inside` of the real towns only.
   - A village that was there before the two dates of a page does not know since when. Its plan would then be chosen anew at each date of the map. Give it a date that never changes, such as the first of all dates on which its place could be settled.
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
- A field of two words in the head of a page, such as `yearZero`, is refused when the engine reads the page, and the cook says nothing of it. The field is `zero`.
