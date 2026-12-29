# D-0078: The real Earth goes through all the ice ages

- Date: 29 December 2026
- Status: accepted for how it is told and drawn. How wide the frozen belt before the great ice was, how brown cold land is and how the ice looks is ours, looked at on the software chip, and may change
- Decided by: the agent that draws the Earth from space
- Raised by: the owner, who saw blue sea beside the white ice of an ice age and wants both to be one. Until now the picture of the ground began in 10,000 BC, because its lists by date had no more room. Before that the Earth was drawn from outlines, and only its land froze

## Decision

**The picture of the ground comes in from 3.3 to 2.6 million years ago,** at the beginning of the great ice ages, and serves every date from then on. No land has moved by 200 km since. Before that the drifting lands serve as they did. All maps that would lie under the picture end once it is all there, so no page carries what nobody sees.

**A list by date may hold many numbers in even steps.** An entry gives the date of the first, how far apart they are, and then the numbers alone: `{ date: -130000, every: 1000 years, shares: [0.12, 0.15, …] }`. It goes evenly from each to the next, and on to the entry after it. The recipe of the Earth tells its ice and its sea in 1,900 numbers, one for each 5,000 years at first and one for each 1,000 years at the end. They take 12 KB.

**A place where no snow lies and no sea freezes today has a number for that as well.** It says how much colder it has to get there. The shader lets snow come by 0.25 more easily with the most ice on the world, and ice on the sea by 0.35, in the measure of those numbers.

- **On the sea** the number follows from how warm the water is now, against how warm it is where the sea just froze in the coldest winters. That edge is known from cores of the sea floor.
- **On land** it follows from how cold the coldest month is now, against how much colder it was then: 5 kelvin at the equator, and 16 at 60 degrees north.

**The number of the old ice tells of the sea as well.** Where the water is deeper than the sea ever fell, it says from which share of the ice on the sea stays frozen all year. Round Antarctica that follows from the same cores. In the north it is a belt before the great ice, up to 260 km wide, and it is narrow where the water did not freeze by itself. On a shallow shelf there is no such number, because it was land.

**Ice on land and ice on the sea are one white world.** The shader draws them in one white with one kind of hills in it.

- The edge of the ice on land is broken up into tongues and bays. In summer old grey ice comes up along it, and the steepest mountains stand out of it.
- The ice on the sea ends in floes with dark water between them.
- Cold land has the colours of steppe and tundra, because its woods were gone.
- Under that lies the ground as it was before anybody farmed ([D-0221](0221-the-ground-changes-spot-by-spot.md)), so an ice age has no field and no town.
- An ice age is dry as well. What is a desert today was one then, and no lake lies on what is land now. Land with grass and few trees dries out in the warm belts too.
- The floor of a sea that has fallen has the climate of the land beside it, and not that of the sea.
- The shore of today stays as a thin line in the ink where it lies inland, as an atlas draws it. In the natural look there is none.

**The first look of New York has its own numbers for all of this,** so the glacier, the snow and the fallen sea are there from close by as well. Its woods have their season, and no lamp shines. An older look that tells by itself how deep its water is tells its own shores with that. The ground before gives shores only to one that does not.

## Why

- Ice covers half of what one sees of the north in an ice age. The coldest winters froze the sea from Newfoundland to Norway, and in the white of winter no shore was to be seen. So what the owner wants is what was there.
- In summer much of the sea was open, by the same sources. The belt before the great ice is a choice of ours: such ice ends in shelves and bergs, and nobody knows how wide the belt was.
- The numbers follow one rule for all dates, so half an ice age has half of its ice on the sea too, and nothing new is loaded when the date moves.
- With a date for each number the lists would have taken 60 KB in every page that names the Earth.

## What it gives up

- Every ice age has the shape of the last one at the same amount of ice. In some of the earlier ones there was more ice in Siberia and less in America.
- Where a desert of today has fields, as along the Nile, they stand there in an ice age as well.
- The sea stands equally high everywhere. In truth the land sank and rose under the ice and round it. So the way on foot from Holland to England drowns shortly before 8000 BC here, and lasted longer in truth.
- In the seas between Norway and Greenland the sources differ widely: the winter ice ended between 50 and 66 degrees north. The number takes the middle.
- Lakes beside the ice, and the rivers of the dry shelves, are missing.
- The season of a date in the far past is not that of our calendar, because the axis of the Earth does not swing yet.

## What it changes

In the code: `contract/amounts.ts`, `contract/ground-by-date.ts`, `cook/map/lots.ts`, `engine/brain/by-date.ts`, `kit/shaders/by-date.wgsl`, and `dated.wgsl`, `from-above.wgsl` and `balls.wgsl` in `engine/stages/surface`. In `content/cosmos`: `earth.yaml` and its `times` files, and the older maps in `drift.json`, `ice.json`, `old-ice.json`, `frozen-sea.json` and `old-seas.json`, which end earlier. In the pages: [D-0074](0074-the-real-earth-from-above.md), [D-0076](0076-the-ground-follows-the-date.md), [D-0221](0221-the-ground-changes-spot-by-spot.md), [time-and-scale.md](../time-and-scale.md) and [sources.md](../sources.md).

The repository has one folder more, `tools/earth`, for the scripts in Python that make the maps from what others have published. It may use `content` alone, because it changes the sheets that lie there. Nothing of ours uses it.

## How it is tested

- `tests/content/maps-from-above.test.ts`: where the sea is open today and frozen in the coldest winters, and where it stayed frozen all summer, at 30 places.
- `tests/content/ice.test.ts`: how far the ice came 26,500 and 142,000 years ago, what it left bare, where the sea froze, and where people could walk from Asia to America. It asks the picture for the last 2.6 million years, and the older maps before that.
- `tests/brain/ground-by-date.test.ts` goes through numbers in even steps, and `tests/contract/bad/parts.yaml` has the lists that the cook refuses.
- `tests/kit/by-date.chip.test.ts` and `tests/draw/by-date.chip.test.ts`: snow lies longer in an ice age, and old ice hides land and sea alike.
