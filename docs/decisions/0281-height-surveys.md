# D-0281. Keep the mountain when the scale changes

Accepted for implementation on 30 December 2026 under [R87](../requirements.md). Hardware acceptance remains open.

## Decision

Use an optional height survey to refine the dated surface. The application attaches a reader to one named globe at opening. Zoom and time are unchanged. The plan still determines the place, light, season, ice, coast, roads, towns and whether the pictured surface exists. The reader receives integer tile coordinates and a cancellation signal. It supplies metres in a regular grid. An author of a building, a story or a time rule has no new job.

The browser for the Cosmos release reads modern [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) at the displayed location. The reader sends the tile path to the public host, without credentials, referring URL or date. A visit can therefore reveal the area being viewed to that host. The site lists this use and [credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) in Sources. Other worlds and the measurement rig keep their local inputs. Reproducing the **same final image** with this option requires the same height tiles as well as the same plan and renderer. Sources on a public server can change. A self-hosted, revisioned mirror is preferable for a frozen release.

## Why

The regional picture used to fade out its shading between widths of 0.0038 and 0.001 globe radii. The local builder knew climate and water but had no equivalent measurements of the ridges. This erased the form before the local cover came in. Moving that threshold just moves the error.

The fixed camera permits a single normal and material field over the surface. The [height cache](../../engine/stages/surface/relief.ts) holds overlapping levels, with a shared parent through the handover. The [shader](../../kit/shaders/elevation.wgsl) subtracts the eye's Mercator offset before projection to small GPU numbers. It differences heights in local metres. Each layer carries two samples from its neighbours on all four sides and at each corner. At an edge, a slope tap 0.85 samples away interpolates between the first and second sample centres across the join. A single extra sample would clamp the second centre and draw a false crease on a plane. The colour, cold, slope, orientation, light and season determine the appearance. The local cover uses the same field to leave rough ground visible. A separate authored cover keeps priority. A provisional river axis loses its symbol once the source is too coarse for the view. The detailed shore still applies.

## Costs and limits

The cache has 64 slots of 256 squared float samples in working memory (16 MiB of payload), plus arrivals, decoder and staging space. Its texture holds 64 padded layers of 260 squared two-byte samples (8.25 MiB). Within its range a stored height rounds to a quarter metre. This precision says nothing about source accuracy. The decoder reads at most six tiles concurrently. The renderer samples up to three levels in a frame and normally requests only the visible rectangle and a margin. Network time, memory peaks and frame rate remain subject to the laptop gates.

The renderer can draw before a request finishes. An absent tile leaves a coarser answer. The base picture still works outside the projection or without the service. New detail uses the survey in the dated surface interval only. Modern heights are an approximation for past terrain. There is no inference here of ancient relief, glacier thickness, surveyed tree cover, new hydrology or a changed collision surface. Shape sampling stops at level 14. At street scale the ground rules and individual assets take over.

## Checks

- [Movement, cache and tile joins](../../tests/draw/relief.test.ts) cover the date line, gutters, missing answers, cancellation, reuse and returning to a coarser view.
- [Decoding](../../tests/run/terrarium.test.ts) checks the bytes used for metres.
- [Offline GPU draw](../../tests/draw/relief.chip.test.ts) puts a known ridge across a tile boundary on a flat globe. It compares the two slopes, a control plain and a return to the same frame.
- [Visual route](../handoff/landscape.md#inspect-the-same-ridge) includes the old failure band and a time change.
