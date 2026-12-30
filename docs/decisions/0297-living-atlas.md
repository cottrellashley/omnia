# D-0297. Places and events in one Earth

- Date: 30 December 2026
- Status: accepted for implementation
- Raised by: [R107](../requirements.md)

## Decision

Use independently installed district parts and natural event records. Keep [the directory builder](../../tools/atlas/index.ts) in tools/atlas with read access to content, the calendar, plate mathematics and the View format. Build the catalogue in a deterministic order. A check compares it with source records. Existing geographic names keep precedence over similarly named new districts.

Use the ordinary clock, release and ground for cities. Use the same date and camera for a separate optional View of observed or reconstructed processes. Preserve the ordinary surface test on raised ground. Expose the reference globe separately to explanations that can tolerate relief error. Allow offscreen projection for large shapes, while retaining the horizon. A projected explanation carries no promise of contact with the ground.

Write the incremental cook record as valid streamed JSON. The catalogue brought a complete cook past the single-string limit even though each individual page still fits. A publish-only cook has no future incremental reader and can omit the private cache. Keep page validation, proof and public formats in place.

## Consequences

A new city or event using a known behaviour needs data and a regenerated directory. A new shared behaviour requires review. New physical feedback, such as a flood closing a railway, needs simulation and evidence beyond this View. Shared directory size limits how much can be installed without changing discovery. See [the operating guide](../handoff/living-atlas.md).
