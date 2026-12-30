# D-0285. Keep one location through changing surveys

Accepted on 30 December 2026 for [R92](../requirements.md). The second Earth audit found different results when the same journey was run in a different order on 08efb8fc. This amends [D-0283](0283-follow-land.md).

## Decision

**Carry the visitor's chosen place.** An explicit tracking request belongs to the visit. An aimed zoom and an ordinary clock tick keep the chosen frame. A moving pin retains its carrier in an overlap while the new point is still on it. The visitor can switch to fixed coordinates. Hold an explicit seek at its source date during an unresolved lookup. Discard superseded answers. Expose the status through the existing visit so another client can wait for resolution.

**Share the choice with the picture.** A turn in space releases the point. Keep the latest choice of land or coordinates for the next descent, including a change made while looking at the stars. The site writes that choice beside the view in its address. Pending and unavailable both mean the visitor requested land. An optional `tracking` field on the open action applies the choice in the same step as the accepted view, before the next seek. A worker restart carries the same choice. Opening a view alone still leaves scripted movement in charge.

**Apply authority where a survey reaches.** A survey owns a disk on its carrier. A dated open block in the [known ground](../../contract/known-ground.ts) reserves its rectangle from development and leaves the natural surface. The [planner](../../engine/brain/made-ground.ts) passes local boundaries to the aerial table and the affected generated tiles. Include them in the page and fallback identities, independent of the viewport. A view wholly inside a survey can skip outside work. Keep mixed views within the existing land tile limit. Use the same exclusion when picking ground. Draw surveyed and ordinary ground together where both are in view.

**Evaluate terrain at the date.** For [consecutive measurements](../../engine/brain/land-dates.ts) of the same patch, keep each short observation intact at its midpoint, and interpolate across the shared end using the shorter interval. Sample the two grids at the same position with their own resolutions. Select the categorical cover on a common spatial front for picking and drawing. For a smaller incoming survey inside its predecessor take the starting height from the surrounding survey and refine over at most a year. That interval is a visual inference. The city inventory still has its own start. Keep the surface available at speed even when a short-lived object would be filtered out.

**Respect dated water.** The [chronology cook](../../cook/command/shore.ts) uses the dated survey's water polygons and supporting decks to defer unsupported land assets. Test route segments between crossings, including lanes. Use ordinary life columns at runtime. A route requiring a later link waits as a unit. The original table, water traffic and explicit observations remain available.

**Recover detail.** Keep usable heights while entering or leaving finer levels. Retry failed survey and atlas requests, including short reads. Let the picture settle between attempts. The run loop can notice a deadline without camera input and a browser reconnect can wake it early.

## Why

A four-centimetre change of aim used to choose another reference frame in a later time step. An off-screen survey disabled entire towns. Rapid flow faded a short survey at both ends until almost nothing remained. Arrival order, speed and screen width had become additional inputs to history.

## What it gives up

A pending explicit seek may wait. Overlapping surveys can require a second sample, a second cover and extra pages. The dated open blocks are compact approximations. They cannot reproduce individual paths, landscaping or earlier settlements. The shoreline test covers reclamation polygons supplied in a chronology. It cannot infer unrecorded flooding. A smaller incoming survey still has a different inventory from its predecessor, and terrain outside its perimeter can revert to generation. The temporal front is an illustration, without a claim of measured physical ice dynamics.

## What it changes

The optional open blocks add words to the existing known-ground page. Generated page names change only where the applicable boundaries matter. These pages are made locally. The [design](../design.md), [visit handoff](../handoff/moving-and-time.md) and [landscape handoff](../handoff/landscape.md) describe the public behaviour. No gate, travel control or laptop limit changes.

## How it is tested

- [Visit tracking](../../tests/run/tracking.test.ts), [shared addresses](../../tests/omnia/address.test.ts), [worker restarts](../../tests/act/engine.test.ts) and [plate selection](../../tests/brain/plate.test.ts)
- [Mixed views](../../tests/run/made-ground.test.ts), [town tables](../../tests/brain/settlements.test.ts), [ground exclusions](../../tests/kit/made/covers.test.ts) and [open blocks](../../tests/content/known-ground.test.ts)
- [Dated surveys](../../tests/brain/dated-land.test.ts), [the drawing pass](../../tests/draw/on-land.chip.test.ts) and [shore support](../../tests/cook/chronology.test.ts)
- [Local relief](../../tests/draw/relief.test.ts) and [atlas recovery](../../tests/draw/atlas.test.ts)

## Further checks in motion

A survey's circular limit is a sampling boundary. Fade in the aerial neighbourhoods over the next radius and carry their exclusion that far when culling. A mapped park retains its real edge. Keep some of the source colour, canopy, waterways and road lines between the generated roofs. The [draw test](../../tests/draw/from-above.chip.test.ts) exercises both the clear centre and the transition. Standalone towns retain their ordinary rise. Continuous coverage applies to a chain of adjacent terrain observations, including between blends. Both the proof drawer and the running world request both observations.

For a rapid pullback, [request surrounding lower levels](../../engine/brain/ahead.ts) within the existing cache and request budgets. A higher level can arrive before its parent. Preserve the share already available when a partner is missing. [Test the pullback](../../tests/brain/pictured.test.ts) after freezing picture downloads. This costs extra coarse page reads during prefetch. It cannot guarantee detailed imagery on a cold offline visit.

## A failed request does not locate a place

When a visitor explicitly follows land, a dropped outline request or corrupt cache entry used to release a waiting seek in fixed coordinates. Keep the original point and date until the [loader](../../engine/load/loader.ts) retries. A missing page or repeated bad response from the host releases the seek as unavailable. The visitor can explicitly choose fixed coordinates and proceed without the outline. [Exercise both paths](../../tests/run/tracking-offline.test.ts). A long outage can delay that seek indefinitely.

Elevation and the dated atlas have a different fallback. An idle frame may have enough terrain to display while a more detailed request waits for another try. Expose that through the optional `terrainDegraded` field on a picture notice and in the existing Details panel. A retry does not keep a stopped visit playing. The field clears when detail returns.
