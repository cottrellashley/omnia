# Growing the world one place at a time

The fourth author should describe one local change, with no code for the camera, graphics or storage. Test every reusable rule in a second place before expanding the data collection. This is [R106](../requirements.md). See the [authoring format](world-modules.md), [district rules](city-behaviours.md) and [results](../measurements/README.md#testing-regional-discovery).

## Three responsibilities

| Who changes something | What they supply | Example |
|---|---|---|
| An author | A folder containing records, identities, dates, evidence and references to named assets | [One district and event](../../tests/cook/fourth/harbour/centre.module.json) |
| A behaviour author | A versioned, reviewed rule reused by multiple places | [Explicit plot histories](../../cook/modules/kinds/district-2.ts) and [street activity](../../cook/modules/streets.ts) |
| An engine contributor | A general mechanism for time, spatial queries, streaming, work budgets, drawing or recovery | [The existing planner](../../engine/brain/plan.ts) and [the experimental query](../../tests/cook/regions/selection.ts) |

A module can use several rules. A rule can emit several ordinary records. Today the new rules expand at build time. The normal engine evaluates the records at the requested time. This does not install unreviewed scripts, make a running browser load new shaders or assign one clock per place. Keep the boundary even when the source folder changes.

For example, a storm author could describe the observed track, interval and uncertainty. A shared weather rule could derive an illustrative frequency of flashes, seeded by the event identity and absolute time. Integrating transient light sources, particles and delayed sound would be engine work where those primitives are missing. No weather simulation is installed by this experiment.

## Repeat the fourth contribution

The three starting folders share [one asset dictionary](../../tests/cook/cities/houses.assets.json). The fourth harbour folder adds a bounded survey and an event. Include both collections in a single recipe tree so the dictionary is resolved once. Install and remove by adding or removing the folder, then rebuild. Keep the teaching world separate from Earth. The [fourth-city test](../../tests/cook/fourth-city.test.ts) uses the public reading, cooking and planning paths. It checks the surface beneath the chosen point, the vacancy between buildings, dated traffic, the other districts, the search result and the bytes after uninstall.

Do these checks for natural events as well. Start with two retreating fronts, then two floods on different calendars. Keep measurements distinct from generated detail. An observed boundary does not establish depth, flow velocity or thickness. Register when the underlying material changes. If a new shoreline passes through a road, decide which part is elevated or submerged before generating people and traffic.

## What one release would still need

The [index prototype](../../tests/cook/regions/pack.ts) runs in the test harness. It can reject whole areas before reading their children. Its inputs are stationary ground leaves. The reader retains dated occupancy separately from timeless heading influence. It never claims an area is empty while any required page is missing. Continuity for moving carriers, adjoining dated relief and selected objects still belongs to the original path.

A production switch would need all of the following.

1. Replace both the repeated body heading array and the global enumeration of district children. Preserve explicit identity lookup, the ranked global fallback, kept and selected routes, labels, illumination, travel prediction and hints. A query for markers in orbit needs a different summary from a query for building ownership at the ground.
2. Supply a conservative visible footprint accounting for tilt, relief, aspect ratio and optical margins. Do not copy the teaching replay's fixed multiple into the renderer. Keep region ownership over the date interval even when pages are missing. Cache completions must never move the current camera.
3. Give the directory a checked representation, revision tracking and a proof of membership, maximum size and request depth. Bound the working set for the current and anticipated views together. A world-spanning query must not pin every regional page. Isolate edits so correcting a single survey does not reorder a continent.
4. Persist source identity through parcel corrections, splits and mergers. Same-footprint rejection catches exact duplicate exteriors within a survey. It does not settle partial overlaps between regions. The motor rule uses the nominal width of the shared vehicle. It cannot guarantee clearance around a turn.
5. Compare globe, region and street views across neighbouring dense surveys with water, a slope, disputed coverage and independent dates. Replay jumps, reversals, withheld detail, eviction and recovery with an unmoved camera. Verify GPU frames and measured load on the target machines before making performance claims.
