# D-0107: From a survey to the material of a building

- Date: 28 December 2026
- Status: accepted for the local trial
- Decided by: the agent working on change 0015
- Raised by: the owner's request to explore the whole Earth and try the full descent in one place (R50, R51)

## Decision

The trial opens a cooked release through the same door as the tiny worlds. A page that asks for `onStays` hears when a page of stays enters or leaves the room. On entry the engine sends the rows and the faces it made from the packed shapes. At each view the plan names the pages in use, the date reached in each and the least size to show. A fetched page can hold both a building and its replacement. Only the plan and the years on each row tell which stands.

A visitor can drag the globe and zoom over any point. The overview and a level of geographic tiles stay on disk. The app asks for finer tiles around the eye and keeps the coarser view where a tile is missing. In the Earth trial NASA supplies the base and EOX supplies finer tiles over WMTS. The closest map view away from the town is 3.2 km across at this radius. That is a width on the ground. The detail available within it varies by place and connection.

The marker stays on the town and disappears behind the globe. Here a local survey gives way to buildings. A click takes the nearest visible face at that date and point. The recipe names one material for each kind of wall and roofing. The app reads its file on approach and samples its layers directly on the chosen face, with the building's seed.

## Why

This tests the join that a separate drawing of a town would miss. The worker has to ask for the right pages, the [packed facts](0105-buildings-on-pages.md) have to make the right faces and the date has to reach the drawing even when set before the town comes into view.

## What it gives up

The engine keeps pages by address. Cooking a revised town under the same release name can otherwise leave a visitor on an old directory. The local server stages each revision under a digest of the runtime inputs, with the release name as its last folder. The app fetches the small manifest afresh and uses that revision for the whole visit. A link to a face still belongs to the cooked geometry that supplied it.

With `onStays` the app draws the whole view in WebGL 2. The worker skips the usual WebGPU drawing and uploads. The app holds a copy of the faces and checks a building and its shadow separately before drawing. Survey tiles and materials travel outside the engine's directory. The engine's own counts cannot give the cost of the whole trial. The cost of playing through time is unmeasured.

The survey and optional street markings give context at every date. Only recorded buildings change. A missing record says nothing about what stood there. A surface shows a typical example of a material. The trial stops before the chain of specimens and cannot yet distinguish two materials given the same wall or roof look in one town.

## What it changes

[The design](../design.md) and [the plan](../plan.md) distinguish the trial from the full Surface stage. `contract/building-form.ts` describes the faces in memory. The bytes on disk stay the same. `engine/stages/ground` makes the faces, `engine/run` and `engine/act` deliver them, and `apps/omnia` draws them. [The local command](../../CONTRIBUTING.md#from-a-survey-to-a-material) puts the survey and the named material files beside the cooked pages. The public build keeps the two tiny worlds.

## How it is tested

`tests/omnia/journey.chip.test.ts` runs the built app on the software chip in both tiny worlds, with made-up surveys. It sets a year on the globe, enters the town, changes the date and goes back. It checks the building counts, the material loaded on approach, detail in the picture and a fresh opening at that material. It needs no live tile service.

`tests/omnia/atlas.test.ts` checks the marker, zoom under the pointer, the date line, poles and tile limits. The stay tests under `tests/run` and `tests/act` check the faces and when they enter and leave. `tests/omnia/ground.test.ts` checks dates, scale and the first face hit. `tests/omnia/matter.test.ts` checks the position of a patch across scales and late replies for an old material.

These checks support [gates 3, 8 and 14](../gates.md). Gates 22 and 23 still test the cook and its directory. They do not cover the extra files. The sweep of pictures, the cost of the whole route on both laptops and the look still need their own proof.
