# Reading a landscape across time

At a fixed date the visitor can travel down to a town. At a fixed width they can go back through its history. Both journeys should give them the same ground where they meet. Start with the [shared decision](../decisions/0279-dated-land.md) and the [process API](earth-change.md).

## What runs in the ordinary visit

| Where | What to inspect | Source and limits |
|---|---|---|
| In space | Bright and dark sides of a globe, cloud shade, coast and lights | [Light](../../engine/shared/light.wgsl), [clouds](../../kit/looks/clouds.wgsl) and [seasonal appearance](../../kit/shaders/by-date.wgsl). Cloud forms illustrate conditions. They do not reconstruct weather on a historical day. |
| Above the ground | Magnified river axes, the extent of settlement and cultivated ground | [Selection](../../engine/brain/settlements.ts), [land use](../../engine/brain/countryside.ts) and [drawing](../../engine/stages/surface/settlements.wgsl). Existing rules are requested from 192 km. Regional marks fade in towards 96 km, then yield between about 9.8 and 4.2 km. Width means the short side. The water owns its original axis. |
| Over a coast or forest | Water highlights, the boundary of the ground, groups of trees and the shadows under them | [Water](../../kit/looks/wilds/open-sea.wgsl), [handover](../../kit/shaders/kept.wgsl), [crowns](../../kit/looks/wilds/forest-floor.wgsl) and [ground](../../kit/templates/typical/covers.ts). Look closely around 6–7 km at shores and around 850 m in woods. The two sources can still disagree. |
| Among buildings | Street width at the shore, the date of a new street, broken rooflines and details on roofs and façades | [Streets](../../kit/templates/typical/town/streets.ts), [blocks](../../kit/templates/typical/town/blocks.ts), [roofs](../../kit/looks/roofs.wgsl) and [walls](../../kit/looks/walls.wgsl). Generated plots are illustrative. The rules leave surveyed roads alone. |
| At a surface | Existing transition into a sample of the chosen material | Keep the identity of the cover or building. This change adds no new material specimens. |

The renderer samples the published place and date. Only an eligible generated region uses the aerial suggestion. A place with its own visible described ground keeps precedence. On the globe the suggestion may coexist with a coarser map. Building orientation follows the common seed. Special street plans and individual plot outlines can differ. A district reaching a river does not settle a question of legal control or navigability.

## Constrain a rule between observations

[The author module](../../apps/omnia/change-api.ts) exports `fitTrack`. Pass strictly ordered samples in local units and an optional deterministic rule. With the example below the middle value is exactly 17 at year 1840, approached from either side. The event at 1900 is a cut. Years outside the supplied span are unknown. Rebuild the sampler when observations change. Keep the observations independently of the chosen representation.

```js
const atYear = fitTrack([
  {at: 1800, value: 10},
  {at: 1840, value: 17},
  {at: 1860, value: 18},
  {at: 1900, value: 0, cut: true}
], year => 10 + 0.1 * (year - 1800))
```

The mapped town and the close plots use the same ordered lookup with straight segments for reach. For an actual building supply dates through the [ground recipe](../../content/new-york/README.md). [D-0280](../decisions/0280-observations-and-zoom.md) describes how to choose the rule and what remains illustrative.

## Give one subject several histories

Use the example on [Changing Earth](earth-change.md) through the creation of `example` and `precision`. The following two declarations name a bend and a flood on the same reach. The flood page has yet to arrive.

```js
const {release, revision, domain, field} = example
const shape = {release, revision, domain, field, precision}
const flood = {...shape, field: {...field, property: 'flood.extent'}, essential: true}
const group = api.compileParticipation(api.earthProcesses, [shape, flood], [example])
const initial = group.sample(view, field.subject, 2)
const replay = group.sample(view, field.subject, 2, {from: midnight(day - 1)})
group.revise({...shape, revision: 'trial-2'})
const staleAccepted = group.put(example)
```

The shape has an answer at the sample date. Flood remains pending. The obsolete delivery is rejected. Use `put` with a current input, `drop` to evict its coverage, and `revise` to change a declaration. Each series has disjoint delivery intervals. Competing evidence within an interval belongs together. A query visits only that release and subject, then looks up a page per property. Playback also visits crossed pages. Detail 0, 1 and 2 correspond to the three depictions specified by each publisher. The caller supplies the projected error if simplifying. The clock remains with the View.

## Check a change

1. Run `npm run verify` on a clean checkout. Focused tests include `npm test -- tests/act/participation.test.ts tests/brain/settlements.test.ts tests/draw/from-above.chip.test.ts`.
2. Open [the harbour in 1800](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&stars=115.885,40.7226&ground=-74.0168,40.712&width=3000&date=-72877,46800000000000&style=ink). Inspect the edge of the town, the pond and the far shore. Try 6, 7, 12 and 24 km. Reverse the route. The point itself lies over water. Move east to visit the houses.
3. At 2.35° E, 48.86° N stay at 24 km and compare June in years 10, 1450, 1800, 1900 and 2026. Enter the same year in both directions. Keep the same local lighting when comparing colour.
4. Compare open water and woods away from a city. Try both sides of the date line. Inspect the dark side of the globe before returning to the chosen material.

## What remains

The catalogue describes 28 properties across the 26 research topics. Its dispatch can accept published results. The catalogue alone supplies neither a simulation nor observations. The existing plate, relief, ice, vegetation, dated geography, border and street paths use their own data. The new author index is opt-in. A publisher still has to prepare and align specialist layers, supply provenance, show uncertainty, bound memory and verify any additional physical model. No physical solver is downloaded into an ordinary visit.

### A line on the map can still disappear at street level

At 2.35021° E, 48.86° N, try 12 km and 6 km on 21 June 2026. The aerial map supplies a stroke for the Seine. On the coarse source the ground builder gets land across that stroke. The distance to a narrow line at this resolution supplies neither the two banks nor a bridge. See [the picture layout](../../contract/pictures.ts) and [how the ground reads it](../../kit/templates/typical/pictured.ts). A street-level contribution should supply a dated channel or a declared reconstruction with a width, cut the same water out of the ground used for covers and house placement, and carry each crossing with its own dates. Test the two banks in adjacent tiles and in both directions of travel. Painting water over roofs would leave picking and material selection wrong.

### A return to another year

At 74.0106° W, 40.712° N, fix the place and use widths of 1,500 m and 750 m. In Details enter 1800-06-21 13:00:00, 2026-06-21 13:00:00 and the first date again. The picture should settle and the address should return to the first date. To compare stills of the water, set reduced motion before opening the page. Otherwise the waves continue on the visual clock.

## Inspect the same ridge

Open the [Alpine ridge](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=body&stars=115.885,40.7226&ground=11.852,47.0604&width=42000&date=9668,39800000000000&style=ink). Keep the centre fixed. Travel through 18, 8, 7.2, 6, 4.5 and 3 km. Reverse the wheel. Follow the diagonal crest, the gullies and the snow. The slopes should keep their shape and colour when the first trees appear. Repeat at [an earlier date](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=body&stars=115.885,40.7226&ground=11.852,47.0604&width=8000&date=-150978569,27202730778717&style=ink). Snow and exposed rock should differ on the same skeleton.

Repeat at the [Hudson fork](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=body&stars=115.885,40.7226&ground=-73.88783247050061,41.30540157814464&width=18000&date=9705,70948698674435&style=ink). Start wider at 50 km. The countryside should keep its brightness through 42 km even as a surveyed town leaves the margin. Watch the water on the left and the fork below centre through 8 to 3 km. Follow the western road across the centre of the 3.22 km picture. Check cold arrival as well as reversal. A tiny number of trees or roads can be procedural. Check [Lower Manhattan](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=body&stars=115.885,40.7226&ground=-74.0113,40.712&width=2900&date=9668,60962712000000&style=ink) for lost surveyed streets.

To check the joins, keep 21 June 2026 fixed. Try the Alps at 11.84703599°, 47.14353446° at 10 UTC, the Andes at −70.03°, −32.65° at 16 UTC and the Himalayas at 86.925°, 27.9881° at 06 UTC. Go from 96 km to 12 km to 1.4 km and back. Check the same slopes at 12 km in each direction. At 1.4 km look for a thin straight crease cutting across unrelated slopes. The [plane test](../../tests/draw/relief.test.ts) isolates the renderer from differences between source elevations. The padding can preserve an existing slope across a join. Discontinuities in the survey itself can still show.

For another world attach a matching height reader at opening. See [D-0281](../decisions/0281-height-surveys.md) for storage, precision, access to the remote source and fallback. To change which landscape is shown, inspect the dated picture first. To change material response or light, see [on_survey](../../engine/stages/surface/dated.wgsl). To change the balance of painted slopes and local cover, see [visible_cover](../../kit/shaders/survey-cover.wgsl). An improved material should not require a new terrain download.

## Follow the land back in time

Open [the winter valley](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&stars=115.885,40.7226&ground=11.847035988716911,47.14353446418582&width=32594.888096718463&date=9862,64800000000000&style=ink). Wait for the ridge to appear. Choose **Deep time** and run backwards. Inspect the first second frame by frame. The light and snow change quickly here. The slope must remain visible even when a dated colour tile is late.

Open the [summit at 500 m](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&stars=115.885,40.7226&ground=11.6604423523,47.0529319537&width=500&date=9668,39600000000000&style=ink). Move between 6 km, 950 m, 500 m, 200 m, 50 m and 20 m. Watch the fork where the faces of the ridge meet. Check for houses on the high rock, bands across the snow and a sudden field. At the last stop the rock texture is procedural.

Compare the [Alpine ice sheet](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&stars=115.885,40.7226&ground=11.84703599,47.14353446&width=480000&date=-8035163,9000000000000&style=ink) with the [moving land](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&plate=africa&stars=115.885,40.7226&ground=11.84703599,47.14353446&width=32595&date=-1206030563,59400000000000&style=ink). Inspect both sides of 3.3 million years ago and return through 2.6 million years ago. At this overlap the release's Africa sheet wins. A fixed geographic coordinate drifts off the ridge. Use a place on the plate to check whether the ridges persist. Switch off the external elevation tile service and check the broader land still appears. The [coverage guide](earth-detail.md) explains how to improve the next region.

To check the first moving frame, [start just inside the date overlap](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&plate=africa&stars=115.885,40.7226&ground=11.84703599,47.14353446&width=32595&date=-950360813,68400000000000&style=ink). Select **Deep time**, start backwards, slow down, pause and resume. Watch the crests as the light turns. A single frame of flat ground on starting can disappear before any check at rest. The [date test](../../tests/brain/dated.test.ts) compares the strengths of the parent and detailed maps while moving in either direction.

Start at [the original evening pin](https://omnia-zeta-six.vercel.app/omnia/#release=cosmos&chosen=block:cosmos/earth&follows=place&stars=115.885,40.7226&ground=11.847035988716911,47.14353446418582&width=32594.888096718463&date=9862,64800000000000&style=ink). Select **Deep time**, press Back and pause around ten million years ago. The valley should stay in view. Start again at the same evening pin and choose **Deep · fixed**. The ridge now travels south out of view, leaving lower land behind. Switching between the two choices while paused should keep the same point at the centre. [How a script does it](moving-and-time.md#following-land).

## Repeat the Earth audit

Use the ink view at 1280 × 800. Compare the world answer before comparing pixels. The probes in the owner's Earth re-audit used 08efb8fc. Use the current cooked pages for both halves of every new comparison. [D-0285](../decisions/0285-earth-continuity.md) records the assumptions.

1. At −74.006°, 40.7128° rewind through the moving plates with a zoom one pixel off centre. Repeat in the opposite order with the same clock ticks. Check the carrier and the physical position for both tracking choices. Test a delayed outline and an intervening fixed request.
2. On 21 June 2026 at 17 UTC compare −74.169°, 40.735° at 5,073 and 5,074 m. Repeat at −73.9654°, 40.7829° at 1,014 and 1,012 m. Keep the town grid outside the survey and trees instead of lots within the two dated blocks in [known ground](../../content/cosmos/known-ground.yaml). Their centre, dimensions and bearing are approximate. The [Central Park Conservancy](https://daviscenter.centralparknyc.org/about) describes the initial extent and the 1859 extension. The rule leaves earlier occupation possible.
3. At −74.004°, 40.7226° step from day −8751028 to −8751027 at 17 UTC and 1,200 m. Compare the height and material on both sides during pause, flow and reverse. At −74.011°, 40.706° check day −8736429 for the same local coverage. At −74.01228°, 40.7078° check the inset on 2 July 1624 at noon.
4. At −74.016306°, 40.716558° and 60 m on 21 June 1800 at 17 UTC the earlier Hudson covers today's land. Check for walkers and trees on water. Compare with the present day. Check a deck and a vessel independently.
5. At 11.6604423523°, 47.0529319537° and 6 km, block streamed heights and let the picture settle. Restore access without moving the camera. Look for successful responses and returning ridges. Distinguish local tile coverage from the fallback and from device throughput.
