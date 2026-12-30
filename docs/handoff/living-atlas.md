# Living Atlas

From Omnia choose **Atlas**. Pick **Cities**, search for Amsterdam and press Play. Drag the time control in either direction. Try **Natural events** and look up Freddy. The same clock now travels weeks instead of centuries. Pan to take the camera back and pause the trip. Open **Evidence and sources** before interpreting either visit.

An address ending in `/omnia/?atlas=london`, `?atlas=cyclone-freddy`, `?atlas=columbia-glacier-retreat` or `?atlas=tohoku-tsunami` opens a visit. A saved view can include its own date and camera. The saved view wins. The toggle controls event artwork. Surveyed streets and plots are part of Earth and remain there with the panel closed.

## Regional city visits

The [regional catalogue](../../apps/omnia/metro/regions.json) gives a visit its broader focus, settlement dates, inferred reach and shared material palette. A district is still useful local evidence. A city has a much larger area and independent dated sources. [The data guide](metro-data.md) explains how to prepare and serve the modern vectors. The source files in this repository by themselves do not include the modern vector pack. Keep its checksums, notices and attribution with each local installation.

Try London and select **Tower Bridge** in the timeline, then **Block**. Rewind to **Old London Bridge**. The deck and buildings use a shared [crossing model](../../apps/omnia/metro/crossings.ts) driven by [dated records](../../apps/omnia/metro/crossings.json). Dates describe openings. Deck extent, architectural details, shop layouts, heights and interpolated changes are illustrative. The [City Bridge Foundation](https://www.citybridgefoundation.org.uk/assets/documents/Bridge-House-Estates-Annual-Report-2016-2017.pdf#page=7) records the replacement sequence. See [London's history](london-history.md) for the other anchors. Each stop selects a scene and gives a short, sourced account. Only a subset has dedicated geometry. A stop describing an event does not imply that the event is simulated.

A regional visit can draw four independent kinds of evidence.

* [Land and water](metro-extents.md) describe 80 km squares. Modern park and water data do not establish a historical coastline.
* [Built surface and early growth](metro-epochs.md) estimate spatial variation across eleven decades and four later dates. In the shader the historical grids influence settlement density and the age of generated buildings. Missing estimates retain the simpler settlement model. Heights and dates are approximations except where a survey or a specific override supplies them.
* [Street and building surveys](metro-data.md) provide modern features and London in the 1890s. The London footprint survey supplies proxies from 1450, with a staggered illustrative replacement after 1895. Roads in those frames remain approximations. Early Londinium uses [an illustrative procedural layout](../../apps/omnia/metro/londinium.ts).
* [Sourced timeline entries](metro-stops.md) select dates and frames through the public clock and camera. The loader discovers a new city's file by identifier. Addresses can include a signed year, for example `?atlas=rome&year=80`. Reopening a fully specified saved view preserves its own camera.

Regenerate the catalogue with `python3 tools/atlas/regions.py` after editing the source records. Check [the dated town series](../../content/cosmos/known/towns.csv) for name and date ambiguity before accepting a nearest match. The current corrections use the Dubai Creek survey centre, the [city's date for Yellowknife](https://www.yellowknife.ca/about-yellowknife) and the [archaeological park's eruption year for Pompeii](https://pompeiisites.org/en/pompeii-and-beyond-en/bound-for-disaster-pompeii-and-herculaneum-2/). A city model's initial year does not date the first human presence at a place. A zero terminal radius denotes a gap in a settlement model. It cannot establish that the whole landscape remained uninhabited thereafter.

The metro renderer is a WebGL2 pass inside Omnia, tied to the public notices and the same camera and clock. It currently sits above the native Earth surface and below the controls. Picking and material transitions still use the underlying native scene. Its geometry is not yet authoritative for collision or micro-scale selection. New York keeps its native renderer. Check street identity, historical changes, exits, rapid reversals, screen sizes and real hardware separately. A browser smoke test alone cannot certify these qualities.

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
