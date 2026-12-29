# D-0270. Asking for a map while moving

- Date 29 December 2026
- Status accepted for the engine. The placement in Details is assumed.
- Decided by the engine team under R18, R23 and R66
- Raised by the first dated boundary and its account of wages and work

## Decision

Send `{ layers: names }` to the engine with the whole set of optional layers to keep. Validate it before changing the view. A pending visit takes a later accepted choice with it. An explicit link opened afterwards has its own choices. A layer change leaves the pace, glides, target and flight alone. A saved link still opens on a still.

A release can give one pair of outer dates per optional globe layer in `layerDates`. The end is exclusive. Derive those dates from the maps and, for jumps, the first and last nonempty keys. When a ground shares the name, withhold the warning. The page can say when all the maps lie outside the date. Inside those bounds it says only what the visitor has selected. It makes no claim of continuous coverage.

The look `boundary` draws a line at zero distance on the existing grids. A pixel of the picture determines its width. A constant field draws nothing. As one sample of the finest available grid covers about 12 to 33 pixels the line recedes. It carries no material. A request for notes loads separate text only when the layer is selected and Details is open. Dates of observations stand on their own, independent of map coverage.

## Why

Opening a whole view to show a layer cancels movement. A filled map hides the ground it explains. A separate model for each time, theme or question duplicates the same geography. The same outline here serves two years and two questions.

## What it gives up

The existing globe format stores distance grids as well as the recipe. This works for a pilot and costs more than a vector path. Do not add one always-listed layer or one entry in the root per administrative region. A large collection needs a small list of subjects and a spatial and temporal index behind each subject. Two polygons with a shared edge in one distance grid can lose that edge. This first map has a single state. The harbour islands are smaller than the grid at many widths. The map cannot decide a legal jurisdiction for an address.

## What it changes

[Design](../design.md) describes the release, the layer action and the notes. The change extends version zero with optional dates, with no change to a saved link or the format of a map tile. The [handoff](../handoff/the-real-earth.md#optional-boundaries-and-what-they-explain) gives the files and checks.

## How it is tested

[Actions during a visit](../../tests/run/layers.test.ts), [the page](../../tests/omnia/omnia.chip.test.ts), [the edge of a sheet](../../tests/draw/close.chip.test.ts), [calendar cutoffs](../../tests/content/boundary.test.ts) and [dated observations](../../tests/omnia/knowledge.test.ts) exercise gates 1, 6, 10 and 11. No gate changes. Speed on the two laptops is unknown.
