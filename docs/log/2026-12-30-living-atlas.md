# A hundred districts and a hundred natural events

30 December 2026 · [R107](../requirements.md) · [Contributor guide](../handoff/living-atlas.md)

The [city experiment](../handoff/city-behaviours.md) now has a supplier of real street and footprint geometry. Each modern district installs separately. The earlier city and region experiments remain useful for checking controlled changes and discovery costs. A [second collection](../handoff/atlas-events.md) uses the same engine clock for natural events. Visitors can start at either collection and return to the ordinary controls.

Review uncovered coastal ground missing at eight sites, illustrations disappearing over raised terrain, a clock continuing after manual input, a minute lost on an exact endpoint and a build failure while serialising the incremental cache. Local land polygons extending beyond the occupied area, a reference projection, interruption and exact endpoint handling, and streamed records address those failures. The [decision](../decisions/0297-living-atlas.md) records the boundaries.

[Measurements](../measurements/README.md) describe source size. Global city coverage, complete historic surveys, physical interaction of event graphics with terrain and measured performance on the two laptops remain open.

## A city is a region

After the first review, [R108](../requirements.md) changed the acceptance criterion. The atlas now has regional ground and settlement data, a worker for map geometry, temporal fields shared between the ground and buildings and four sets of city stories. London has a late Victorian building survey, dated crossings and an illustrated Roman settlement. Rome has a reusable arena model. A change of resolution can retain a previous loaded page until its replacements are available. High time rates blend out unresolvable day and night flicker. Selecting a natural event avoids creating an unnecessary GPU context.

The [data guide](../handoff/metro-data.md), [evidence guide](../handoff/metro-epochs.md), [London guide](../handoff/london-history.md) and [measurements](../measurements/README.md) distinguish the local installation from the hosted app and estimates from observations. City-wide historical surveys, integrating regional geometry into native picking and production data hosting remain open.

Reviewing deep links revealed that a frame predating a camera command could erase the selected story and citation. Hold the selection until the requested date arrives or the user takes control. The [browser regression](../../tests/omnia/living-atlas.chip.test.ts) sends a delayed frame and verifies that a subsequent intentional time change still dismisses the story. The [expanded coverage check](../../tools/atlas/metro-coverage.ts) includes the timeline and dated visits.

A dense historical view could exceed the cache target with visible geometry alone. Quantise vertices in the worker after meshing and before transfer to WebGL. The [measurements](../measurements/README.md) separate resident geographic buffers from total process memory.
