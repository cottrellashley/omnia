# D-0251: Old land has the colours of its climate

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that brings all times into Omnia
- Raised by: the owner, who wants to scroll back to an old Earth and zoom in on its sand, ice, stone or sea (R64). Until now a pattern over the latitudes said where an old land is yellow and where it is green. The ground close by follows the climate ([D-0241](0241-typical-ground-for-a-whole-globe.md)), so whoever came down on yellow land could land in a wood

## Decision

**1. The looks of land read the climate of their place and date.** These are `land`, `mild land` and `bare land`, wherever the globe under them has a climate ([D-0250](0250-the-climate-has-a-page.md)). The numbers are the same that choose the ground close by.

**2. Three things follow from them.**

| What | From what |
|---|---|
| How green the land is, from sand over dry grass to forest | How much rain falls, against what the warmth dries up again. That is the rule by which Köppen tells dry lands from others |
| Where no tree stands, and where snow lies all year | How warm the warmest month is, and how high the ground |
| Whether its woods are the dark ones of the far north | How cold the coldest month is |

**3. The pattern that was there stays on top.** Hills, valleys and ridges bend the edges, so that nobody sees the cells of the climate, which are 5 degrees wide.

**4. Where no climate is known, the land stays as it was.** That holds for a globe without one, and for the moment until the page of the climate has come. What comes late comes out softly.

**5. A picture of the ground is not touched.** The Earth of today and of the last 2.6 million years has true colours of its own.

**6. The climate itself was mended.** The model of the past has snow near the poles in ages in which woods grew there, and it knows other plates than ours. [The page of the tool](../../tools/climate/README.md) names what was found, and the top of `tools/climate/climate.py` says how each map is made. Lands of more than 540 million years ago have the usual climate of land at their latitude. That is an example, and the recipe says so.

## Why

- Now one thing tells both. A land that is yellow from space is sand close by, and it stays that while its plate carries it.
- The old Earth is worth looking at. At 310 million years ago a green belt of coal swamps lies round the equator, with red deserts on both sides. At 90 million years ago woods cover Antarctica.
- A pixel of land asks for two more readings of a small picture, of 72 by 36 pixels. No laptop has timed that.

## What it gives up

- The seasons do not colour old land yet. Winter lays no snow on it.
- Ground is dry or wet by the year. A land with one wet season looks as one with even rain does.
- Mountains are still made by a pattern, and not where they stood.

## What it changes

`kit/looks/land.wgsl`, `kit/looks/looks.ts`, `kit/shaders/climate.wgsl`, `engine/stages/surface` and `engine/brain/climate.ts`. `tools/climate/climate.py` and `content/cosmos/climate.json`. [The look](../look.md), "In space".

## How it is tested

`tests/brain/climate.test.ts` holds when the climate is asked for, and what a plan says of it. `tests/kit/climate.chip.test.ts` holds the climate that the chip reads against the one that the brain reads, at places all over a globe. `tests/content/typical-ground.test.ts` holds the climates against what was found in old lands. It belongs to gates 3 and 23.
