# The past of the Earth and of New York

For whoever goes on with how the ground looks on another date. Written on 29 December 2026.

## The idea behind all of it

1. **What somebody recorded comes first.** A rule fills only what nobody told, and what it fills is marked as made up.
2. **Each thing is stored once,** with the date on which it began and the one on which it was gone.
3. **Any date is worked out directly.** The way on which a visitor came never matters.

The reasons and the numbers stand in [D-0182](../decisions/0182-what-stood-here-before.md) and in [how little data the Earth needs](how-little-data.md).

## What works

| What | How it is made | Read |
|---|---|---|
| The past of a region: which house, street, pier and field was there from when to when | A function in `tools/past`. In go today's map and a few dated facts, out come rows with dates | [D-0182](../decisions/0182-what-stood-here-before.md), and the comment at the head of [past.ts](../../tools/past/past.ts) |
| How sure one building and its dates are | `sure` on each building of a recipe | [D-0181](../decisions/0181-how-sure-one-building-is.md) |
| The ground from above by date | Each spot of a picture may hold an older colour and the year in which it changed | [D-0186](../decisions/0186-the-ground-from-above-by-date.md), [D-0221](../decisions/0221-the-ground-changes-spot-by-spot.md) |
| The past is told more coarsely | The older picture has half as many pixels each way | [D-0212](../decisions/0212-the-past-may-be-told-more-coarsely.md) |
| The whole Earth since 10,000 BC: the sea comes back, woods give way to fields, cities light up | Pictures from above, folded from sheets that the scripts in `lab/known` draw | [the log](../log/2026-12-29-the-earth-since-10000-bc.md) |
| What lay where for 800,000 years: 24 kinds of ground, fields and pastures on 14 dates, the climate of cold and warm times. Beside it 8,347 real towns with their reach since 9,500 BC | Maps of one degree and a table of towns. `lab/known` and `lab/towns` made them. A page of our world carries them | [D-0246](../decisions/0246-known-ground-comes-before-the-climate.md), [D-0247](../decisions/0247-towns-by-place-and-reach.md) |

**Known ground is drawn since 29 December 2026.** The ground that the engine makes by rule goes by it first ([D-0257](../decisions/0257-fields-by-rule.md)). [Fields by rule](fields-by-rule.md) tells how, and what is missing.

## How to run and check it

- `node tools/past/work-out.ts <folder of facts> <habits> <folder for the answer>` works out the past of a region. [CONTRIBUTING.md](../../CONTRIBUTING.md) says what the facts and the answer hold. The tests are in `tests/past`.
- `npm run fold` folds sheets of pictures for a map. `node cook/cook.ts content/cosmos` cooks the universe with the Earth (4 to 8 minutes, up to 8 GB). Never start two at once on a small machine.
- `node cook/check.ts content/cosmos` checks the recipes in a second or two.
- To see a date, open the page and set the year, or draw a still. `lab/known/look.ts.txt` drives the site in the pinned Chrome and takes a picture of a place, a width and a date.

## New York

The city through all years was made in five steps. The scripts are in `lab/city`.

1. `tools/gather` makes the recipe of today from open maps.
2. `facts.py` turns that recipe into facts, together with `new-york.json`: the first landings, the number of people by date, fires, landfill and blocks that were cleared. `known-new-york.csv` holds some 950 years of buildings. **Those are from memory, and nobody has checked them against a source.** The city's own table of building years gives most of the others ([Zenodo](https://zenodo.org/records/23663482), CC BY 4.0).
3. `tools/past` answers since when each of them stood, and what stood there before.
4. `through_time.py` writes the recipe with years. `estates.py`, `lost_more.py` and `piers_today.py` add housing estates, lost landmarks and piers.
5. `cook/cook.ts` cooks it: 1.2 million buildings of today and 434,000 that are gone. All five boroughs need more than 16 GB at once, so they were cooked elsewhere.

**The recipe is not in this repository,** for two reasons. Its map of today comes from Overture Maps, whose buildings are under the Open Database Licence, and it is 85 MB packed. The owner decides on both. The cooked pack is what `content/new-york/town.pack` is a sample of.

Take care: whatever changes how a town is cooked gives its pack another key, and the owner then has to upload 472 MB again. So look at the key before a merge that touches `cook/ground`, `cook/lives`, `kit/looks` or the sizes in `kit/templates`.

## Where the data of the Earth's past came from

All were read in December 2026, and all but the last two rows are under CC BY 4.0. [The list of sources](../sources.md) has the credits of what is in `content`.

| Data | Used for |
|---|---|
| HYDE 3.3 | Fields, pasture, people and towns since 10,000 BC, on cells of 5 minutes |
| Krapp and others, 2021 | Climate and kinds of plants every 1,000 to 2,000 years for 800,000 years |
| RESOLVE Ecoregions 2017 | What grows where today |
| Reba and others, 2016 | People of old towns |
| Stadestér 1.0 | The same. It is under the MIT licence |
| Natural Earth | Towns, coasts, lakes and ice of today. It is in the public domain |

The order of the steps, with the scripts in `lab/known` and `lab/towns`:

1. `hyde.py`, `eco.py`, `krapp_look.py` and `icedates.py` read the downloads and write arrays.
2. `natural2.py`, `dates.py`, `before.py` (one run for each side of the globe) and `sheets_before.py` draw the sheets of the Earth before today. `fold_before.ts.txt` folds them.
3. `grown.py` and `known.py` make the maps of the known ground. `known_recipe.py` puts them into the recipe. **It writes the whole file,** so save the part about the towns first.
4. `master.py`, `people.py`, `reach.py` and `towns.py` make the table of the towns. `true_places.py` then puts each town where it stood. It needs only the table and one file of the package geonamescache, so it can be run on the table of today as well. A town that stands wrong gets a line in `misplaced.csv` or `old-middles.csv` beside it. An old town that is missing, or that has wrong years, gets a line in `famous.csv`, with its years and its reach. Then write the new hash into `content/cosmos/known-ground.yaml`: the cook says which it is.

These scripts are kept as they were run. They hold paths of the machine that they ran on, and read some of their lines out of each other. Take them as a record of the method, and not as tools.

## What is not done

1. **The look of the cold from above.** The globe shows ice ages, and its open land in them still has the colours of today. Six small sheets with the colour of the land in the cold are wanted, one for each side, with the share of ice from which they count. `cold_look.py` and `cold_when.py` begin it.
2. **Egypt's fields come far too late** in the picture from above, because HYDE has too little there. The known ground mends that by hand. The sheets of the picture do not yet.
3. **The city's past should name its rules** by name and version, as [D-0240](../decisions/0240-rules-have-a-name-and-a-version.md) asks. Do it with the next pack.
4. **Busy views of New York** weigh 2.0 to 2.8 MB from nothing. The goal is 2 MB. What a rule worked out could be told to ten years and not to one, which groups more houses in one row.
5. **Known gaps in the maps.** The summit of Everest has needle wood. Shelves that fell dry between 12,000 and 8000 BC have no known ground. China has too few towns before 1900. The law from people to the reach of a town is out by a factor of about 1.6 against 37 old towns.

## Tried, and not worth trying again

- Growing the past of a city from today's map alone. A third of the houses is right, and no rule does much better.
- HYDE as it is for Egypt: 5 to 7 times too few fields. For England, China under the Han and Japan it is within a fifth.
- One map of the plants for each date. For each place two kinds and one amount of ice tell 75 % of 207 maps right, for 0.7 % of the bytes.
- A picture of the past as sharp as that of today. Nobody sees the difference, and it is four times as heavy.
