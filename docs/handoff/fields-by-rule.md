# Fields, lanes and villages by rule

For whoever goes on with what people made of the land, at any place and any date. Written on 29 December 2026.

## What it is for

The owner wants to zoom in anywhere on the Earth, at any date, down to a leaf. The engine makes the ground by rule where nobody has described any ([D-0241](../decisions/0241-typical-ground-for-a-whole-globe.md)). Known ground ([D-0246](../decisions/0246-known-ground-comes-before-the-climate.md)) tells for each degree of the Earth how much of it was farmed and grazed on 14 dates since 10,000 BC. It never says which spot was a field. So a rule lays out villages, lanes and fields.

## Where the work stands

It is **not finished**. It lies on the branch `claude/project-thread-2k6fq1`, on top of the work of two others that was not in `main` either on that day: the ground that the engine makes (pull request 221), and the typical towns.

| Part | State |
|---|---|
| 23 looks for worked land: corn, stubble, hay, rice, vines, strips, hedges, lanes. They are in `kit/looks`, and drawn from 1,500 m down to 1 m | Done. They have no tests yet |
| The laying out, in `kit/templates/typical/land` | Done, and tried by itself. 11 to 15 ms for the largest tiles, and 2 to 9 ms for finer ones, on the machine that it was written on |
| The rules in the contract: `land` in the typical ground, with villages, uses, crops, bounds and lanes | Done. It has no examples of right and wrong recipes yet |
| What is there of the land, as a text for the names of the pages | Written, and not yet called |
| The page of what covers the ground, the page of what stands on it, and the names of both in the brain | To do |
| The rules of the Earth as data in `content/cosmos/typical.yaml` | A trial lies in [lab/land](lab/land/rules.ts.txt), in an older form |
| Tests, the decision note, the log page | To do |

## How the laying out works

1. Over each side of the cube round the globe lies a net of squares, 1.5 to 2.4 km wide. Each has one place for a village, somewhere round its middle. The land nearer to it than to any other place is its own.
2. Whether anybody lives there goes by the share of the ground that is used, and by a number that the place has by chance. So more places are settled as more land is used, and none ever moves.
3. Lanes go to the neighbours and part the land into sectors. Each is cut in two, again and again, until the pieces are as large as a field is there and then.
4. The pieces close to the village are farmed first, those further out are grazed. Each piece knows from which year to which it is a field.
5. All bounds are bent by soft hills of chance. A place is pushed by the same amount whatever is asked for, so neighbours keep meeting.
6. Each finer level of tiles tells the same land with more in it. Nothing moves on the way in.

## What to do next

1. **What is there** (`hereMade`, in the file `here` of `kit/templates/typical`). For each corner of a piece ask `knownAt`. Its kinds without the uses go to `kindsAt` for dry land, and its climate comes before that of the climate page. Call `landMadeOn` for the land.
2. **The steps in time** (`made-here` in `engine/brain`). `stepsOf` also takes the dates that `datesOfKnown` gives. Else the ground would not change as the known ground does.
3. **The names of the pages** (`made-ground` in `engine/brain`, and `making` in `engine/load/fetcher`). The page of the covers carries `inYears`, and that of the crowds `onDate`. The heights carry neither.
4. **The covers** (`page` in `kit/templates/typical`). Lay the land between the covers of the kinds and those of the towns, in the layers from `LAYERS_FROM.fields`. Let a field be left out by its chance where a page has no room: a page holds 512 pieces. Leave one out as well where its middle or a corner lies in water or on a kind that nobody farms. The table of a page has two free bytes for a field: the way of its rows, and its number by chance.
5. **The crowds** (`crowds`, beside it). No tree on a field, a lane, in a village or in a town. On pasture one in six stays.
6. **The rules of the Earth.** Turn the trial into the form of the contract. A globe may have 64 covers. Its sizes and years are from general knowledge and have no source for single numbers, so say so in the evidence.
7. **Look at it** at 20 km, 5 km, 1 km, 300 m and 40 m, on several dates, in France, Iowa, Bengal and the Nile valley. Then write the tests, the note and the log page.

After that, in the order of what shows most:

- The squares of North America and Australia follow the compass in truth. The net follows the side of the cube, which leans by up to 20 degrees there. A net by longitude and latitude mends it.
- Hedges as real bushes, and crops as plants that one can zoom into.
- Orchards, round fields that are watered from their middle (since 1950), terraces, the square fields of Rome, strips along canals, and the clearings of the tropics that move on.

## Decisions, and why

- **All is told in metres on a side of the cube,** because the pattern of the ground on the chip lies on the same axes. So rows of corn never slide over their field.
- **The bends belong to the villages and not to the ways of farming.** Else all lanes would jump on the day on which people change how they farm.
- **A way of farming comes to a village up to 60 years early or late.** So no whole country changes in one year.
- **Fields smaller than 3.2 squares of a tile's net are told as one.** Else a tile of 10 km would hold thousands.
- **A use that nobody has at a place is left out of the text.** The text stands in the name of every page there, so it has to be short.

## Dead ends

- Close by, corn drawn in curved strokes looked like hair. The strokes keep one way over the whole field now, and two layers cross.
- Fields cut across a net of squares looked like a chessboard from afar. Sectors between lanes look like land.
