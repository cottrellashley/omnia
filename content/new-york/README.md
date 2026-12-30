# New York

The map of New York as it stands today. Our own universe takes this folder in: the release of `content/cosmos` names it under `with`.

| File | What it holds |
|---|---|
| `town.yaml` | The town, and the brick at which the way down ends |
| `places.yaml` | 25 quarters and 28 landmarks by name, so that a visitor can find them and fly there |
| `ground.json` | A square of ground 13 km wide, from the harbour to the middle of Manhattan: its heights, 16 layers from water to bridges, 125,644 buildings and 108,976 trees, and the rules by which cars, boats, lamps and people lie along its streets and shores. In wide pictures a whole block stands for its houses. A program wrote it |
| `bridges.yaml` | The Brooklyn, Manhattan, Williamsburg and Queensboro bridges: where their decks run and how high, and what holds them. Written by hand |
| `statue.yaml` | The Statue of Liberty, with her pedestal and Fort Wood. Written by hand |
| `landmarks.yaml` | 14 landmarks with the walls, the roofs and the spires that they really have, from Trinity Church to the Intrepid at her pier. Written by hand. What `ground.json` has in their places gives way ([D-0225](../../docs/decisions/0225-a-landmark-is-built-of-solids.md)) |
| `sources.yaml` | Where all of it is known from, its terms, and the credit that is owed |
| `before/land.json` | The ground of the same place before there was a town, from 11,400 BC to the summer of 1624, 40 km wide: its heights, the sea as it fills the harbour in 15 steps, marshes, clearings and woods. A program wrote it |
| `before/ice.json` | The same place before that, from 24,500 BC on, 40 km wide: the edge of the ice where it reached furthest, four steps of its way back, and the lake behind the ridge of stones that it left. A program wrote it |
| `before/moments.yaml` | What happened there before the town, by name: the ice, the great flood, and the first people |
| `before/sources.yaml` | Where all of that is known from |
| `town.pack` | Where the packs lie that hold the whole city, for the page to show in the place of `ground.json` ([D-0157](../../docs/decisions/0157-a-whole-city-comes-in-a-pack.md)) |

## What changes with time

The snapshot covers a 13 km diameter area. `ground.json.dates` supplies a chronology for that exact survey. The preparation step joined [NYC Building Footprints](https://data.cityofnewyork.us/City-Government/Building-Footprints/5zhs-2jue/about_data) by overlap and checked approximate height. Of 125,644 surveyed solids, 76,900 keep a positive matched year after support checks. A solid may be one part of a building. A negative entry stores an inferred year or a supporting part's date. There are 53,923 illustrative earlier structures. They reuse the lots of the later ones. An observed building takes precedence over inferred water on its own plot. Some street edges can still cross the approximate shoreline. These counts are inputs before landmark replacement, culling and deck cuts.

Starts for quarters and the phases of early ground, paving, wharves, traffic and the street network are illustrative. Early fields and forest recede district by district. The changing coast follows the [city archive](../../docs/handoff/lab/city/new-york.json), whose street references and boxes need approximate outlines. Modern bridges use [NYC DOT dates](https://www.nyc.gov/html/dot/html/infrastructure/bridges.shtml). Landmark years are approximate, including the [Empire State Building](https://www.esbnyc.com/about/history) and [One World Trade Center](https://wtc.com/work-place/1wtc/). The original towers use the archive's plans, [first occupancy months](https://collection.911memorial.org/Detail/objects/121912/rel/1) and [loss times](https://www.911memorial.org/plan-your-own-911-anniversary-observance) in UTC. The beginning of the occupancy month is a convention. Their blocks are simplified and earlier tenants of other buildings are generally unknown.

The cook verifies the SHA-256 of the input, expands signed little-endian 16-bit columns to dated recipes, then applies the same validation as for hand-authored records. A ground from a replacement pack brings its own dates. No survey match, networking or historical replay runs in the browser. The century-by-century skyline is a reconstruction. A construction year does not date every wall or the precise day of construction.

To regenerate, run Python with NumPy, SciPy and Shapely 2 from the root. Supply a scratch folder for the source cache. The upstream survey changes over time. Keep the original cached batches to reproduce the same join. The same ODbL terms as the ground apply to the derived map.

```sh
python tools/gather/footprint_years.py film/input docs/handoff/lab/city/new-york.json
npm run check -- content/cosmos
```

## Whose it is

**`ground.json` is free for anyone to take, under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** It is made from Overture Maps, and so from the work of OpenStreetMap contributors, Microsoft and others, who ask for exactly that. Whoever uses it names them, with "© OpenStreetMap contributors, Overture Maps Foundation". Whoever publishes a data base made from it offers that under the same licence.

This holds for the map alone, for `bridges.yaml`, `statue.yaml` and `landmarks.yaml`, whose places were measured on it, and for `before/land.json` and `before/ice.json`, whose shores of 1624 come from it. Neither the engine nor any other recipe is made from it, and no licence has been chosen for those.

The heights of the ground are from the U.S. Geological Survey, which measured the bare ground under the towers. The colours are from Copernicus Sentinel-2, and the trees from the canopy heights of Meta and the World Resources Institute. The sizes of the four great bridges are from Wikipedia, and those of the landmarks from the pages named below. [sources.yaml](sources.yaml) has the terms of each.

## What is known, and what is made up

The outline of each building is on the map, and so are 91 heights in 100. A rule gives the other heights, and the roofs, the colours of the walls, the windows and the bricks. The map tells the parts of the famous towers too, and a rule fits those to the outlines. The spans, the towers and the height of a great bridge over the water are known, and how its deck rises toward them was worked out. [D-0171](../../docs/decisions/0171-what-todays-earth-is-made-from.md) says which rule stands in for which fact. A landmark lies where the map has it. A quarter is a circle by eye, because nobody has drawn its border here, and its record says so. Each tree stands where a crown was seen from above. The cars, the boats and the people are made up. Before 1624 the floor of the harbour and the height of the sea are known. Where a wood ends, where a clearing lies and where a tree stands is made up, after what pollen and a study of the island in 1609 tell of the whole. How far the ice reached, when it came and went, and how high the lake behind its ridge stood are known from what they left behind. How high the ice stood follows from how steep the edge of any great sheet of ice is. The streaks on it and the rivers before it are made up, and its cracks come by rule with the look of ice.

## Where the facts of the landmarks were read

The outlines of the pieces come from the map, and so do most of their heights. What follows was read elsewhere. Only sizes, stone and metal were taken, and no text or picture.

| Landmark | What was read | Where |
|---|---|---|
| The Statue of Liberty | Her sizes from heel to torch, and that she is copper | [National Park Service](https://www.nps.gov/stli/historyculture/statue-statistics.htm) |
| Her pedestal and Fort Wood | Its height and its two widths, its loggias, its granite, and the star of the fort | [Landmarks Preservation Commission](https://s-media.nyc.gov/agencies/lpc/lp/0931.pdf) and [a page of measures](https://www.waymarking.com/waymarks/WMBJKW_Statue_of_Liberty_Pedestal_New_York_City_NY_USA) |
| The Empire State Building | Limestone, the parts of its mast, and its aerial | [Landmarks Preservation Commission](https://s-media.nyc.gov/agencies/lpc/lp/2000.pdf) |
| The Chrysler Building | Its height, and a needle of 185 feet | [Landmarks Preservation Commission](https://s-media.nyc.gov/agencies/lpc/lp/0996.pdf) |
| One World Trade Center | 541.3 m | [The Skyscraper Center](https://www.skyscrapercenter.com/building/one-world-trade-center/98) |
| The Woolworth Building | 792 feet, cream terracotta and copper | [Landmarks Preservation Commission](https://s-media.nyc.gov/agencies/lpc/lp/1273.pdf) |
| The Flatiron Building | 93.6 m, and its cornice | [Wikipedia](https://en.wikipedia.org/wiki/Flatiron_Building) |
| Washington Square Arch | 77 feet, its opening, and its marble | [Wikipedia](https://en.wikipedia.org/wiki/Washington_Square_Arch) |
| Trinity Church | A spire of 281 feet, and brown sandstone | [Trinity Church](https://trinitychurchnyc.org/stories-news/tallest-building-new-york-city) and [National Park Service](https://npgallery.nps.gov/NRHP/GetAsset/NHLS/76001252_text) |
| 432 Park Avenue | 425.7 m, and windows of 10 by 10 feet in white concrete | [The Skyscraper Museum](https://skyscraper.org/supertall/building/432-park-avenue/) |
| The United Nations | Ends of marble, and sides of green glass | [United Nations](https://www.un.org/sites/un2.un.org/files/headquarters.pdf) |
| Brooklyn Borough Hall | Marble, and its cupola | [Wikipedia](https://en.wikipedia.org/wiki/Brooklyn_Borough_Hall) |
| The hall on the Intrepid | Its cloth | [Intrepid Museum](https://www.intrepidmuseum.org/Space_Shuttle_Pavilion) |

The figure of the Statue, the steps of the arch and the shades of all stone are by eye. City Hall, Grand Central Terminal and Madison Square Garden have only their colours and their roofs from here, and those are by eye too.

## How to make it again

[CONTRIBUTING.md](../../CONTRIBUTING.md#a-real-place-out-of-open-map-data) says how `tools/gather` turns raw map data into `ground.json`, and a survey into the heights of its ground. The raw data stay out of the repository. Look at the whole way down before you commit a new file, because each one stays in the history for good.

`tests/content/new-york.test.ts` holds the brick against its wall. If a new map moves that wall, give the brick a new place in `town.yaml`. `tests/content/landmarks.test.ts` holds the landmarks that were written by hand against their known heights. If a new map moves one of them, its line under `clears` no longer fits, and two buildings stand in one place. `tests/content/places.test.ts` holds each landmark against its building, and tells of one that a flight would not show whole. No place gives a height, because each stands on the ground that is there ([D-0214](../../docs/decisions/0214-what-stands-on-a-ground-needs-no-height.md)).

The two reflecting pools in the water layer take the opening year from the [National September 11 Memorial & Museum](https://www.911memorial.org/sites/default/files/inline-files/911%20Memorial%20%26%20Museum%20Institutional%20Backgrounder.pdf#page=6). The [preparation script](../../tools/gather/footprint_years.py) matches each by survey position. The year is a coarse observation. It does not describe the construction site or the day the water first ran.
