# D-0277. A dated atlas on the Earth

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent implementing the owner's request for historical borders
- Raised by: [R81](../requirements.md#how-the-parts-serve-the-goal)

## Decision

Use the [Context Space edition of Cliopatria](../handoff/borders.md#sources) as a published collection. Load the index on demand. Pick the period from the same calendar date the engine shows. Each record names its first year and the first year it no longer applies. Draw the recorded shapes, leaving gaps where the record stops. Give the reader a way to move to the next change anywhere in the atlas. Allow an article in Pages to visit a territory through the public controls.

Let the [projection](../../engine/act/geography.ts) prepare one camera for many rings. Reuse directions for immutable points and skip rings outside the visible surface. Keep outlines separate from the edges needed to fill a clipped shape. The [site](../../apps/omnia/borders/draw.ts) applies the same rule for holes when drawing and picking. It owns the colours, lettering and reference links. The clock, camera and release need no extra state.

## Why

This collection shares lines across frontiers and across many dates. It includes holes, islands and names that disappear and return. Expanding it into thousands of [small contributions](0276-dated-geography.md) would repeat data and require relaxing their limits. The two kinds of contribution can share the same globe and the same projector.

## What it gives up

The site carries 7,572,443 bytes of atlas data before compression. A visitor sees the current period and the loader retains at most two decoded periods for quick reversals. A new period can take a moment to arrive. Hide the old drawing during that wait. Dates before 3400 BC have no map. After 2024 the View labels its last map. The atlas represents one reconstruction, sometimes grouping several independent cities. Its lines are too general for local boundary work.

## What it changes

[What sits on top](../design.md#what-sits-on-top), the projection helpers in act, the optional Borders View and the Pages catalogue. The folder check reads paths in an atlas the same way it reads paths in JSON. The site serves those files with the JSON media type.

## How it is tested

[Records](../../tests/omnia/border-records.test.ts) compare every year in both directions to a direct scan. [Drawing](../../tests/omnia/border-draw.test.ts) compares the batch projection with individual rings. [Browser tests](../../tests/omnia/borders.chip.test.ts) cover reading, interrupted visits, late files and time changes. [Pages](../../tests/omnia/border-book.test.ts) checks the catalogue. Appearance and speed on the two measure laptops remain for the owner.
