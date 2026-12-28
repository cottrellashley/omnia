# D-0109 — The city through time

On 28 December 2026 the agent building the local journey accepted this choice for the trial. The owner asked for a city that changes with the year, including its streets, banks and harbour (R53).

## Decision

Use the **same pages of stays** to draw the sample town from above and close up. The cook's record gives the names of the pages. The local trial reads the pages for one town. A separate worker fetches each distinct page once per visit to the area and checks it against its content name. It first sends the packed records, row numbers, seeds, outlines and courtyards. The app uses the date reached on each page to draw the plan of the town.

On the way down, the app asks the worker to make faces from those records. Only the faces and their descriptions have to travel in the second message. The main worker still plans the view, admits pages and reports what is visible. With `deferForms` it skips making those faces again. A journey without that option still gets the forms on admission. The two workers may each request a page from the browser cache.

On the way up, the app releases the building meshes and forms. Within the same visit the worker can use the retained records to make them again. A generation number discards late replies from earlier zooms. Leaving the area releases the plans, their worker and the dated map textures.

Around this patch, maps describe land cover, street lines, crossing dates, roof dates and earlier banks. The selected year is enough to draw them. A harbour can add examples of quays and boats with their own dates. All place-specific inputs belong to the release.

## Why

A visitor can set the date at City, enter Aerial and then approach one house. The house and any yard share a shape, seed and lifetime at all three scales. The first two views need no triangles for that house. The wider city can use a less detailed record. [The input guide](../../CONTRIBUTING.md#dated-city-and-aerial-views) tells how to keep the two apart.

## What it gives up

The app and worker keep extra copies of some records. The flat drawing, wider maps and harbour are local additions outside the engine's ordinary page budget. A browser cache miss can cost another request. The trial leaves open how to stream many adjacent towns and how much memory and time that takes on the measure laptops.

The New York release uses six packed pages for 381 buildings, seven with end dates. A separate 10 km square carries 56,038 surrounding records from [NYC Building Footprints](https://data.cityofnewyork.us/d/5zhs-2jue). Of these, 754 have no recorded start and appear in the survey year, 2026. One roof can occupy a cell at a time. Earlier buildings on the same site are largely missing. Blank ground does not establish that the site was empty.

The wider 46 km square illustrates growth from 1650 to 2026 using land cover, building years and estimates of expansion. The roads follow present centre lines. Selected bridges have dates, sometimes for an earlier crossing on the same route. The 18 km shore map blends estimates for around 1650 and 1870 with the present coastline. Neither boat positions nor the use of a particular berth are historical observations.

## What it changes

The [design](../design.md) and [status](../status.md) describe the local trial. `tools/build/journey.ts` adds the survey to the release. `engine/act`, `engine/run` and the ground stage split the two readings of the buildings. `apps/omnia` draws them. The packed file format, limits and gates stay the same.

## How it is tested

[Worker tests](../../tests/act/preload.test.ts) count requests and calls to make faces. They check a courtyard, a shared model, a bad page name, a wrong file, an early request for faces repeated zooms without another read, late replies and ordinary page admission. [Harbour tests](../../tests/omnia/harbour.test.ts) check staging, closure, route bends, changing vessels and reverse playback. [Journey tests](../../tests/omnia/journey.chip.test.ts) open a made-up town at City and Aerial. They change the year, return to it and compare the settled picture and count. These are partial checks toward [gates 1 and 15](../gates.md). They leave the accuracy of the story, motion and speed for separate review.
