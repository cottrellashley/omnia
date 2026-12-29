# D-0247: Towns by place and reach

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that works out how the Earth looked before today
- Raised by: the owner, who wants to stop at any place on any date and find there what belongs there (R64). [D-0246](0246-known-ground-comes-before-the-climate.md) tells how much of the ground was field or town in a cell a degree wide, and never where the town lay

## Decision

**1. The known ground of a globe may have a table of its towns.** Each row gives a name, a place, the years in which the town began and ended where those are known, and how far it reached at each of some years. `contract/known-ground.ts` says how the table is written.

**2. A town is told by its reach and not by its people.** The reach is how many metres from its middle the last houses stood, or its wall. That is what a picture needs. How the reach follows from the people is worked out before, and the table can be read by anybody.

**3. The towns lie on the page of the known ground.** So they come with the one request that brings the maps. A town takes 6 bytes for its place and one for its reach in each year, and about 12 once the page is packed.

**4. One plain function finds them.** `settledNear` gives all towns that ever came near a place, the largest first. Each has its place, its years, the part of the world that it lies in, and a number of its own for all that goes by chance in it. Whoever lays out streets and houses needs nothing else. A village that a rule puts somewhere has the same form.

**5. The Earth has 8,347 towns, from 9500 BC to today.** They are out of three open lists, and 207 old ones are written down whole, by hand ([D-0264](0264-a-town-may-end-within-a-year.md)). `content/cosmos/known-ground.yaml` says which towns are in, and by which rules their reach was worked out.

**6. A town lies where its old middle lay.** For 333 great and old towns that is written down by hand, from general knowledge: a square, a temple or a gate that stood within the walls. Every other town goes to the place of its name in the open list GeoNames. 129 towns that stood far off, or twice, were looked at one by one. `docs/handoff/lab/towns/true_places.py` does all of it, and its three lists lie beside it.

## Why

- A share of a cell cannot say where a town lies. New York would stand anywhere within a hundred kilometres.
- Four of five of today's towns are older than the first count of their people. With the counts alone, about 100 towns would stand on the whole Earth in the year 1. The table has 1,519 then.
- The lists that count people are loose about places. They put London 2.7 km from its old middle, Tokyo 9.7 and Delhi 13.6. So whoever looked for one of them on an early date found fields. Of 148 great old towns, the old middle of 79 was bare on one of two dates on which the town stood. Now that is so for 13, and those are not in the table on that date.
- GeoNames is the better guide for smaller towns, and so for most of the table. It lies 0.7 km from the old middle of 153 of them on average, and the lists lie 1.0 km from it. For the greatest towns it is no better, because it names the middle of today's town. That is why those are written down by hand.
- Names are not on the page, because nobody shows them yet. They would take 43 KB more.

## What it gives up

- The reach is out by about 1.6 times, either way. That is against 37 old towns, whose sizes were written down from general knowledge and not looked up one by one. A circle is no shape of a real town.
- Few towns were counted early: about 100 of those of the year 1, and half of the 2,410 of the year 1000. The rest stand by rule, because a town was counted there later.
- China has about 400 towns in 1800, which is too few. No open list that was found has its county towns.
- A town that moved across a river keeps one middle, for a row has one place.
- Of the 1,983 places with 300,000 people today, 159 lie in no town of the table. Many of those are districts of China, which are lands and not towns.

## What it changes

`contract/settled.ts`, `contract/known-ground.ts` and its page, `cook/ground/towns.ts`, `content/cosmos/known-ground.yaml` with `known/towns.csv` and `known/parts.png`. [Design](../design.md), "The middle of the zoom". [Sources](../sources.md). The [glossary](../glossary.md). [Requirements](../requirements.md), R64.

## How it is tested

`tests/contract/settled.test.ts` lays 600 towns on a page and finds them again by another way of measuring, also at the poles and where east meets west. `tests/content/towns.test.ts` holds the Earth's towns against what anybody can look up: how large Rome, London, Uruk, Teotihuacan and New York were, when each began, and where no town stood. It also stops in the old middle of 40 great towns, on two dates each, and finds houses there. `tests/cook/known-ground.test.ts` holds each fault of a table. It belongs to gate 3.
