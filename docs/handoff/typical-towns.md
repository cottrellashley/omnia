# Handing on: a typical town at any place and any date, with its streets and houses

State of 29 December 2026, 06:20 UTC. For an agent or a person who has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

## What the owner wants

The owner wants to go back to any age, stop at any place, and zoom in as in New York (R64). What stands there is a function of the place and the date, by a set of rules (R61). Few pieces give many combinations. So Rome in the year 117, Paris in 1330 and Beijing in 1750 each have streets and houses that look right for them, although nobody has told of a single house.

## Where it lies

**On the branch `claude/project-thread-vizxk8`,** on top of pull request 221, which makes ground on the visitor's own machine. If that branch still shows pull request 204, the towns come on it as soon as 204 is in.

**It may not go into `main` yet.** Two things have to happen first:

1. Pull request 221 is in.
2. The pack of all New York is at its release, or its key does not change. The towns split one function in `kit/templates/building/from-recipe.ts`, and all of that folder counts for the key. The key was the same before and after the split when it was last worked out. Work it out again before the merge.

## How it works

Five steps, and each needs only what the step before gave. The files that are named without a folder lie in the folder `town` of the typical templates of the kit, on that branch.

1. **Where a town was.** 8,307 real towns, each with its middle, how far it reached in which year, its region, and a number by chance (`contract/settled.ts`, in `main`). A village is one more entry with a small reach.
2. **What a town looks like.** The record `typical towns`, in the recipe `typical-towns` beside `content/cosmos/typical.yaml`: 22 regions, 75 styles, 150 sorts of houses and 47 ways to lay out a town. Each house and each plan says in which years, regions, climates and sizes of town it suits. Its form is in the files `towns` and `suits` of the contract.
3. **Which towns reach a piece of ground.** `townsInParts` in `near.ts` writes them into the text about a cell of 39 km. That text is part of the name of each page. It holds for 25 years at a time (`daysOfTowns` in `made.ts` of the contract), so the pages are not made anew each day.
4. **The town itself**, worked out from numbers alone. `town.ts` says how far it reached by date. `plan.ts` lays out quarters and blocks. `plots.ts` cuts a block into plots and says which house stands on each, by date. `houses.ts` gives each its outline, yard, height and ridge. `solids.ts` makes the walls and the roof.
5. **The pages.** Level 13 (tiles of 1.2 km) has one solid for each row of houses (`blocks.ts`). Level 15 (305 m) has every house. Streets, pavements, yards and the square are covers (`streets.ts`), told anew at each level. The brain asks for all of these by itself, in its file `made-ground.ts`.

A plot is built on once the town has come there. Then one house follows another. The days on which a house can make room for the next are fixed for each plot, so a date is looked up by going back a few of those days.

## What was checked, and what was not

| Piece | State |
|---|---|
| The contract, the kit and the loader with the towns | 1,537 tests of `tests/contract`, `tests/kit` and `tests/run/held.test.ts` pass |
| Eight towns drawn from above as plans | Rome, Beijing, Kyoto and Delhi look right. Tenochtitlan, Uruk, Paris and Timbuktu are close |
| One solid for each row of houses | Written. Never looked at, never timed |
| A town in the real engine | **Not looked at yet.** This is the next step |
| Tests of the towns themselves | **Not written.** The list is below |
| Time for one page on a machine in the cloud | Houses 26 ms on average, trees 43 ms at level 13, covers 49 ms at level 16. The aim is 20 ms |

## What to do next, in this order

1. Join the branch with `main` and with 221. `git merge-tree --write-tree --name-only A B` names the clashes beforehand.
2. Cook our world: `npm run cook -- content/cosmos`. Look at Rome in the year 117 (12.48 E, 41.89 N) with [stills-of-a-place.ts.txt](format/stills-of-a-place.ts.txt), 10 km, 5 km, 2 km, 600 m and 100 m wide. Then at the other seven places in [eight-towns.txt](towns/eight-towns.txt). Mend what is wrong. Most of it is mended in the recipe.
3. Write the tests:
   - No two houses overlap, and none stands on a street.
   - All of a town lies within its reach and 30 m more.
   - The tiles share out the houses, each once.
   - A plot has at most one house at any date.
   - A house is the same in every page that has it.
   - Every region, age and climate has a plan and a house.
   - The rows have as much roof as the houses that they stand for.
   - `daysOfTowns`, `isSettled` in `made-ground.ts`, and the names of the pages.
   - One bad example for each refusal, and a good one at the end of `tests/contract/good.yaml`.
4. Write the decision note. D-0260 was kept for it. Look first that it is free.
5. Then: make each house a little lighter or darker than its neighbour (`dressOfHouse`), town walls, villages along one street, and the 60 large buildings in `landmarks.csv`.

**Known faults.** Covers get another name every 25 years where a town is, and all natural covers of that tile with them. If that is too slow while time runs, give the covers of towns pages of their own. Yards have grass only in villages and in modern towns of four regions.

## How to run it

- [above.ts.txt](towns/above.ts.txt) draws towns from above as plans, in a second or two each. This is the quickest way to see what a change of the recipe does. [eight-towns.txt](towns/eight-towns.txt) has the words for eight of them.
- [pages.ts.txt](towns/pages.ts.txt) makes the real pages of a town, times them, reads them back and draws them. It was written before the net of the covers changed its border, so mend it first.
- [town3d.ts.txt](towns/town3d.ts.txt) puts one town into a small world of its own for the real engine.
- [read.ts.txt](towns/read.ts.txt) reads the recipe by the contract alone, and says what is wrong with it.
- [into-recipe.py](towns/into-recipe.py) writes the recipe `typical-towns` from two tables, `houses.csv` and `plans.csv`. They come with the handoff pages about the research, in `docs/handoff/lab/houses`. The changes that a look at the towns asked for stand at the top of the script. Once nobody uses the tables any more, change the recipe by hand and drop the script.

Copy a script to a file with the ending `ts` outside the repository, and call it as its first line says, with `node --disable-warning=ExperimentalWarning`.

## What was decided, and what did not work

- **All of it is typical, and says so.** It comes from general knowledge of the history of building. No source was read for a single row, so nothing of it is true of any one house.
- **A plan never names its houses.** It gives the width of its plots, and each plot takes a house that fits the plot, the year, the region and the climate. So 47 plans and 150 houses give thousands of towns.
- **The eye always sees made ground from the south.** So a house has only the walls that look south, and none where it leans against another. That halves the faces.
- **Everything is worked out on the flat sheet of the town, in metres.** On the frame of a tile, north is turned, and walls came out on the wrong side.
- **One pattern of streets for all towns looked wrong.** A town has quarters, each with a plan of the time when the town came there. So an old middle winds and the newer edge is straight.
- **Free houses on crooked plots overlapped.** They stand square to their street now, by what the plot has room for.
- **Paris had huts in its middle in 1330,** because its first quarter keeps the plan of the time when it was laid out. A plan ends when its age ends, and the sorts of houses say up to which size of town they stand.
- **Trees behind houses take the most time.** One place with up to 60 crowns is far quicker than a place for each tree.
