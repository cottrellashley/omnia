# Changing Earth

A river can cut deeper, move sideways, change course, flood and mark a frontier. These changes can happen to the same river on different clocks in nature. In Omnia each answers at the **one date in the View**. Start with the property the visitor is asking about. [D-0278](../decisions/0278-earth-change.md) records the choice.

## What runs today

- **In ordinary visits** [Borders](borders.md) and [dated geography](geography.md) use the same [interval index](../../engine/act/intervals.ts) for existing calendar years and days. [Notches](../../contract/time/notches.ts) also serve exact engine instants. A direct seek samples a state. Playback lists changes in travel order, including both ends of a short episode. Starts belong, ends do not. Crossings include the later endpoint in either direction.
- **On the ground** [stay pages](../../engine/brain/stay-pages.ts) can lend rows until requested data arrives. The chip, material query and rise use the requested instant. A possible anonymous duplicate can temporarily hide a valid neighbour. Keep the coarse parent. Dated pictures supply their shoreline and ice directly. Outline maps keep their procedural bends.
- **In the optional Journey experiment** [focus](../../apps/omnia/focus.ts) remembers an explicitly chosen owner and the point hit. A deliberate pan or another selection releases it. Prefer a named thing. An anonymous key uses the packed location, form and life, so identical co-located records can still collide. It cannot prove continuity across an edit. Old page-and-row links require the original row once.
- **For contributors** the [Earth adapter](../../apps/omnia/change.ts) and [catalogue](../../top/earth/processes.json) are available on demand. The 28 entries describe inputs, model outputs, preparation and permitted depictions. They implement dispatch. They do not run the 26 families of physical and historical models discussed in the owner's research. Existing globe layers keep their specialised renderers.

[From orbit to a window](landscape.md) explains which of these ideas affect a live visit, and how to declare and revise several fields of one subject with `compileParticipation`.

## Use the module

Open a settled Omnia address. From the same origin a harness can run the following in the browser. From TypeScript import the [same entry](../../apps/omnia/change-api.ts). A harness can also import the built ES module from disk. It has no worker, UI or clock.

```js
const api = await import('/omnia/change.js')
const view = api.readLink(location.hash.slice(1)).value
const { day } = view.date
const midnight = day => ({ day, nanoseconds: 0 })
const oneDay = { days: 1, nanoseconds: 0 }
const coverage = { from: midnight(day - 3), to: midnight(day + 4) }
const example = {
  release: view.release, revision: 'trial-1', domain: 'basin', detail: oneDay, coverage,
  field: { subject: 'reach', frame: 'local', footprint: 'west', property: 'river.bend', unit: 'shape' },
  claims: [{ ...coverage, id: 'a', source: 'fictional-survey', kind: 'bank survey',
             value: 'bend-a', supportM: 50, doubt: oneDay }]
}
const page = api.compileProcess(api.earthProcesses, example)
const precision = { maxSupportM: 100, maxDoubt: oneDay }
api.changeFor(view, page.source, page, precision)
```

At a width outside 0.5 m to 1,900 km the result hands back the complete View and request for the next owner. Within that range inspect `fact`, `band` and `draw`. The example is fictional, independent of the location in the link. Zoom near the surface or call `api.factAt(page.source, page, view.date, precision)` to ask about the record directly. No simulation, external viewer or camera motion starts on import.

## Add a property

1. **Process scale.** In a reviewed recipe, describe what shares an identity, what area must be solved together, what may change connectivity and which observations or dependencies limit the rule. Publish a [Process](../../contract/processes.ts) per property and footprint. One subject can participate in many. Use a named domain such as a basin spanning multiple tiles. Dependencies, coordinate matching, unit conversion and source rights are the publisher's responsibility. Revise every affected field if an upstream constraint changes. Never put a solver or executable text into a data file.
2. **Evidence scale.** Resolve each subject, release, frame, footprint, property, unit and revision separately. Preserve original claim endpoints on every page they touch. A [process query](../../engine/act/processes.ts) filters for support size, optional positional error and time uncertainty before preferring direct records to reconstructions. A conflict within that tier is disputed. False and zero are values. An empty covered interval is unknown. A missing or stale page is pending. One revision names one consistent set of records. These are typed, reviewed inputs. A public file importer would need its own validation and resource limits.
3. **Spatial scale.** The adapter's width guides are provisional. Pass the actual band in an overlap. Declare an essential crossing or selection and supply the measured projected error and allowed displacement of a proposed simplification when available. A coarse claim at a close view stays regional. Only generate details supported by the chosen representation. Keep invented detail explicitly illustrative.
4. **Playback scale.** Omit `from` for direct arrival. For playback pass the previous exact instant and any other pages in `through`. Inspect `complete` before treating the returned boundaries as exhaustive. Boundaries tell when to ask again, even when the answer is unchanged. The optional speed policy steps back one depiction when the step spans a detail lifetime. It leaves the evidence intact.

For a scalar series use a [Survey](../../contract/surveys.ts). Insert one direct observation and issue a new revision for that field. [Interpolation](../../engine/act/surveys.ts) requires a named, sourced version and two undisputed neighbours. Preserve the observations and their uncertainties. Include the bracketing knots when dividing a series. Withdrawing the revision restores the original answers. For illustrative counts, [plots](../../engine/act/sites.ts) split a total into four counts without enumerating individuals. Keep the plot seed independent of date, edition, camera and delivery tile. A rank names a place. A real survivor needs an identity of its own.

## Reproduce the checks

- `npm test -- tests/act/changes.test.ts tests/act/processes.test.ts tests/act/surveys.test.ts tests/act/tunnel.test.ts` exercises 1,120 combinations of evidence, width and route, plus conflicts, precision, a missing page, a boundary crossed twice and [five Channel Tunnel firsts](https://www.getlinkgroup.com/en/our-group/history/). [The tunnel example](../../tests/act/tunnel.test.ts) asks which milestones have occurred by a day. Its link geometry is illustrative. An inauguration grants no service and a first train supplies no timetable.
- `npm test -- tests/brain/earth-change.test.ts tests/brain/late-stays.test.ts tests/run/town.test.ts` exercises a [fictional two-bank reach](../../tests/brain/change-reach.ts) under the real camera and checks delayed stays separately. The crossing, closure, jurisdiction, surveyed bend and woodland totals can change independently. Try 1900 with a missing west page, then a recorded zero and a withdrawal. The ground planner and link are real. The test meshes and counts are CPU fixtures. Their projection checks say nothing about GPU speed or historical accuracy.
- `npm test -- tests/kit/made/pictured.test.ts tests/content/before-new-york.test.ts tests/content/new-york-from-above.test.ts tests/past` checks shoreline evidence and the distinction between zero and a missing survey. When an area or population is zero the past tool avoids undefined density. In that series a surveyed area takes priority, even after loss. A zero endpoint interpolates linearly. Positive series retain their earlier rule.
- `npm test -- --maxWorkers=1 tests/omnia/site.chip.test.ts tests/omnia/journey.chip.test.ts` checks the built module and Journey in pinned Chrome, including an intentionally withheld building page.

## Where to continue

Check [the remaining New York join](joins.md) with the optional pack and a moving camera. Measure on the same laptop before and after. Keep rendering error, frame cost and reconstruction accuracy separate. The next research trials are a terrain change with downstream consequences, a city with a withheld map, and an ice margin linked to its drainage basin. Each needs independent evidence and an explicit comparison before its outputs are treated as supported.
