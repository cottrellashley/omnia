# How little data does the Earth need?

For whoever goes on with the owner's research question. Written on 29 December 2026. The research waits, because the owner asked for the working slice first.

## What the owner asked, on 28 December 2026

How little has to be stored to draw a rich and recognisable Earth at any date? The owner's idea has four parts: cheap facts of today, laws that carry them through time, a library of parts that artists make, and an engine that draws whatever comes out and knows nothing of what it is. The question is whether that holds, and what would be better. The owner asked for numbers that are measured, for a clear line between what is proven, measured, estimated and guessed, and for an honest try to prove the answer wrong. "Optimise for discovering the general system", and not for one beautiful town.

## The answer so far

**The idea holds, with one change.** Today's map, a few dates and a set of rules give a past that looks right and is cheap. But no rule finds out what really stood at a place. Recorded dates do, and they cost very little. So store what is recorded, let the rules fill the rest, and mark what they filled.

## What was worked out on real maps

None of it is a measurement of the engine on a laptop. The scripts and their results are in `lab/trials` and `lab/codec`.

| Question | Result |
|---|---|
| Bytes for one building, over 3.2 million of them from every continent | 3.5 with corners right to 1 m, 4.3 to 0.5 m, 5.2 to 0.25 m, 6.4 to 0.1 m |
| All 2.5 billion buildings of the world | About 9, 11, 13 and 16 GB |
| Which cells a town filled next, by one rule taught in Germany and tried on 18 towns of four continents | It saves 21 % of the bits. The other 79 % are history. A rule taught in the town itself is no better |
| London in 1891, 859,924 houses | From today's map alone the overlap is 0.36. With one yes or no for each house of today, and an amount for each cell of 100 m, 0.47 for 24 KB. Every house at 1 m, 0.87 for 2.3 MB. Chance gives 0.25 |
| Vienna in 1920, with London's rules | 0.33 from today's map alone, 0.53 for 6.6 KB, 0.67 for 93 KB. Chance gives 0.24 |
| How far a town reached on a date between two maps | The map before it, kept as it is, is right for 87 to 90 %. The best rule is right for 60 to 67 % |
| How much of a city is replaced in a year | London 0.6 %, Manhattan 0.4 %, Vienna 0.3 % |
| What grew where in 800,000 years, held against 207 maps | Two kinds and one amount of ice for each place tell 75.5 % right. Today's map alone tells 57.9 % |
| A river that moves, going forward by a law | It takes 42 % off the squared error, and fails where a bend was cut off. Backward it does not work |
| Models of the drifting plates against each other | 843 km apart at 100 million years, 878 at 250 million, 5,253 at 500 million |

**What a visitor loads.** From above one level of the ground on one date is at most 0.7 MB. New York close by is 2.0 to 2.8 MB from nothing, for a picture 3 to 6 km wide, and the goal is 2 MB. Between 12 and 6 km both are on the screen, so about 3.5 MB at most.

## What is estimated only

- **The library.** Close-ups belong to the parts and not to the places, so their cost is the same for one town as for the Earth. A first guess is 500 parts of buildings for some 40 ways of building, 100 forms of trees, 150 vehicles and boats, and 150 materials. Nobody has checked that.
- **The whole Earth through time.** Buildings of today about 11 GB, and recorded dates a few GB more. Roads, water, heights and fields are not worked out.
- **Old maps.** About 3 % of the land was mapped at 1:25,000 or finer by 1950.

## The strongest arguments against it

1. A rule never says which house stood where. In Vienna the houses that a rule put in lowered the overlap a little, from 0.53 to 0.51, because each landed beside the true one.
2. In 12 of 13 published models of changing land the errors were larger than the change that they got right.
3. An ordinary packer saves about as much as a law of growth does. The laws are for looks and not for bytes.
4. Most places have no old map at all. What is drawn there is made up, and has to say so.

## The eight experiments that the owner asked for

| Experiment | State |
|---|---|
| 1. A real town through time, against old maps that were held back | Done on Hameln, London and Vienna |
| 2. A dense city | Done on New York, with 1.2 million buildings and 434,000 that are gone |
| 3. A forest that grows, burns and comes back | Not begun. Notes with sources are in [nature](research/B-nature.md) |
| 4. A river that moves, with its banks and bridges | A law was tried on one river (`lab/nature`). No picture |
| 5. All of it together, with one clock | New York in the engine, through all years |
| 6. The same rules in another culture, unchanged | The growth rule on 18 towns. The rules for houses have not been tried elsewhere |
| 7. How many bytes each step of truth costs | Done on London and Vienna |
| 8. Speed and steadiness | Waits for the measure laptops. No machine here has a graphics chip |

## The package that the owner asked for

Fifteen parts: a conclusion, the best architecture, the least data model, the laws of time, how parts are put together, the drawing, the way for artists, how data comes in, how the past is made, the cost, working trials, pictures beside the truth, a plan, the sources, and a list of files for machines. **None is written as a page of its own.** Most of what they need stands here, in the decision notes [0181](../decisions/0181-how-sure-one-building-is.md), [0182](../decisions/0182-what-stood-here-before.md), [0186](../decisions/0186-the-ground-from-above-by-date.md), [0212](../decisions/0212-the-past-may-be-told-more-coarsely.md) and [0221](../decisions/0221-the-ground-changes-spot-by-spot.md), and in the five sets of notes below.

## The notes

They were made by reading the web on 28 December 2026. Each line says how far to trust it, so read the tags at the head of each page first.

| Page | About |
|---|---|
| [Towns](research/A-towns.md) | How well published rules bring back the growth of real towns |
| [Nature](research/B-nature.md) | Woods, rivers, coasts, ice and plates: which law can stand in for stored data |
| [Data sets](research/C-datasets.md) | Which data tell of the Earth's past, with licences and sizes. A table is beside it |
| [Engines](research/D-engines.md) | What others have built, in bytes and milliseconds, and what a fixed view allows |
| [Information](research/E-information.md) | The limits of packing, and ways to open any date at once |

## Where to go on

1. The cost of the whole Earth, low, expected and high, for everything and not only for buildings. [The packed form of a building](lab/codec/README.md) gives the largest part.
2. The list of parts and materials, counted by region and age. The [houses by region and age](lab/houses/README.md) are a first list: sorts of houses with their sizes, years and roofs, from general knowledge.
3. The forest and the river, as trials with numbers.
4. One more place from another culture, with nothing changed in the rules.

**Best data, for whoever looks for more:** HYDE 3.3, Cliopatria for borders, Krapp for climate, PALEOMAP for old land, Itiner-e and Viabundus for old roads, the Dutch register of buildings with years, Overture for today. **With care:** Overture and EUBUCCO are under the Open Database Licence. **Leave alone,** for their licence or their errors: CShapes 2.0, GlobalBuildingAtlas, the scans of Rumsey, and "historical-basemaps".

No file with outside data was brought into the repository by this research, beside what `content` holds with its credits. Which licences are welcome is the owner's to say.
