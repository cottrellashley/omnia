# New York

The map of New York as it stands today. Our own universe takes this folder in: the release of `content/cosmos` names it under `with`.

| File | What it holds |
|---|---|
| `town.yaml` | The town, and the brick at which the way down ends |
| `ground.json` | A square of ground 13 km wide, from the harbour to the middle of Manhattan: its heights, 16 layers from water to bridges, 125,710 buildings and 108,976 trees, and the rules by which cars, boats, lamps and people lie along its streets and shores. In wide pictures a whole block stands for its houses. A program wrote it |
| `bridges.yaml` | The Brooklyn, Manhattan, Williamsburg and Queensboro bridges: where their decks run and how high, and what holds them. Written by hand |
| `sources.yaml` | Where all of it is known from, its terms, and the credit that is owed |
| `town.pack` | Where the packs lie that hold the whole city, for the page to show in the place of `ground.json` ([D-0157](../../docs/decisions/0157-a-whole-city-comes-in-a-pack.md)) |

## Whose it is

**`ground.json` is free for anyone to take, under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** It is made from Overture Maps, and so from the work of OpenStreetMap contributors, Microsoft and others, who ask for exactly that. Whoever uses it names them, with "© OpenStreetMap contributors, Overture Maps Foundation". Whoever publishes a data base made from it offers that under the same licence.

This holds for the map alone, and for `bridges.yaml`, whose places were measured on it. Neither the engine nor any other recipe is made from it, and no licence has been chosen for those.

The heights of the ground are from the U.S. Geological Survey, which measured the bare ground under the towers. The colours are from Copernicus Sentinel-2, and the trees from the canopy heights of Meta and the World Resources Institute. The sizes of the four great bridges are from Wikipedia. [sources.yaml](sources.yaml) has the terms of each.

## What is known, and what is made up

The outline of each building is on the map, and so are 91 heights in 100. The spans, the towers and the height of a great bridge over the water are known, and how its deck rises toward them was worked out. A rule gives the other heights, and the roofs, the colours of the walls, the windows and the bricks. [D-0171](../../docs/decisions/0171-what-todays-earth-is-made-from.md) says which rule stands in for which fact. Each tree stands where a crown was seen from above. The cars, the boats and the people are made up.

## How to make it again

[CONTRIBUTING.md](../../CONTRIBUTING.md#a-real-place-out-of-open-map-data) says how `tools/gather` turns raw map data into `ground.json`, and a survey into the heights of its ground. The raw data stay out of the repository. Look at the whole way down before you commit a new file, because each one stays in the history for good.

`tests/content/new-york.test.ts` holds the brick against its wall. If a new map moves that wall, give the brick a new place in `town.yaml`.
