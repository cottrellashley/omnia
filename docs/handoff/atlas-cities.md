# City districts in the Earth atlas

This guide covers the original close district surveys. [Regional visits](metro-data.md) use a wider, independently loaded set of sources around them. Each original district survey includes a few real blocks. [Regent Street in London](../../content/cosmos/places/cities/london/centre.module.json) has 377 plot rows, left-hand traffic and 113 street segments. [Keizersgracht in Amsterdam](../../content/cosmos/places/cities/amsterdam/centre.module.json) has six water patches. [Ellery Street in Suva](../../content/cosmos/places/cities/suva/centre.module.json) has its own island ground beneath the streets. A district ends at its stated diameter. The rest of the city still depends on other coverage.

The first 100 surveys contain streets and buildings within circles 318 to 800 metres across. Eight coastal ground patches extend up to 1,120 metres across. The outer quarter can blend into the wider globe without reaching those streets or buildings. The gatherer reads adjacent base tiles where necessary and removes mapped water from the added land. Malcolm X Boulevard in New York and the Kennedy Expressway in Chicago sit outside the earlier surveys. Seven archaeological entries take visitors to modern approaches or facilities. A separate point from each linked UNESCO listing locates the site. It can be kilometres from the modern survey. Neither the street shapes nor the dates describe the ancient city.

## What a visit shows

* **Place.** The December 2026 [Overture Maps release](https://docs.overturemaps.org/blog/2026/12/16/release-notes/) supplies the modern footprints, road paths, vegetation and water. Its inputs span different dates. Local ground is level. Eight coastal districts include land polygons clipped from mapped coastlines where the globe alone can miss land. Outside those patches the coarser coastline can still disagree.
* **Appearance.** Each district chooses eight entries from [28 reusable styles](../../content/cosmos/places/cities/district.assets.json). The gatherer prefers available building classes, roof shapes, heights and storey counts. Wall and roof colours, missing details and extra street trees are illustrations. One metre of source error still matters even though the rows store decimetres.
* **Time.** The [shared rule](../../cook/modules/succession.ts) uses the district's start, paving, motor and survey years. These are artistic parameters. All building years in this import are null. The rule assigns stable example construction dates and predecessors, then uses the ordinary ground system. No source update date is interpreted as a construction date. Paving, traffic and earlier buildings illustrate change on a fixed modern street plan. For independently sourced replacements, see the [explicit history format](city-behaviours.md).
* **Movement.** Streets include footways and short segments. Width and direction follow simplified class and access rules. Tunnels, indoor paths and flagged bridges are omitted. Road paths stop before mapped water. This data cannot supply accurate vehicle routing or historical service schedules.

## Add a place

1. Add a row to [the selection table](../../tools/gather/atlas_cities.tsv). Give it a unique folder id, module name, longitude and latitude, a palette, driving side and illustrative years. The optional label overrides the most prominent street name. A separate site needs longitude, latitude and a source link. Use `coast=yes` only where the local land mask is needed. Keep other surveys clear.
2. Run [the gatherer](../../tools/gather/atlas_cities.py) into a scratch folder. Add `--only london` with the intended id to generate one candidate. Check the emitted centre. It may shift to keep the entire patch in one source tile. The radius usually follows the 375th nearby qualifying building. The gatherer reports sparse candidates instead of emitting an empty district.
3. Inspect the map, credits, survey edge, traffic direction, waterways and labels before copying the reviewed folder into `content/cosmos/places/cities`. Compare the shared library independently. Run `npm run atlas` to refresh the directory, then check and cook the world. Test the approach, the landing and twice the arrival width, in both directions through time. A data-only addition uses the existing [district kind](../../cook/modules/kinds/district-3.ts).

A plot is `[style, storeys, year, outline, ...yards]`. A street is `[width, twoWay, path]`. Each outline, yard, path and tree list stores alternating integer offsets east and north in decimetres. The style is a zero-based index. The road flag is 0 or 1. Ground, lawn and water patches are separate lists of single rings. The cook expands the data before delivery. Visitors need no connection to Overture.

## Reproduce the import

Use Python 3.13 from the repository root. The first run retrieves only selected ranges of the [public vector tiles](https://docs.overturemaps.org/examples/overture-tiles/). [The reader](../../tools/gather/atlas_cities_tiles.py) pins a release and three archive ETags. Preserve the range cache for replay. The public archive can expire. A missing archive requires a separately reviewed release update or the original cache.

```sh
python3 -m venv film/atlas-cities/env
film/atlas-cities/env/bin/pip install pmtiles==3.4.1 mapbox-vector-tile==2.2.0 requests==2.32.5 shapely==2.1.2
film/atlas-cities/env/bin/python tools/gather/atlas_cities.py film/atlas-cities film/atlas-cities/review > film/atlas-cities/review.jsonl
film/atlas-cities/env/bin/python tools/gather/atlas_cities.py film/atlas-cities film/atlas-cities/replay --offline > film/atlas-cities/replay.jsonl
diff -qr film/atlas-cities/replay content/cosmos/places/cities
film/atlas-cities/env/bin/python tools/gather/atlas_cities_audit.py content/cosmos/places/cities
npm test -- tests/cook/world-districts.test.ts
node --max-old-space-size=5000 cook/check.ts content/cosmos
```

The [geometry audit](../../tools/gather/atlas_cities_audit.py) checks invalid rings, substantial plot overlaps, paths and trees in water and coverage of buildings, roads and trees on mapped land. The [reader tests](../../tests/cook/world-districts.test.ts) check district identity, separation, styles, evidence, dates, traffic side and coastal layers.

| Initial catalogue | Count |
|---|---:|
| Retained source footprint pieces | 32,294 |
| With a source floor count | 6,400 |
| With floors estimated from height | 2,792 |
| Plot rows after separating overlapping floor plates | 32,304 |
| Resulting rows with a floor count | 9,203 |
| Street segments | 13,558 |
| Mapped trees retained | 8,033 |
| Additional illustrative trees | 15,646 |
| Lawn, water and coastal land rings | 1,119 / 110 / 18 |

Where two footprints overlap by more than 50 square metres or a fifth of the smaller footprint, the estimated taller roof keeps its shape. The lower plate loses the overlap and can split into several pieces. These are drawing records. Counting them cannot establish the number of distinct buildings.

The 100 module files and their shared library total 3,448,955 bytes of source JSON. Compressing each independently with gzip level 9 gives 1,293,563 bytes in the audit environment. Cooked page sizes, network use and frame cost require separate checks.

## Credits and reuse

© OpenStreetMap contributors, Overture Maps Foundation. The derived geographical database in the city folders under `content/cosmos/places/cities` is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each module names the local footprint sources and includes on-picture credit. Coordinates, rings and paths have been selected, clipped, simplified and rearranged. Preserve the credits and access to the derived database when redistributing. See [Overture's contributor and licence list](https://docs.overturemaps.org/attribution/) and [OpenStreetMap attribution](https://www.openstreetmap.org/copyright).

* Building geometry includes OpenStreetMap and [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) under ODbL. The theme also credits the USGS 3D Elevation Program.
* [Google Open Buildings](https://sites.research.google/gr/open-buildings/), Esri Community Maps contributors, [Qian Shi and colleagues' East Asian building data](https://doi.org/10.5281/zenodo.8174931) and work derived from BTN 2024 at [ign.es](https://www.ign.es/) are credited under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
* Contains information from the City of Vancouver, BC, Canada, licensed under the [Open Government Licence – Vancouver](https://opendata.vancouver.ca/pages/licence/).
* Overture's transportation credits include TomTom. Its base theme also credits the Daylight Map Distribution. This import selects mapped land, land use and water, leaving the separate raster land-cover classes unused.
