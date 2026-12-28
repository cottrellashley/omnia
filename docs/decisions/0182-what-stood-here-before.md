# D-0182: What stood here before

- Date: 28 December 2026
- Status: accepted for `tools/past`. Its rules are a first version, and the table under "How true it is" says how good they are
- Decided by: the agent that works out the past of a region
- Raised by: the owner, "function ( state ) -> output", where the state is "always today's earth measure buildings and state", and [D-0171](0171-what-todays-earth-is-made-from.md), which left this open

## Decision

**The past of a region is worked out once, before the cook.** What goes in is the map of today, a few facts with dates, and a way of building. What comes out is a list of all that ever stood there, each thing with its place, its size and the years in which it was there. The engine gets that list as it gets every other recipe, and never knows how it came about.

**A date is not a step.** To see a year, take what had come by then and had not gone. So 1850 is the same whether somebody comes to it from today, from 1700 or by a link, and it costs no more than any other year.

**What is known beats what is worked out,** here as everywhere:

1. A year that somebody has recorded stays as it is. That holds for a building, a bridge, a street, a shore, a fire, or a block that was cleared.
2. What is gone and has a name is given by name, and the rules leave its plot alone while it stands.
3. The rules fill in the rest. They hold the town to the people it had, and each thing that they place is marked as an example ([D-0181](0181-how-sure-one-building-is.md)).

### What the rules say, in their order

| Rule | It reads | It gives |
|---|---|---|
| How far a town reached | Its people by year, the towns and how fast each grew, the roads, how high and dry the ground is | The year in which each 25 m of ground was built on, and when it was cleared for farms |
| The shore | Ground that was filled, and between which years | The year in which each 10 m of ground came up |
| Roads | The towns, and the lie of the ground | The way from each town to the next, before there were streets |
| Streets | The streets of today, and the two rules above | From when each was there. Where a block is far larger than its neighbours, small ones were thrown together, so the streets that end at its edge ran on through it |
| Houses that still stand | Their height, their neighbours, and when the town reached them | The year of each, spread as such houses are spread where years are known. Neighbours that are alike were put up in one go, so they share a year, and a known one before all |
| Houses that are gone | The streets, what stands today, fires and clearings, and which houses people built when | First whether anything stood on a plot before today's building: the longer it took to come, the likelier. Then one house after another, each until the next one or until today's. A builder put up several side by side, and those are one long house |
| Farms and piers | The cleared land, and each shore while it was one | Farmhouses and barns, piers and their sheds |

**A way of building is a file of numbers and words,** and holds no place. It says which houses were built from when to when, how wide and how high, and how long they lasted. Another part of the world has another file, and no line of code differs.

**Chance belongs to the thing.** Every draw comes from the name of a street, a plot or a cell. The rules use only sums, products, quotients and roots, and the functions of the contract. So one version gives the same past on every machine, and in whatever order the squares of a region are worked out.

## Why

**The past does not follow from today.** We held rules against true old maps, with the maps hidden from the rules. In London the houses of 1891 were guessed from the map of today and one number for each hectare. That found the streets and how dense each quarter was. It did not find the single house: the outlines agreed no better than a true map that is shifted to another quarter.

**Dated facts are cheap, and rules are cheaper still where nobody has any.** For the whole of London in 1891, today's houses that stood already take 19 kB. All the houses that are gone would take 830 kB, if somebody had drawn them. The rules put likely ones there for nothing.

So the tool takes every fact that there is, and makes up the rest in the open.

### How true it is

| What | Held against | Result |
|---|---|---|
| The year of a building of today, by its height alone | 11,708 buildings of New York whose year the city has recorded. They are mostly large ones | The middle of the error is 24 years in Manhattan and 17 to 23 in the other boroughs. If the same years are dealt out by lot it is 26 in Manhattan, so the height tells little of a single house. As a whole the years come out right: the middle one is 1929 where the city has 1922. Where the year is recorded, the tool uses it |
| Whether neighbours that are alike share a year | 466 pairs in New York that stand within 30 m, whose years the city has recorded | 7 in 10 have the same year. Of any two buildings there it is 1 in 40 |
| How many houses stood | The census of 1890, which found 81,828 dwellings with people in them in the New York of that time ([Popular Science Monthly, August 1892](https://en.wikisource.org/wiki/Popular_Science_Monthly/Volume_41/August_1892/Lessons_from_the_Census_VII)) | The rules have 73,000 houses there, a tenth too few |
| How dense the town was, quarter by quarter | London 1891, 860,000 houses | The density of 100 m squares goes together at 0.74, and at 0.90 where the houses that still stand are known too |
| Whether a gone house stood on this very spot | The same | No better than chance. That is why it is marked as an example |

These numbers come from trials beside the repository. No file in `docs/measurements` holds them.

## What it gives up

- **A single house of the past is likely, and not known.** Whoever wants the true one has to give it as a fact.
- Whoever writes the towns, their people and the way of building has to know the place. The rules cannot tell when a number is wrong.
- The town grows outward and never shrinks. A town that was given up needs a clearing.
- All of it lies in the recipe, so a town through four centuries weighs about four times as much as the town of today. In New York that was 37 MB of pages instead of 9, for 13 by 13 km. A visitor loads only the pages of the view and of the date.
- What grows from step to step, such as a river that wanders, is not in it.

## What it changes

[plan.md](../plan.md): "The repository". [CONTRIBUTING.md](../../CONTRIBUTING.md): "The past of a place". [D-0171](0171-what-todays-earth-is-made-from.md): "Earlier centuries". The code is `tools/past`.

## How it is tested

`tests/past` builds a small made-up region with a river, a park, a fire and two towns, and holds the answer to what must always be true:

- no two houses stand on one spot at one time, and none in water, in a park, or on ground that had not come up yet,
- a recorded year is kept, and nothing is made up where a known building stood,
- the town holds as many hectares as somebody measured,
- a fire takes its share and only inside its line, and cleared ground stays empty until it is built on again,
- the squares give the same answer in any order, and each by itself.
