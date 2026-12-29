# New York

The map of New York as it stands today. Our own universe takes this folder in: the release of `content/cosmos` names it under `with`.

| File | What it holds |
|---|---|
| `town.yaml` | The town, and the brick at which the way down ends |
| `places.yaml` | 25 quarters and 28 landmarks by name, so that a visitor can find them and fly there |
| `ground.json` | A square of ground 13 km wide, from the harbour to the middle of Manhattan: its heights, 16 layers from water to bridges, 125,644 buildings and 108,976 trees, and the rules by which cars, boats, lamps and people lie along its streets and shores. In wide pictures a whole block stands for its houses. A program wrote it |
| `bridges.yaml` | The Brooklyn, Manhattan, Williamsburg and Queensboro bridges: where their decks run and how high, and what holds them. Written by hand |
| `sources.yaml` | Where all of it is known from, its terms, and the credit that is owed |
| `before/land.json` | The ground of the same place before there was a town, from 11,400 BC to the summer of 1624, 40 km wide: its heights, the sea as it fills the harbour in 15 steps, marshes, clearings and woods. A program wrote it |
| `before/ice.json` | The same place before that, from 24,500 BC on, 40 km wide: the edge of the ice where it reached furthest, four steps of its way back, and the lake behind the ridge of stones that it left. A program wrote it |
| `before/moments.yaml` | What happened there before the town, by name: the ice, the great flood, and the first people |
| `before/sources.yaml` | Where all of that is known from |
| `town.pack` | Where the packs lie that hold the whole city, for the page to show in the place of `ground.json` ([D-0157](../../docs/decisions/0157-a-whole-city-comes-in-a-pack.md)) |

## Whose it is

**`ground.json` is free for anyone to take, under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** It is made from Overture Maps, and so from the work of OpenStreetMap contributors, Microsoft and others, who ask for exactly that. Whoever uses it names them, with "© OpenStreetMap contributors, Overture Maps Foundation". Whoever publishes a data base made from it offers that under the same licence.

This holds for the map alone, for `bridges.yaml`, whose places were measured on it, and for `before/land.json` and `before/ice.json`, whose shores of 1624 come from it. Neither the engine nor any other recipe is made from it, and no licence has been chosen for those.

The heights of the ground are from the U.S. Geological Survey, which measured the bare ground under the towers. The colours are from Copernicus Sentinel-2, and the trees from the canopy heights of Meta and the World Resources Institute. The sizes of the four great bridges are from Wikipedia. [sources.yaml](sources.yaml) has the terms of each.

## What is known, and what is made up

The outline of each building is on the map, and so are 91 heights in 100. A rule gives the other heights, and the roofs, the colours of the walls, the windows and the bricks. The map tells the parts of the famous towers too, and a rule fits those to the outlines. The spans, the towers and the height of a great bridge over the water are known, and how its deck rises toward them was worked out. [D-0171](../../docs/decisions/0171-what-todays-earth-is-made-from.md) says which rule stands in for which fact. A landmark lies where the map has it. A quarter is a circle by eye, because nobody has drawn its border here, and its record says so. Each tree stands where a crown was seen from above. The cars, the boats and the people are made up. Before 1624 the floor of the harbour and the height of the sea are known. Where a wood ends, where a clearing lies and where a tree stands is made up, after what pollen and a study of the island in 1609 tell of the whole. How far the ice reached, when it came and went, and how high the lake behind its ridge stood are known from what they left behind. How high the ice stood follows from how steep the edge of any great sheet of ice is. Its cracks, the streaks on it and the rivers before it are made up.

## How to make it again

[CONTRIBUTING.md](../../CONTRIBUTING.md#a-real-place-out-of-open-map-data) says how `tools/gather` turns raw map data into `ground.json`, and a survey into the heights of its ground. The raw data stay out of the repository. Look at the whole way down before you commit a new file, because each one stays in the history for good.

`tests/content/new-york.test.ts` holds the brick against its wall. If a new map moves that wall, give the brick a new place in `town.yaml`. `tests/content/places.test.ts` holds each landmark against its building, and tells of one that a flight would not show whole. No place gives a height, because each stands on the ground that is there ([D-0214](../../docs/decisions/0214-what-stands-on-a-ground-needs-no-height.md)).
