# Handing on: a typical town at any place and any date, with its streets and houses

State of 29 December 2026, 08:30 UTC. For an agent or a person who has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

## What the owner wants

The owner wants to go back to any age, stop at any place, and zoom in as in New York (R64). What stands there is a function of the place and the date, by a set of rules (R61). Few pieces give many combinations. So Rome in the year 117, Paris in 1330 and Beijing in 1750 each have streets and houses that look right for them, although nobody has told of a single house.

## Where it lies

**On the branch `claude/project-thread-vizxk8`,** on top of pull request 221, which makes ground on the visitor's own machine. The branch `claude/project-thread-2k6fq1` holds all of it too, joined with the fields and the villages between them. So whichever of the two goes in second is joined with the first.

**It may not go into `main` before two things have happened:**

1. Pull request 221 is in.
2. The pack of all New York is at its release, or its key does not change. The towns split one function in `kit/templates/building/from-recipe.ts`, and all of that folder counts for the key. The key was the right one, 86cef1ff9fcc6638, when it was last worked out, at 08:28. A test of the packs, in `main` since pull request 214, says whether it still is.

## How it works

Five steps, and each needs only what the step before gave. The files that are named without a folder lie in the folder `town` of the typical templates of the kit, on that branch.

1. **Where a town was.** 8,307 real towns, each with its middle, how far it reached in which year, its region, and a number by chance (`contract/settled.ts`, in `main`). A village is one more entry with a small reach.
2. **What a town looks like.** The record `typical towns`, in the recipe `typical-towns` beside `content/cosmos/typical.yaml`: 22 regions, 75 styles, 150 sorts of houses and 47 ways to lay out a town. Each house and each plan says in which years, regions, climates and sizes of town it suits. Its form is in the files `towns` and `suits` of the contract.
3. **Which towns reach a piece of ground.** `townsInParts` in `near.ts` writes them into the text about a cell of 39 km. That text is part of the name of each page. It holds for 25 years at a time (`daysOfTowns` in `made.ts` of the contract), so the pages are not made anew each day.
4. **The town itself**, worked out from numbers alone. `town.ts` says how far it reached by date. `plan.ts` lays out quarters and blocks. `plots.ts` cuts a block into plots and says which house stands on each, by date. `houses.ts` gives each its outline, yard, height and ridge. `shades.ts` lets sun and rain change its colours. `solids.ts` makes the walls and the roof.
5. **The pages.** Level 15 (tiles of 305 m) has every house. Over it lie three levels of solids that stand for houses (`blocks.ts`): level 14 for some in a row, level 13 for some blocks, and level 12 (2.4 km) for four times as many. `housesOnLevels` in `sets.ts` says how large each counts, and so from which width of the picture it is there: the first blocks from 13 km, and the houses from 1.6 km. Each step stays until the next one is out, which `engine/brain/rising.ts` sees to. Streets, pavements, yards and the square are covers (`streets.ts`), told anew at each level. The brain asks for all of these by itself, in its file `made-ground.ts`.

The ground under a town is the kind `town`, or `dry town` where it hardly rains. The record of the towns names both, in `ground` and `grounds`.

A plot is built on once the town has come there. Then one house follows another. The days on which a house can make room for the next are fixed for each plot, so a date is looked up by going back a few of those days.

## What was checked, and what was not

| Piece | State |
|---|---|
| The towns themselves | `tests/content/typical-towns.test.ts`: 86 tests over seven towns with two seeds each, and over all regions and ages. They pass |
| The steps on the way down | `tests/brain/stand-ins.test.ts`: no width leaves a gap, on a desk, on a phone and in a very wide window. It passes |
| The contract, the kit, the loader and the brain with the towns | The tests of `tests/contract`, `tests/kit`, `tests/load`, `tests/omnia` and `tests/run/made-ground.test.ts` pass |
| Rome in the year 117 in the real engine | Looked at from 10 km down to 500 m, at seven widths. It looks right at each: blocks, then shorter ones, then houses with yards and trees |
| Paris in 1330, Uruk in 2500 BC, Tenochtitlan in 1500, Timbuktu in 1550, Delhi in 1660, Kyoto in 1700 and Beijing in 1750 in the real engine | Looked at from 400 to 600 m. They look right |
| Other towns in the real engine | Drawn as plans only, in the script [above.ts.txt](towns/above.ts.txt) |
| Drawn tests and photographs | None yet. A small world with one typical town in `tests/worlds` would be the place for them |
| Time for one page on a machine in the cloud | Houses 7 to 36 ms, the solids of level 14 from 11 to 42 ms, those of level 13 from 11 to 37 ms, those of level 12 from 24 to 76 ms, trees 43 ms at level 13, covers 49 ms at level 16. The aim is 20 ms |
| Time of the brain for one picture of Rome on the same machine | 8 to 11 ms, once all pages are here. The limit is 2 ms on a laptop, and nobody has timed one. Most of it is there without the towns too |

## What to do next, in this order

1. Once 221 is in, join the branch with `main`, run `npm run verify`, and bring it in. `git merge-tree --write-tree --name-only A B` names the clashes beforehand.
2. Cook our world with `npm run cook -- content/cosmos`, and look at other towns. `npm run look -- cooked/cosmos <a file with places>` draws any place on any day, as `tools/prove/look.ts` says. [eight-towns.txt](towns/eight-towns.txt) has eight good ones with their years. Mend what is wrong. Most of it is mended in the recipe.
3. Make the pages of solids quicker. `lookedAt` in `blocks.ts` works out whole houses only to know how wide and how high they are.
4. Then: town walls, villages along one street, and the 60 large buildings in the table `landmarks`, which lies in `docs/handoff/lab/houses`, such as temples, churches and mosques. A town without its large buildings is the biggest thing that is still missing.

**Known faults.**

- Covers get another name every 25 years where a town is, and all natural covers of that tile with them. If that is too slow while time runs, give the covers of towns pages of their own.
- Rows of houses in an old town run one way in one quarter and the other way in the next. From 2 km up that looks a little like woven straw.
- From more than 10 km up a town is not to be seen. The design asks for a wash there, with the main roads on it. A cover cannot do that, because covers come out between 8 and 4 km only. It is a piece of work for the stage that draws a globe (`engine/stages/surface`), which knows nothing of towns yet: where each lay and how far it reached stands on the page of the known ground. Whatever is added there makes every picture of a globe dearer, and `tests/draw/cost.chip.test.ts` holds its weight.
- The main streets of a town with a grid stick out a little over its edge.
- Where the net of streets leans, houses take up to a quarter of the width of a street from each side.
- Yards have grass only in villages and in modern towns of four regions.

## How to run it

- [above.ts.txt](towns/above.ts.txt) draws towns from above as plans, in a second or two each. This is the quickest way to see what a change of the recipe does. [eight-towns.txt](towns/eight-towns.txt) has the words for eight of them.
- `npm run look` draws the finished pictures, as above.
- [pages.ts.txt](towns/pages.ts.txt) makes the real pages of a town, times them, reads them back and draws them. It was written before the net of the covers changed its border, so mend it first.
- [town3d.ts.txt](towns/town3d.ts.txt) puts one town into a small world of its own for the real engine.
- [read.ts.txt](towns/read.ts.txt) reads the recipe by the contract alone, and says what is wrong with it.
- [large-stills.ts.txt](towns/large-stills.ts.txt) is `npm run look` for pictures of any size. A town is best judged at 1440 x 900.
- [time-of-a-page.ts.txt](towns/time-of-a-page.ts.txt) times the houses and the solids of a tile, and [time-of-a-plan.ts.txt](towns/time-of-a-plan.ts.txt) the brain for one picture.
- [into-recipe.py](towns/into-recipe.py) writes the recipe `typical-towns` from two tables, `houses.csv` and `plans.csv`. They come with the handoff pages about the research, in `docs/handoff/lab/houses`. The changes that a look at the towns asked for stand at the top of the script. Once nobody uses the tables any more, change the recipe by hand and drop the script.

Copy a script to a file with the ending `ts` outside the repository, and call it as its first line says, with `node --disable-warning=ExperimentalWarning`.

## What was decided, and what did not work

- **All of it is typical, and says so.** It comes from general knowledge of the history of building. No source was read for a single row, so nothing of it is true of any one house.
- **A plan never names its houses.** It gives the width of its plots, and each plot takes a house that fits the plot, the year, the region and the climate. So 47 plans and 150 houses give thousands of towns.
- **The eye always sees made ground from the south.** So a house has only the walls that look south, and none where it leans against another. That halves the faces.
- **A plan may say how its streets lie to the compass,** as `turned: 0`. Cities in China, Japan and on the Indus do. A town goes by the plan of its middle, and strays from that by up to 4 degrees. All others lie any way, by chance.
- **Everything is worked out on the flat sheet of the town, in metres.** On the frame of a tile, north is turned, and walls came out on the wrong side.
- **One pattern of streets for all towns looked wrong.** A town has quarters, each with a plan of the time when the town came there. So an old middle winds and the newer edge is straight.
- **Free houses on crooked plots overlapped.** They stand square to their street now, by what the plot has room for.
- **A seed is a whole number.** `seedIn` and `thrown` cut off what comes after the point. The first towns had a seed between 0 and 1, so all 8,307 of them were laid out alike, and every test passed. One test now asks that 40 towns differ.
- **A field in the head of a page has one word.** The head is read like a recipe, where two words stand apart. A head with `yearZero` was refused in the browser, and the globe stayed bare without a message on the page. A test now opens the page of the rules as the engine does.
- **A step that waits for nobody leaves a hole.** A picture asks for no level at all of which it would show more than so many tiles. With one row of solids between 5 km and the houses, a town was bare ground at some widths. So a step now stays for as long as the next one is not asked for (`hasToStay`), and a picture looks for houses in up to 96 tiles.
- **A solid has to be about as deep as it is long.** Solids of 200 m by 12 m looked like barracks.
- **From 5 km up a town showed large patches of grass and gravel.** The patches of a cover grow with the net that they are told on. In a town they are left out where the net is too coarse for them.
- **Paris had huts in its middle in 1330,** because its first quarter keeps the plan of the time when it was laid out. A plan ends when its age ends, and the sorts of houses say up to which size of town they stand.
- **Trees behind houses take the most time.** One place with up to 60 crowns is far quicker than a place for each tree.
