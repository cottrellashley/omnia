# How much detail can a visitor see anywhere on Earth?

**A ridge should stay in place on the way down.** Its crests and gullies can come into focus as better heights arrive. Knowing the slope still tells us little about which houses stood there in 1850. Check the evidence for each question separately.

## What the Earth has today

A settled picture can mean the detailed tiles failed to arrive. Check which tiles arrived before judging the survey. The globe still has its regional relief. Deep water shows depth in colour. Near the poles, check the source of the heights as well as coverage. A grid of bedrock beneath the ice and a grid of the ice surface can disagree by kilometres.

[The site](../../apps/omnia/world.ts) chooses the height maps for Earth. [The recipes](../../content/cosmos/earth.yaml) name the sources for the view from above.

| What the visitor sees | Where the detail ends |
|---|---|
| Mountains, sea floor and both poles | [NOAA ETOPO 2022](https://doi.org/10.25921/fd45-gt74) supplies the [whole globe](../../tools/earth/world_relief.md). One cell averages 10 arc-minutes, about 18.5 km north to south. A narrow summit can be much higher than its cell. |
| A hillside on the way in | [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) stream into a [bounded set of tiles](../../engine/stages/surface/relief.ts). At level 14 the samples are about 9.6 m apart at the equator. Source surveys can be coarser. [Web Mercator](https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames) ends near 85.05° north and south. |
| Fields, woods, water and streets | [Sentinel-2](https://source.coop/tge-labs/sentinel-2-quarterly-cloudless-mosaics) gives colour. [ESA WorldCover](https://zenodo.org/records/7254221) distinguishes 11 kinds of ground at 10 m. [Omnia's sheets](the-real-earth.md) keep selected details, reaching 10 m around New York. A field's colour alone cannot date a harvest. |
| Houses and earlier streets | [New York](../../content/new-york/sources.yaml) combines mapped footprints with [construction years](https://data.cityofnewyork.us/d/5zhs-2jue) where they match. [Generated towns](typical-towns.md) illustrate places and dates where records run out. A present footprint cannot identify its predecessor. |
| Ancient mountains | The [plate atlas](../../tools/earth/relief_ages.md) carries [PALEOMAP](https://zenodo.org/records/5460860) regional heights on surviving crust at one-degree intervals every five million years back to 540 million years ago. Where the atlas has no estimate the renderer can still draw illustrative relief, including a weakened trace of present-day slopes. Ancient valleys and shorelines need separate evidence. |

## How much to keep

The [modern grid](../../apps/omnia/world-relief.bin) contains 4,665,600 bytes and the [109 ancient grids](../../apps/omnia/relief-ages.bin) together contain 7,063,200. Only two neighbouring ancient grids occupy graphics memory at once.

For scale, suppose we covered 150 million km² uniformly. Dividing area by cell area gives these estimates for one level before compression, indexes, borders or dates. A 100 km square is a useful trial download.

| What to keep | 100 km × 100 km | 150 million km² |
|---|---:|---:|
| Height every 30 m, two bytes | 22 MB | 333 GB |
| Kind of ground every 10 m, four bits | 50 MB | 750 GB |
| Colour every 10 m, three bytes | 300 MB | 4.5 TB |

At an illustrative 16 bytes per building, a billion simple buildings take 16 GB. Complex footprints, roads and dated changes add to that. [The packing trials](how-little-data.md) explore how much the footprints shrink.

## What to try next

1. Cook finer heights onto the six faces of the globe. Try [ArcticDEM](https://www.pgc.umn.edu/data/arcticdem/) and [REMA](https://www.pgc.umn.edu/data/rema/) on polar land and finer ETOPO offshore. Match vertical datums and overlap edges before blending. Treat missing ocean samples as unknown.
2. Add cover classes and [Overture footprints](https://docs.overturemaps.org/guides/buildings/) by region. Keep [source credits and terms](https://docs.overturemaps.org/attribution/) with each pack. Draw the roof on the map and the walls up close from the same dated record. Store changes only where something happened. Let recorded changes override rules.
3. Try a downloadable [regional pack](new-york-pack.md) with the parent maps, shared assets and dates needed to revisit it offline. Disconnect, cross the edge, reverse time and return directly to the same place and date. Compare ridge lines, river mouths and individual roofs.
