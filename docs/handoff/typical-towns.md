# Handing on: a typical town at any place and any date, with its streets and houses

State of 29 December 2026, 14:20 UTC. For an agent or a person who has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

## What the owner wants

The owner wants to go back to any age, stop at any place, and zoom in as in New York (R64). What stands there is a function of the place and the date, by a set of rules (R61). Few pieces give many combinations. So Rome in the year 117, Paris in 1330 and Beijing in 1750 each have streets and houses that look right for them, although nobody has told of a single house.

## Where it lies

It is in `main`, joined with the [fields and the villages](fields-by-rule.md) between the towns.

**The pack of all New York may not get another key before it is at its release.** The towns split one function in `kit/templates/building/from-recipe.ts`, and all of that folder counts for the key. The key has to stay 86cef1ff9fcc6638 until then. `tests/content/packs.test.ts` says whether it does.

## How it works

Five steps, and each needs only what the step before gave. The files that are named without a folder lie in the folder `town` of the typical templates of the kit.

1. **Where a town was.** 8,357 real towns, each with its middle, how far it reached in which year, the last year of those that came to a sudden end, its region, and a number by chance (`contract/settled.ts`, in `main`). A village is one more entry with a small reach.
2. **What a town looks like.** The record `typical towns`, in the recipe `typical-towns` beside `content/cosmos/typical.yaml`: 22 regions, 85 styles, 177 sorts of houses and 59 ways to lay out a town. The `walls` of a style name one of the sorts in `kit/looks/walls.ts`: `timber`, `windowed` and `parade` were made for the houses of other ages, and `punched` is a house of New York with iron stairs. Each house and each plan says in which years, regions, climates and sizes of town it suits. Its form is in the files `towns` and `suits` of the contract.
3. **Which towns reach a piece of ground.** `townsInParts` in `near.ts` writes them into the text about a cell of 39 km. That text is part of the name of each page. It holds for 25 years at a time (`daysOfTowns` in `made.ts` of the contract), so the pages are not made anew each day.
4. **The town itself**, worked out from numbers alone. `town.ts` says how far it reached by date. `plan.ts` lays out quarters and blocks. `plots.ts` cuts a block into plots and says which house stands on each, by date. `houses.ts` gives each its outline, yard, height and ridge. `shades.ts` lets sun and rain change its colours. `solids.ts` makes the walls and the roof.
5. **The pages.** Level 15 (tiles of 305 m) has every house. Over it lie three levels of solids that stand for houses (`blocks.ts`): level 14 for some in a row, level 13 for some blocks, and level 12 (2.4 km) for four times as many. `housesOnLevels` in `sets.ts` says how large each counts, and so from which width of the picture it is there: the first blocks from 13 km, and the houses from 1.6 km. Each step stays until the next one is out, which `engine/brain/rising.ts` sees to. Streets, pavements, yards and the square are covers (`streets.ts`), told anew at each level. The brain asks for all of these by itself, in its file `made-ground.ts`.

The ground under a town is the kind `town`, or `dry town` where it hardly rains. The record of the towns names both, in `ground` and `grounds`.

A plot is built on once the town has come there. Then one house follows another. The days on which a house can make room for the next are fixed for each plot, so a date is looked up by going back a few of those days.

## When an individual house goes up or comes down

[The rule for buildings by date](../decisions/0272-buildings-by-date.md) uses the whole life of a house in `plots.ts`. Keep its original start and end in `solids.ts`, even across 25-year pages. The top bit of the last byte of [its dress](../../kit/templates/building/dress.ts) is set on individual houses and cleared when `dressOfAll` makes a block. Only eight roof looks fit now. Old packs, bridges and whole blocks have that bit clear. A fresh cook of a surveyed map sets it only on buildings with their own pair of dates and no split over several stays. Keep the test of the old pack key in place.

The dates of the house are the knowledge. The 250 days at each end, at most a quarter of the life each, are how the drawing shows the work. Keep `built_by` in the shader and `builtBy` in the brain together. [The tower test](../../tests/draw/building-time.chip.test.ts) checks its upper part, shadow and return journey. [The line of sight](../../tests/brain/under.test.ts) checks the materials against the recipe. There is no change to streets here.

Keep the bit with the house when deciding [which faces to leave out](../../cook/ground/hidden.ts). A house still going up can uncover even a fixed neighbour. The bit adds no bytes, but a newly kept wall takes two bytes for its light and a roof one. The sky is worked out at full height. Send both slopes of a changing roof to the eye as well as to the shadow. The chip turns away the far slope only when it faces away at the height drawn.

## What was checked, and what was not

| Piece | State |
|---|---|
| The towns themselves | `tests/content/typical-towns.test.ts`: 147 tests over seven towns with two seeds each, and over all regions and ages. They pass |
| The steps on the way down | `tests/brain/stand-ins.test.ts`: no width leaves a gap, on a desk, on a phone and in a very wide window. It passes |
| The contract, the kit, the loader and the brain with the towns | The tests of `tests/contract`, `tests/kit`, `tests/load`, `tests/omnia` and `tests/run/made-ground.test.ts` pass |
| Rome in the year 117 in the real engine | Looked at from 10 km down to 500 m, at seven widths. It looks right at each: blocks, then shorter ones, then houses with yards and trees |
| Paris in 1330, Uruk in 2500 BC, Tenochtitlan in 1500, Timbuktu in 1550, Delhi in 1660, Kyoto in 1700 and Beijing in 1750 in the real engine | Looked at from 400 to 600 m. They look right |
| London in 1300, Delhi in 1660, Seoul and Tokyo in 1700, Beijing in 1750 and Singapore in 1900 in the real engine | Looked at from 140 to 180 m, where one sees single windows. They look right |
| Petra in 100, Leptis Magna in 205 and Brazzaville in 1990 in the real engine | Looked at from 420 m. They look right |
| Other towns in the real engine | Drawn as plans only, in the script [above.ts.txt](towns/above.ts.txt) |
| Drawn tests and photographs | None yet. A small world with one typical town in `tests/worlds` would be the place for them |
| Time for one page on a machine in the cloud | Houses 7 to 36 ms, the solids of level 14 from 11 to 42 ms, those of level 13 from 11 to 37 ms, those of level 12 from 24 to 76 ms, trees 43 ms at level 13, covers 49 ms at level 16. The aim is 20 ms |
| Time of the brain for one picture of Rome on the same machine | 8 to 11 ms, once all pages are here. The limit is 2 ms on a laptop, and nobody has timed one. Most of it is there without the towns too |

## What to do next, in this order

1. Cook our world with `npm run cook -- content/cosmos`, and look at other towns. `npm run look -- cooked/cosmos <a file with places>` draws any place on any day, as `tools/prove/look.ts` says. [eight-towns.txt](towns/eight-towns.txt) has eight good ones with their years. Mend what is wrong. Most of it is mended in the recipe.
2. Say which town it is. The search leads to every town ([D-0268](../decisions/0268-towns-can-be-looked-for.md)), and then the page still says "The Earth", and no name stands in the picture. The engine knows where each town of a table lay and how far it reached, once the page of the known ground is there, but it has no names of them. Those stand in the index of names, by their letters and not by their place. This is how it could be done:
   - Put the names with their years into the words of that page (`TownsInWords` in `contract/settled.ts`). They take 45 KB packed. The page has 309 KiB of the 384 that it may have.
   - Let `calledIn` in `engine/brain/called.ts` add the towns whose middle is in the picture. `settledNear` gives the towns round a place, and `reachIn` how far each reached at the date, which can serve as the rank. A picture may have 40 names.
   - Let `Named` in `engine/act/notices.ts` name either a thing or a town. A click on a town's name can then do what the search does: a flight to `{ place }`.
   - Let `calledAround` name the town under the eye, for the line of the page that says where one is.
3. Make the pages of solids quicker. `lookedAt` in `blocks.ts` works out whole houses only to know how wide and how high they are.
4. Then: town walls, villages along one street, and the 60 large buildings in the table `landmarks`, which lies in `docs/handoff/lab/houses`, such as temples, churches and mosques. A town without its large buildings is the biggest thing that is still missing.

**Known faults.**

- Covers get another name every 25 years where a town is, and all natural covers of that tile with them. If that is too slow while time runs, give the covers of towns pages of their own.
- Rows of houses in an old town run one way in one quarter and the other way in the next. From 2 km up that looks a little like woven straw.
- From more than 10 km up a town is not to be seen. The design asks for a wash there, with the main roads on it. A cover cannot do that, because covers come out between 8 and 4 km only. It is a piece of work for the stage that draws a globe (`engine/stages/surface`), which knows nothing of towns yet: where each lay and how far it reached stands on the page of the known ground. Whatever is added there makes every picture of a globe dearer, and `tests/draw/cost.chip.test.ts` holds its weight.
- The main streets of a town with a grid stick out a little over its edge.
- Where the net of streets leans, houses take up to a quarter of the width of a street from each side.
- The yards of dense towns have no gardens. From Egypt to Japan they are bare ground until 1950. Elsewhere they show the ground of the town, which is mostly short grass, and people paved many of them.
- The middle of a town in Australia in 1900 has small free houses on very wide streets. The tables have no terraces and no shops for that region and time yet.
- A house whose yard has another number of corners than its outline still has one roof with a hole in it.
- Some 80 towns cannot be found by the search, because a larger one of the same name stands in the same part of the world, as with Columbus and Portland. The table does not say in which country a town lies. The name of a great town near by would tell them apart.
- Some towns of the table end where the list of people ends, and not where people left. Petra and Leptis Magna did, and are mended. The list of towns that are written down by hand is the place to mend another ([famous.csv](lab/towns/famous.csv)).

## How to run it

- [above.ts.txt](towns/above.ts.txt) draws towns from above as plans, in a second or two each. `SEED=7` before it gives other towns of the same sort. This is the quickest way to see what a change of the recipe does. [eight-towns.txt](towns/eight-towns.txt) has the words for eight of them.
- [fits.ts.txt](towns/fits.ts.txt) goes through all of the real towns in half a minute. It says which of them have a plan that was made for something else, which plans each region gets in which time, and which houses are built near the middle of its towns in any year. **Run it after each change of the recipe.** Ten pictures of towns looked right while 443 towns were wrong.
- [bare.py](lab/towns/bare.py) holds the table of towns against 418 well-known ones, each in a year in which it stood at its height, and prints those that are bare. It takes some seconds.
- [names.py](lab/towns/names.py) puts the other names of the towns into the table, out of [other-names.csv](lab/towns/other-names.csv). It runs after `true_places.py`, and says which hash the recipe has to give then.
- [typed-names.ts.txt](towns/typed-names.ts.txt) types names into the search, and says what each finds first. [typed-names.txt](towns/typed-names.txt) has 434 well-known ones. All but six find their town, and those six are no towns.
- [search.ts.txt](towns/search.ts.txt) does the same on the real page, in a browser without a window, and flies there. It takes a picture of the list and one of the place.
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
- **A plan never names its houses.** It gives the width of its plots, and each plot takes a house that fits the plot, the year, the region and the climate. So 59 plans and 177 houses give thousands of towns.
- **The eye always sees made ground from the south.** So a house has only the walls that look south, and none where it leans against another. That halves the faces.
- **A page that thinks it is full leaves out houses, and says nothing.** Each house counted as 20 faces and has 8, so one house in four was missing from the middle of dense towns. The house beside each gap showed no wall there. It looked like roofs in the air. `housesOnTile` in `solids.ts` now takes the houses that a page has room for first, and tells their walls after that. The worst tile of the year 2000 still shows only half of its houses, because a page holds no more than 512. Finer tiles for such towns would mend that.
- **A roof over a house with a yard was one tent with a hole in it,** so the ridge of a house in Beijing hung over its yard. `goesRound` in `solid.ts` of `kit/templates/building` lets it go round over the wings. Only the towns by rule say so. The first try did it for every building, and gave the pack of New York another key. The second one took the top bit of the first byte of a solid, and that bit tells a building from a crowd. All tests passed, and a town in China could not be drawn. So look at one picture before you push.
- **The covers `grass` and `gravel` are for wild land.** Their looks have high tufts and blocks of rock. A town takes `bank of grass` and `gravelled street`.
- **A plan may say how its streets lie to the compass,** as `turned: 0`. Cities in China, Japan and on the Indus do. A town goes by the plan of its middle, and strays from that by up to 4 degrees. All others lie any way, by chance.
- **Everything is worked out on the flat sheet of the town, in metres.** On the frame of a tile, north is turned, and walls came out on the wrong side.
- **One pattern of streets for all towns looked wrong.** A town has quarters, each with a plan of the time when the town came there. So an old middle winds and the newer edge is straight.
- **Half of the towns that a visitor looks for first were not there.** The table came out of lists that count people, so Pompeii, Palmyra, Karakorum and Machu Picchu were missing. 220 such towns are written down by hand now, in [famous.csv](lab/towns/famous.csv) ([D-0264](../decisions/0264-a-town-may-end-within-a-year.md)). If one is missing or stands wrong, add a line there, run [true_places.py](lab/towns/true_places.py) and then [names.py](lab/towns/names.py), and write the new hash into `content/cosmos/known-ground.yaml`.
- **A town that ended had houses and no streets in its last years.** The ground is told for 25 years at once, as it lies in their middle, and in the middle of the years 75 to 100 there was no Pompeii any more. Now the ground of such a town is told as it lay on its last day (`dayToTell` in `ground.ts`). The empty streets then stay to the end of the 25 years. The villages between the fields are left out of that, because each gives way to the next one in the same place. No test had seen it, and one picture showed it.
- **New towns ask for new rules.** The first Maya towns of the table had the straight streets of Teotihuacan, and Machu Picchu had huts of palm leaves, because no month is cold in the Andes and the houses of the Andes asked for a cold one. So whoever adds towns to the table draws some of them.
- **Free houses on crooked plots overlapped.** They stand square to their street now, by what the plot has room for.
- **A rule that suits a region may still be wrong for most of it.** Northern Africa reaches from Tunis to Darfur, so Cairo had round huts of straw. Whatever belongs to one corner of a region needs its corner in `within`, and whatever belongs to villages needs a `reach` or an `out`.
- **A town with no plan of its own takes the least wrong one, and nobody sees that by looking at the recipe.** Singapore, Bangkok and Sydney were laid out like villages, and towns that began in 1950 in dry lands had no street at all. A test now goes through all towns.
- **A seed is a whole number.** `seedIn` and `thrown` cut off what comes after the point. The first towns had a seed between 0 and 1, so all of them were laid out alike, and every test passed. One test now asks that 40 towns differ.
- **A field in the head of a page has one word.** The head is read like a recipe, where two words stand apart. A head with `yearZero` was refused in the browser, and the globe stayed bare without a message on the page. A test now opens the page of the rules as the engine does.
- **A step that waits for nobody leaves a hole.** A picture asks for no level at all of which it would show more than so many tiles. With one row of solids between 5 km and the houses, a town was bare ground at some widths. So a step now stays for as long as the next one is not asked for (`hasToStay`), and a picture looks for houses in up to 96 tiles.
- **A solid has to be about as deep as it is long.** Solids of 200 m by 12 m looked like barracks.
- **From 5 km up a town showed large patches of grass and gravel.** The patches of a cover grow with the net that they are told on. In a town they are left out where the net is too coarse for them.
- **So from afar a town shows only the first cover of its ground.** That was soil, and a green town looked like one in a desert between 5 km and 2 km wide. Whoever adds a ground for towns puts first what it should look like from afar.
- **A street without a rule shows the ground of the town, and that is grass.** So the streets of Delhi in 1660 were lawns. One rule now lays trodden earth on every street, and is met a thousand times less often than the others. A test goes through all regions and ages.
- **Most small tiles in a street were without it.** They were told of a street only where a corner of its line lay in them, and the corners lie up to 39 m from each other. The streets of the tiles beside them hid that, until a visitor was so near that those were no longer asked for. Now `liesOver` in `streets.ts` asks whether a stretch lies over some of the tile. Whatever is longer than a small tile needs such a question.
- **Old houses were torn down where nothing would follow them.** In 2026 nine plots of ten stood empty round the middle of Paris, London, Berlin and Moscow. Every house of today in Europe stood free, and none of them has room on a plot of 6 to 10 m. A house stays now until another one takes its place (`housesOn` in `plots.ts`), and Europe has two sorts of town houses of today. Whoever adds a plan with narrow plots looks whether something that stands wall to wall is built there in every later age. A test counts it for each region.
- **Paris had huts in its middle in 1330,** because its first quarter keeps the plan of the time when it was laid out. A plan ends when its age ends, and the sorts of houses say up to which size of town they stand.
- **Trees behind houses take the most time.** One place with up to 60 crowns is far quicker than a place for each tree.
