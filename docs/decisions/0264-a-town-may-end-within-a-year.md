# D-0264: A town may end within a year, and 200 old towns are written down by hand

- Status: accepted
- Date: 29 December 2026
- Raised by: a check of the table of [D-0247](0247-towns-by-place-and-reach.md) against 418 well-known old towns, each in a year in which it stood at its height. 249 of them were bare ground. The owner wants to stop at any place on any date (R64), and such towns are the first that a visitor looks for

## Decision

**1. A town may have a last year.** The table of the towns has a column for it, after the first year. Up to the end of that year the town keeps its reach. A year later nothing of it stands. Pompeii has its houses on every day of the year 78, and none on any day of the year 80. Most towns have no last year: they shrink from one year of the table to the next, as before.

**2. A town that came and went between two years of the table is told in the later one.** Its reach stands under that year, and a 0 after it. So Akhetaten has streets for some 15 years, though the table knows only 1500 BC and 1000 BC.

**3. The Earth has 220 towns that are written down whole, by hand.** `docs/handoff/lab/towns/famous.csv` holds them: where each lay, its first and last year, and how far it reached in some years. They are capitals, harbours and holy towns that the lists of people lack, or have in a wrong place or a wrong age. For 10 more the list only takes away years in which another town stood there.

**4. The streets outlast the houses.** The ground of a town is told for some 25 years at once, as it lies in their middle. Where a town came to its end before that, its ground is told as it lay on the last day. So Pompeii has its streets in the year 78, and they stay without houses until the year 100. A village between the fields does not count for this: where one of them ends, the next one mostly stands in the same place from that day on.

**5. The script puts them into the table.** `true_places.py` takes the list as one more file. A town of the list takes the place of the row that had its name. `bare.py` beside it asks the table for the 418 towns of `well-known.csv`, and prints those that are bare.

## Why

- The table tells each town at 34 years, and draws a straight line between them. So Pompeii would have dwindled from the year 1 to the year 200.
- The lists that the table was made from count people. They have the largest towns of each age, and those that are large today. Pompeii, Palmyra, Karakorum and Machu Picchu were small, or were left for good, and nobody had counted them. Others stood beside their place: Petra 3 km east, Mycenae 1.6 km south.
- About 170 of the places were held against the open atlas Pleiades and against GeoNames. Nearly all lie within 0.6 km of what those say. The others are in neither.

## What it gives up

- The years and the reach of the 220 towns come from general knowledge, as a visitor would find them in any book about the town. No source was read for a single row. The record says "worked out" of the whole table.
- After a sudden end the empty streets stay for up to 25 years, and then the land takes them. Nobody sees the ash of Pompeii.
- A circle is no shape of a town on a ridge, such as Machu Picchu.
- What such a town looked like still follows from the rules of its region and age. Nothing in Petra is cut out of the rock.
- 22 of the 418 are still bare where the check asked. Most of these towns are there, and the place that was asked for lies a little outside their reach. Three are no towns: Lascaux, Masada and Mesa Verde.

## What it changes

`contract/settled.ts`, `contract/known-ground.ts` and its page, `cook/ground/towns.ts`, `kit/templates/typical/town/ground.ts`, and `content/cosmos/known-ground.yaml` with `known/towns.csv`. [D-0247](0247-towns-by-place-and-reach.md), points 1, 5 and 6. [Typical towns](../handoff/typical-towns.md).

`tests/contract/settled.test.ts` buries a town and asks for its reach on the days around that. `tests/cook/known-ground.test.ts` has each fault that a last year can have. `tests/content/towns.test.ts` asks 22 well-known towns for their houses at their height, and Pompeii before and after it was buried. `tests/content/typical-towns.test.ts` asks for the streets of a buried town in every year in which it has houses.
