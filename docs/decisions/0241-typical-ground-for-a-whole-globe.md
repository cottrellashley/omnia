# D-0241: One record tells the typical ground of a whole globe

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that leads the richness of places and ages
- Raised by: the owner, who wants to stop at any place on any date, zoom in, and find ice, sand, stone, sea and plants there, each with a way down of its own (R64). [D-0009](0009-the-middle-of-the-zoom.md) promises typical ground, and no recipe could say what that is

## Decision

**1. A globe may have one record of its typical ground.** A recipe that begins with `typical ground` gives the covers and the things that the globe has, and its kinds of ground. A kind says what it lies on, in which years, in which climates, how it rises and falls, what covers it, and which sorts of things stand on it (`contract/typical.ts`).

**2. A globe may have a climate.** A recipe that begins with `climate` gives maps by date. Each cell has three numbers: the mean of the coldest month, the mean of the warmest month, and the rain of a year (`contract/climates.ts`). A map lies on the ground of today, so each piece of land keeps its own cells while it drifts ([D-0250](0250-the-climate-has-a-page.md)).

**3. One plain function chooses.** `kindsAt` in `kit/typical.ts` takes what the maps show at a place, the climate and the date. It gives the kinds that lie there, each with a share. The shares go over smoothly, so no line runs through the land where one kind ends. Where somebody knows which kind was there, that comes before the climate.

**4. A kind asks for a sort, and not for a plant.** It asks for a tree. Which trees are meant follows from the years and the climates of the plants. So few pieces give many grounds, and no plant stands where it was not alive yet.

**5. The Earth has both.** Its climate goes from 2,500 million years ago to today. `tools/climate` makes it from the model of [Pohl and others (2022)](https://zenodo.org/records/6620748), from the weather records ERA5, and from what was found near the poles ([D-0251](0251-old-land-has-the-colours-of-its-climate.md)). Its first list has 27 kinds of ground.

## Why

- No recipe can tell of every dune. The owner asked for rules that say which things stand where ("function ( state ) -> output", R61).
- Three numbers are enough to tell a desert from a rain forest, and they are known for all of the past that had plants.
- The model is too cold away from the equator, today as well. So its past is mended by what it gets wrong today at the same latitude. Ground that has ice today is left out of that, because a sheet of ice is high and cold.

## What it gives up

- Before 540 million years ago the climate is an example: the usual one of land at that latitude. Nothing grew on land then, so it only tells desert from bare rock.
- A cell is 5 degrees wide. A mountain with snow over a warm plain is not in it.
- The sizes of the hills, and how far apart things stand, are examples. Nobody measured them.
- The two new records stand beside the parts, and are no eleventh kind.

## What it changes

[Design](../design.md), "The middle of the zoom". [Requirements](../requirements.md), R64. [Plan](../plan.md), "The repository". The [glossary](../glossary.md). `contract/`, `kit/`, `cook/block.ts`, `tools/climate` and `content/cosmos`. [D-0253](0253-ground-that-is-made-where-it-is-seen.md) says how the engine lays this ground.

## How it is tested

`tests/content/typical-ground.test.ts` holds the Earth against what grows today at eleven places, and asks that every piece of land has a kind on every date. `tests/kit/typical.test.ts` holds the function to its properties. The bad examples in `tests/contract/bad/typical.yaml` hold the check. It belongs to gate 3.
