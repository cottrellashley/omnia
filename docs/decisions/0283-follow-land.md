# D-0283. Follow moving land from a modern map

Accepted on 30 December 2026 for the timeline and the public controls. An inspection of the Alpine visit in [R88](../requirements.md) exposed a gap between a modern place and the plates in [D-0047](0047-a-drag-and-the-place-under-the-eye.md).

## Decision

An [action](../../engine/act/actions.ts) can ask to follow the land under the eye or to hold its present coordinates. Both choices use the existing place pin. A link with a plate names a point in its rest frame. A link with a place and no plate keeps its longitude and latitude. Reading a link, setting a date and an ordinary run retain their rules.

Choosing **Deep time** on the Earth timeline requests land. **Deep · fixed** requests coordinates. If a drag has released the pin, the next timeline request can take up the new place. Other views, including samples of matter, have no work to do. Switching to coordinates applies the carrier's rotation once to the current place and cancels any pending request to ride.

## Why

A camera fixed at 47° N can see a mountain and then a plain as the land moves through the frame. The modern picture in Cosmos covers the last moving outlines at 2.6 million years ago. The ordinary lookup at today's date has no outline to consult. A person choosing to follow that ridge needs its identity at the join.

Use [the current outlines](../../engine/brain/plate.ts) first. If they are absent, use the last instant of a moving map only if its end coincides with the completion of the current picture's dated entrance. For that case require an unrotated carrier at both dates. Look up the polygon that actually contains the point. Never attach a point in the ocean to nearby land. Keep the original date in the pin request. The [existing late answer](../../engine/brain/time.ts) can apply even after time has moved on.

## What it gives up

Selecting the period can ask for an extra outline page. The visit proceeds while the answer is pending. An exceptionally late answer can correct the centre after playback has begun. Failed or missing outlines leave the point at fixed coordinates. The engine follows one plate until release. Plate boundaries and overlaps inherit the reconstruction's uncertainty.

## What it changes

The [timeline](../../apps/omnia/foot.ts) sends the same [controls](../handoff/moving-and-time.md#following-land) that a script can send. The [visit](../../engine/run/visit.ts) records the request. The [loader and planner](../../engine/run/wire.ts) resolve it. No change to the data format, link format, artwork, performance budgets or camera angles.

## How it is tested

[Action validation](../../tests/act/actions.test.ts) and [visit tests](../../tests/run/visit.test.ts) cover direction, release, delayed answers and cancellation. [Plate tests](../../tests/brain/plate.test.ts) distinguish an exact handover from a gap and prefer current outlines. The [manual inspection](../handoff/landscape.md#follow-the-land-back-in-time) exercises the visible result. The [gates](../gates.md) stay as they are.
