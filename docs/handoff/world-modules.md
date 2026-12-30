# Give one place a history

**Pick a place, a period and one visible change.** A contributor can own a district, a glacier or a set of events without taking responsibility for every other place on the planet. The engine still owns the clock, camera, tile selection, styling, occlusion and motion. [D-0294](../decisions/0294-world-modules.md) records the boundary.

For a street with no cars, a demolished building, or a district that ends, use [the second district format](city-behaviours.md). Both district formats use the same ground, styles and street rules. The three small city folders there belong to the tests.

## Try the examples

Search Omnia for **Chicago Loop**, **Wicker Park**, **Muir Glacier** or **Lake Bonneville**. For the districts compare the same street in 1880, 1950 and 2026. For the glacier watch the bend near 58.99° N, 136.136° W between 1903 and 1965. In the Great Basin compare model years −22450, −16050 and −14700. Go to a date first, then zoom in. Try it again in the opposite order.

| Authoring unit | What is anchored | What the rules supply |
|---|---|---|
| [The Loop](../../content/cosmos/districts/chicago-loop.module.json) and [Wicker Park](../../content/cosmos/districts/chicago-wicker-park.module.json) | Selected 2015 outlines, streets, some years and storey counts from the [City of Chicago](https://github.com/Chicago/osd-building-footprints) | Styles from [one palette](../../content/cosmos/districts/chicago.assets.json), inferred heights, illustrative earlier buildings, trees and street activity |
| [Muir Inlet](../../content/cosmos/regions/muir-inlet.module.json) | Selected [USGS front positions](https://doi.org/10.5066/P9WDA76U), historical context and the channel | Matching points on modelled banks and the changing ice tongue, a revealed water surface and a searchable retreat |
| [Lake Bonneville](../../content/cosmos/regions/lake-bonneville.module.json) | Stages after the [Utah Geological Survey](https://geology.utah.gov/docs/pdf/pi-39.pdf) and elevations from terrain tiles | Approximate basin outlines, a dated outburst and intermediate shorelines |

These are limited reconstructions. Modern terrain is an imperfect guide to old water. The ice is a change in extent, without a solver for its thickness or its flow. Today's surviving footprints cannot tell us what every vanished building looked like. The city sample holds its last observation forward. It is not a live feed. The [Chicago](../../tools/gather/chicago.py), [inlet](../../tools/earth/muir_inlet.py) and [basin](../../tools/earth/lake_bonneville.py) extraction scripts explain the source inputs, transforms and dependencies. Routine builds need none of those Python packages.

## Add data

Save a file named [like the Muir example](../../content/cosmos/regions/muir-inlet.module.json), with the two suffixes module and json anywhere in the release folder. No list of cities or imports to edit. This synthetic example is for a temporary copy of `tests/worlds/one`.

```json
{
  "module": "example-basin", "version": 1, "of": "block:one/home",
  "sources": [{"key":"field","title":"Teaching example","credit":"Example","licence":"Invented for testing"}],
  "parts": [
    {
      "key":"water", "use":"shapes/1", "evidence":{"field":"example"},
      "data":{
        "name":"Inner lake", "look":"inland water", "material":"water", "surface":"sea", "detail":2000,
        "frames":[
          [1870, [[12,30],[13,30],[13,31],[12,31]]],
          [1910, [[12,30],[12.5,30],[12.5,31],[12,31]]]
        ]
      }
    },
    {
      "key":"history", "use":"events/1", "evidence":{"field":"example"},
      "data":[{"key":"retreat","name":"The shore retreats","start":1870,"end":1910,
               "ground":[12.5,30.5],"width":180000,"rank":25}]
    }
  ]
}
```

Run `npm run check -- path/to/world`, then `npm run cook -- path/to/world`. For the real site use `npm run build` and `npm run visit`. Check both ends, intermediate dates, reverse motion, an oblique boundary, a distant control place and a missing detail page. Remove the module and rebuild to remove the contribution. A malformed contribution fails the build with its path. Fix it before publishing.

- **Identity.** Keep the module, part and event keys stable. Lowercase ASCII letters, digits and internal hyphens are accepted. Reordering files does not rename a happening. The example creates `block:example-basin/history/retreat`. Keep source keys separate. Give a source title, licence and credit. Use `worked out` or `example` for reconstructions. An editor must still check rights and evidence.
- **Shapes.** One open list of distinct consecutive longitude, latitude pairs per year, same vertex correspondence and winding. The first year begins coverage. The last key holds unless an exclusive later `end` is given. Shrink the residual before ending it. Separate births, splits and mergers into separate lifetimes. A change of topology cannot be fixed by interpolating unrelated corners. Use the same physical `surface` for the map and local ground. Valid choices are in [typical ground](../../contract/typical.ts). A layer without one is only visual, except for the defaults for `ice` and `sea`. Physical maps take precedence over broad background materials. Within that group they stack in map name order. Put water below ice. Do not assume an overlay changes the relief itself.
- **Events.** A record without an end is a moment. A search width is valid on fixed ground. The event gets a name and a time entry, while the physical changes are described separately. The same page and control API can link to them. A sequence of camera moves belongs to a visitor script.
- **Districts.** Supply a complete local patch with `centre`, diameter `across` and local `elevation` in metres, boundary dates `start`, `paved`, `motors`, `survey`, and a list of styles. An optional `arrival` in metres frames a first visit within the patch, without changing its extent. Plots are `[styleIndex, storeysOrNull, yearOrNull, outline, ...yards]`. Streets are `[widthInDecimetres, twoWayFlag, path]`. Rings, paths and trees use flat east, north pairs of integer decimetres relative to the centre. Null means unknown. Keep the first style suitable for predecessors. The same footprints serve high and low views. A sparse landmark does not warrant a whole survey disk. Retain the base town, or extend an existing survey with a [more ground](../../contract/more-ground.ts) recipe instead.
- **Assets.** Use inline styles or reference names such as `chicago/row`. An [asset dictionary](../../content/cosmos/districts/chicago.assets.json) holds `{"assets":"chicago","version":1,"entries":{"row":{...}}}`. In a release tree all libraries are collected before resolving parts, even when the files sort later. A separate shared release folder resolves its own libraries. A reference is a dictionary key, never a path or URL. The cook checks the resolved style against the building contract. Each plot still stores a small palette index.

## Add code once

1. When no existing kind expresses a rule, write one file under the kinds directory beside [the district rule](../../cook/modules/kinds/district-1.ts), using the same name and version pattern. Export a [Kind](../../cook/modules/kind.ts) as default. Validate fields and units, call `id(local)` for stable identities, preserve evidence and return ordinary recipe records. Keep results independent of the system clock, prior frames, folder order and network. Retain version 1 for existing work when shipping incompatible behaviour in version 2.
2. For a new reusable surface, put a WGSL file beside [valley ice](../../kit/looks/valley-ice.wgsl). The first line declares `// Surface module 0.82 0.93 1` with three distant colour components. For example, [inland water](../../kit/looks/inland-water.wgsl) defines `fn inland_water(spot: Spot) -> Skin` and exposes `inland water`. Filter fine detail by the pixel footprint. New shaders run as reviewed kit code. Avoid one shader per asset or region.
3. Run `npm run modules`. Commit new code, tests and generated indexes together. No hand edits to the dispatcher. Run `npm run verify`. A new primitive or new persistent state still requires a contract and an engine change. Do not turn layout files into a script interpreter.

## Scaling out

Separate the feature people publish from the pages a visitor needs. [Epic's Game Features](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-features-and-modular-gameplay-in-unreal-engine) illustrate the distinction between registering data and adding capabilities. [World Partition](https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine) and [OGC 3D Tiles](https://www.ogc.org/standards/3dtiles/) motivate spatial selection and hierarchical detail. Omnia keeps its own dated pages, contract and renderer. Do not run a separate simulation or make a separate globe texture per city.

**Scale at three rates.** At planetary scale keep compact fields of ice, humidity, land use, settlement and season. At regional scale add dated drainage, transport, coast and land-use networks. At street scale enrich parcels, species, materials and motion only when visible. Pick the rule from the active period and evidence first, then choose the cheapest depiction that resolves on the screen at the current playback rate. Traffic, wind and waves are repeatable visual motion. They are not evidence of a specific vehicle or gust.

**Before a bulk import**, build an offline join table with stable source IDs and explicit supersession, split and merge records. [Overture GERS](https://docs.overturemaps.org/gers/) is a useful model for separating source matching from display geometry. The current compact plot rows use position for seeding and lack this cross-release identity. Keep the join table offline. Cut contiguous surveys into owned patches with a shared boundary strip and test both sides at multiple dates. Give ownership to a dated field or parcel. An isolated building must never silence all generated streets in its district.

**Publish in spatial and temporal groups.** Use the same dated outlines to derive distant coverage and close boundaries. Schedules that genuinely agree can be cooked together today. Independently sampled calendars, overlapping boundaries and conflicting accounts cannot be forced into one batch. The next scaling step is a hierarchy of local indexes with shared coarse summaries and range-addressed page bundles. Build only changed groups, verify their dependencies, then atomically publish a small root pointing to immutable pages. Keep a prior complete parent available while details arrive. The [cost experiment](../measurements/README.md#module-scale) shows why. Shared metadata and file count grow even where the visible page count stays flat. This release still does a full publication cook. Do not extrapolate from the small synthetic districts to 500 Manhattan surveys.

**Scale discovery as well as drawing.** Search can reach a located event outside the 128 highest-ranked global time entries, with its own arrival width and date uncertainty. Automatic captions and ruler marks still work from that first page. A local filter can discard remote events but cannot recover an omitted event. For a dense atlas, add a geographic and time-range index. Merge its results with the global entries by stable ID, keep long-running intervals that began before the window, and invalidate stale results on a pan or rewind. Test the lowest-ranked of 500 events both by search and by moving to the place without searching.

## Next test before importing a whole country

Start with two adjoining dense districts that cross water and a slope. Give a river and some ice different observation calendars. Hold a distant place fixed as a control. Check that a new observation replaces only the property it measures, and only for its declared interval. The [process records](../../contract/processes.ts) can express different evidence for the height, use and extent of a feature. Connect the offline join table to those records. A geometry correction must leave unrelated dates and styles alone. Set explicit precedence before accepting overlapping contributions. Do not use the spelling of a name as a scientific tiebreaker.

Try direct arrival, travel from orbit, playback in both directions, adversarial zoom order and a cold cache that goes offline. Check both sides of each seam and the material under the pointer at the dates of observations and between them. Count requests, compressed transfers, resident pages, the slowest 5% of frames and the wait until a missing page recovers with a stationary camera. Repeat at ten diverse locations before accepting a hundred, then at a hundred before attempting five hundred. Use production-sized districts in that test.
