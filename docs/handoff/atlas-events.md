# Natural events in the Earth atlas

The first 100 entries span 17 behaviours. Each is a small, independently fetched [JSON record](../../apps/omnia/atlas/nature/cyclone-freddy.json). The 765 dated frames describe map illustrations. They do not change the underlying terrain, affect routing, calculate hazards or claim that every place has continuous coverage. The existing Muir Inlet and Lake Bonneville surface models remain separate.

## Try four different kinds of evidence

- Scrub [Cyclone Freddy](../../apps/omnia/atlas/nature/cyclone-freddy.json) from February into March 2023. The centre moves through 144 six-hour observations. The cloud graphic is an interpretation.
- Visit [Valencia](../../apps/omnia/atlas/nature/valencia-flash-floods.json) on 31 October 2024. Copernicus supplies a mapped inundation patch. The fade before and after illustrates timing. It cannot tell you which street flooded first.
- Follow the [San Andreas fault](../../apps/omnia/atlas/nature/san-francisco-rupture.json) in April 1906. The line is a simplified projection of a rupture model. It does not describe the offset of any individual fence.
- Visit the [Deccan Traps](../../apps/omnia/atlas/nature/deccan-traps.json) around 66 million years ago. A regional lava field follows the approximate position of the Indian plate. The growth of the field groups many eruptions.

## Add an event

1. Choose a stable, unique lowercase slug. Create `apps/omnia/atlas/nature/<slug>.json` with the same `id` as the file name. The list of supported behaviours lives in [records.ts](../../apps/omnia/atlas/records.ts). An existing behaviour requires no renderer edits.
2. Provide a name, a short present-day geographic label, a readable period and a linked source for the occurrence. Include the institution and terms for any derived data. The note should distinguish observation, inference and deliberate exaggeration in ordinary language.
3. Set `ground` to the camera target in degrees, longitude first, and `width` to the camera span in metres. Pick a legible `focus` frame. An explicit clock uses UTC. A day or year allows a daylight landing. `rank` prioritises overlapping events.
4. Give strictly increasing frames in the order `[date, longitude, latitude, length, breadth, bearing, strength]`. Both lengths are full spans in metres, bearing runs clockwise from north and strength is a visual weight from 0 to 1. Dates are signed integer astronomical years, `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`. `start` and `end` give the first and final frame dates. They bound the display, which may include preconditions, an aftermath or an age bracket. `doubt` is an editorial indication of approximate timing in years, never a statistical confidence interval.
5. An optional `path` traces one open line. An `outline` gives a single connected exterior without a repeated closing vertex. Both use longitude and latitude pairs. Use one or the other. A shoreline that gains land can set `"cover": "sediment"` for exposed sand, sediment or a land bridge. A shoreline without this field illustrates water spreading. Use `"motion": "converging"` for plates moving toward one another. Opening rifts use the default outward direction. The present collection budgets 64 vertices and 160 frames per record. For more complex shapes, prefer improving the general format over joining unrelated parts.
6. Run `npm run atlas` to refresh the directory. Review the result at the beginning, focus and end, in both time directions and at several widths. Compare the location against the linked evidence. Check that the caption still describes what is visible.

## Evidence and limits

**20 entries use observation-derived geometry.** Ten use [NOAA IBTrACS v4r01](https://doi.org/10.25921/82ty-9e16). The selected windows contain 430 centres from the main track at 00, 06, 12 and 18 UTC. Best tracks may themselves incorporate retrospective analysis. Symbol diameter and opacity use a display function of USA wind, falling back to WMO wind. Missing reports use a constant style. This includes the unnamed 1970 cyclone associated with Bhola. No cloud radius or wind field is inferred as a measurement.

Ten [Copernicus Rapid Mapping](https://rapidmapping.emergency.copernicus.eu/) products contribute one exterior each. Each file links its activation metadata and the exact observed-event GeoJSON. The focus is the last acquisition day of the selected post-event imagery, which can differ from the activation date. The extractor selects the largest polygon by coordinate area, repairs geometry if needed, removes holes, approximates distances in a local plane and simplifies the exterior while preserving topology. It derives a camera centre and orientation from the minimum rotated rectangle. This discards islands and small features. The resulting patch is unsuitable for surface area estimates or local exposure decisions.

**80 entries are illustrations.** Nine follow selected upper edges from [USGS ShakeMap](https://earthquake.usgs.gov/data/shakemap/) finite rupture models. Joining edges can bridge gaps and omit branches. The catalogue time of each main shock is rounded down to a minute. Showing a line over days makes it readable, without inferring the duration of the earthquake. The tsunami rings are conceptual, with no ocean-depth, arrival-time or inundation calculation.

Eleven illustrations use the engine’s rotation of approximate reference points from [the simplified Cao et al. model](https://zenodo.org/records/13628813). The atlas stores geographic positions at each frame so the painter does not rotate them a second time. [The reference table](../../tools/atlas/plate-positions.ts) names each modern point and plate, including proxies for complex margins. Vredefort and Sudbury predate the oldest available rotation and hold that earliest pose. Between dated frames the atlas interpolates geographic coordinates. It cannot recover additional detail in the underlying plate model.

The other illustrations use hand-placed representative footprints and intermediate states guided by their cited accounts. The historical episode and setting are the evidence. A frame date, angle or size may be a drawing choice. For instance, the Amery D-28 position on 25 September 2019 comes from the [US National Ice Center](https://usicecenter.gov/PressRelease/IcebergD28), while the surrounding positions simply show separation. To replace any sketch with a survey, keep its id and update geometry, credit, basis and note together.

## Reproduce the checks

From the repository root, these checks read the records without editing them.

```sh
python3 tools/earth/atlas_events.py
node tools/atlas/plate-positions.ts
```

The optional source comparisons need a network connection and curl. The outline comparison was run with Shapely 2.2.0 and GEOS 3.14.1. The checks reproduce the stored geometry, check acquisition dates and compare SHA-256 fingerprints of the Copernicus inputs. The full NOAA CSV is large. Its upstream archive can change, so investigate a mismatch before accepting revised positions.

```sh
python3 tools/earth/atlas_events.py --outlines --faults
curl -fsSL 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.ALL.list.v04r01.csv' |
  python3 tools/earth/atlas_events.py --tracks -
```

An existing copy of the NOAA CSV may also be passed by path. None of these source downloads are needed to run the site. Source checks establish agreement with the specified inputs, leaving the fidelity of drawings and continuity during navigation to visual review.
