# D-0282. Carry the relief with the land

Accepted for implementation on 30 December 2026 under [R88](../requirements.md). This extends [D-0281](0281-height-surveys.md) where generated ground used to replace a ridge and where the modern picture ends.

## What went wrong

A close view could keep all the right tiles in memory and still draw a field over a whole mountain. The ground pass stopped consulting its parent when the colours finished matching. The tile weights also fell to zero at the closest scales. Further back in time the plate sheets took over from the dated picture and never consulted the survey.

## Decision

Use one optional [height field](../../kit/shaders/elevation.wgsl) for the surface, generated cover and site tests. Keep its finest level resident as the visitor approaches the ground. Where the ground is land, let the survey decide its own weight even when only the coarse colour picture is available between dates. Decode neighbouring heights before interpolating them. Otherwise filtering two bytes independently can put a line across the slope every 128 metres. Below the sample spacing, add stable texture anchored to the body. A change of tile or zoom must not move a crack across the rock. Generated woods and houses use slope and height, with the same decision for the object and its cast shadow. A recorded house keeps its own authority.

At Everest a high-resolution input row put a sample at −878 m between 7,795 and 7,804 m. The tile decoder at levels 10 and up interpolates an isolated excursion only where both neighbours differ from it by at least 4,096 m and agree within 160 m. [A test](../../tests/run/terrarium.test.ts) protects a genuine step. This narrow display repair can miss larger voids and errors touching a tile boundary.

Build only the survey code a world can use. In a first trial the software renderer lost its graphics device while compiling even a world without terrain. A world without a height provider gets no survey resources or sampling, and a tile-only surface needs no global or historical lookup. The application with all three sources still draws from all three. Exercise each path on the same browser.

The application can supply a whole-body grid and a sequence of regional reconstructions alongside the tile reader. They have separate [readers](../../engine/run/terrarium.ts) and [arrival weights](../../engine/stages/surface/atlas.ts). Failure or a wrong byte count leaves the other sources in play. Read the historical file only on entering its range. Hold only the two neighbouring dates on the graphics chip. Interpolate supported height and support together across space and time. A missing value has zero support. A height of zero has full support.

Use the coordinates of the sheet that wins at the pixel. Aim the detailed tile requests at the plate under the eye, including when another plate carries the pin. Use the rotation once, even while the dated picture fades. Ice, shores and which plates exist come from the existing clock and maps. The global grid spans both poles and the ocean floor. The modern sea receives depth shading at regional distances. No historical seabed reconstruction is implied.

## What this buys and costs

The [Earth application](../../apps/omnia/world.ts) adds a [4,665,600 byte global survey](../../tools/earth/world_relief.md) and [7,063,200 bytes of reconstructed heights](../../tools/earth/relief_ages.md). The two dated texture layers use another 259,200 bytes together, in addition to the global texture, the tile pool in D-0281 and staging space. All figures are payload sizes before any transfer compression. Extra sampling and close surface work still need the laptop checks. Keep the earlier privacy warning for the external tile service.

[Coverage and limits](../handoff/earth-detail.md) vary by source. The older maps constrain regional height. A modern ridge provides a motif where the model supports high land. Its form weakens as the dates recede and evidence runs out. Rock, ground snow and light are illustrations. Terrain shading and the screen visibility of generated objects do not redefine a collision surface, the historical record or the address of a material.

## Checks

- [Grid sizes and hashes, support and both directions of time](../../tests/draw/atlas.test.ts).
- [Tile reuse down to close detail](../../tests/draw/relief.test.ts) and [a ridge crossing a tile join](../../tests/draw/relief.chip.test.ts).
- [A moving sheet without a modern picture](../../tests/draw/plate-relief.chip.test.ts), including a control plain, slot replacement and a return to the starting date.
- [Visual routes](../handoff/landscape.md#follow-the-land-back-in-time) for the ridge, ice and moving plate. No hardware gate or photograph threshold changes.
