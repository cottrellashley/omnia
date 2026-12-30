# Living Atlas

From Omnia choose **Atlas**. Pick **Cities**, search for Amsterdam and press Play. Drag the time control in either direction. Try **Natural events** and look up Freddy. The same clock now travels weeks instead of centuries. Pan to take the camera back and pause the trip. Open **Evidence and sources** before interpreting either visit.

An address ending in `/omnia/?atlas=london`, `?atlas=cyclone-freddy`, `?atlas=columbia-glacier-retreat` or `?atlas=tohoku-tsunami` opens a visit. A saved view can include its own date and camera. The saved view wins. The toggle controls event artwork. Surveyed streets and plots are part of Earth and remain there with the panel closed.

## Where a contribution belongs

1. **A place** supplies data. Follow [the city guide](atlas-cities.md) and use [London](../../content/cosmos/places/cities/london/centre.module.json) as an example. Put one `district/3` part in `centre.module.json` inside its own folder under `content/cosmos/places/cities`. Supply sources, location, scale, survey date, local coordinates, styles, plots and street lines. Water, land and green polygons can refine the ground. Check both the edge and centre of a district. An optional entry in [the gathering list](../../tools/gather/atlas_cities.tsv) identifies a separate archaeological site.
2. **A process** interprets data. [Succession](../../cook/modules/succession.ts) turns district observations into dated changes using shared rules. Each district chooses a subset of the [shared styles](../../content/cosmos/places/cities/district.assets.json). Follow [city behaviours](city-behaviours.md) for explicitly dated construction or demolition. Keep scripts out of place folders.
3. **A natural event** supplies dated observations or an illustration. Follow [the event guide](atlas-events.md). Save a record under `apps/omnia/atlas/nature/<id>.json`. For a new kind, add a reusable representation and its tests. The View samples dates directly and projects artwork on Earth. A new physical process that must change terrain or other objects needs a separate implementation.
4. **The engine** owns the world clock, projections, geography and streamed pages. A script or a page can use the same actions as the Atlas. [D-0297](../decisions/0297-living-atlas.md) describes the boundary.

## Before offering a change

Run `npm run atlas` and commit the updated [directory](../../apps/omnia/atlas/directory.json). Run `node tools/atlas/plate-positions.ts` for the examples attached to moving plates. Run `npm test -- tests/omnia/living-atlas.test.ts tests/cook/world-districts.test.ts`, then `npm run build` and `npm run verify`. The catalogue test reads all installed records independently. Duplicate keys, stale summaries, malformed tracks and missing attribution are errors.

Review the arrival and twice its width on a built site. Scrub in both directions and check the two endpoints. Compare a direct visit with a reload. Test a failed request and recovery. Visit an existing neighbour and a distant place. Check page sizes against [the limits](../limits.md). A new pack must still fit with all previously installed worlds.

## What the first batch proves

There are 100 bounded modern surveys, including seven modern approaches to historic sites. Streets and buildings span 318–800 m per survey. Eight coastal ground patches reach beyond the built area to keep buildings clear of the fade. Older fabric is plausible reconstruction. Plot heights, planting and styles include inferred values. The underlying globe can disagree near a patch edge. At the start of an event the player has the date, extent, evidence and source for that illustration. It cannot infer the water depth of a street or the damage to a particular building.

Event files load separately. An interval tree narrows the date selection. Angular reach filters by location before fetching. Four requests can run concurrently. The cache targets twelve entries while protecting current demand. Reopening a visit reads the current clock. A late completion cannot restore its old camera.

The visit list and some world headings still grow with the installation. [The region experiment](scale-out.md) remains a prototype. Measure the actual shared directory before installing another large batch. Do not infer worldwide capacity or frame rates from these examples.
