# D-0008: Strokes live on things, drawings change at bands, ink is drawn at the screen's size

- Date: 28 December 2026
- Changed by: [D-0092](0092-as-sharp-and-as-smooth-as-the-screen.md), which draws space at the size of the screen
- Status: replaced on the ground by [D-0140](0140-ink-and-colour-on-the-ground.md), after the owner had chosen ink and colour. There lines are found in the picture, and nothing changes in bands. What stays: no line slides over its thing, and names are drawn at the size of the screen. [D-0026](0026-the-rules-of-the-ink.md) says what the moving town showed
- Decided by: the designer
- Raised by: review, blocking fix 2 (all three reviewers)

## Decision

**Where strokes live.** A stroke belongs to a thing or to a tile. The cook prepares strokes for the fixed angle, as part of the thing. Only the outer outline of a thing comes from the picture of identities. Every stage therefore also fills in where on the thing each pixel lies, so that a stroke can be tied to the thing from the start.

**Bands and levels.** A drawing changes only at a band. On the ground there are four bands over the nineteen levels: a mark with a name, a built-up shape, blocks, and houses. Between two bands, a finer level refines the same drawing and never replaces it.

**How a band changes.** The finer strokes grow out of the coarser ones, by a match that the cook prepares. It is never a dissolve between two drawings.

**Sizes.** Colour and light are worked at the inner size of the picture: 1280 x 720 as a first target. Ink and names are drawn at the size of the screen. The panel of an M1 MacBook Air is 2560 x 1600, which is 4.4 times as many pixels, and fine lines and names suffer first from being enlarged.

**In space.** Deep space has no surfaces, so there the look lives in the pass for clear things: tone, and lines for orbits and outlines. One world then rests on tone and line alone.

**The picture that every stage fills** must fit the 32 bytes a pixel that WebGPU guarantees for one pass. The trial sets its layout.

## Why

The first engine failed on its look. Its handover says of the last trial: "Its strokes lie on the screen and not on the things, so they slide when the view moves", and "I compared engines on plain boxes, which says nothing about what the final look costs". The plan repeated both. It timed plain shapes, approved stills made in any tool, and first drew a moving inked town in milestone 4.

A still cannot retire a risk that exists only in motion. And the whole picture is drawn at one level of tiles, so a change of level is an event across the whole screen. At one power of ten a second there are 3.3 changes of level a second. Without bands, a zoom would be a dissolve between drawings three times a second.

## What it gives up

Ink worked once on the finished picture, the same for all four stages, which is the cheapest form. The cook now prepares strokes for each band, with a match between a band and the one above.

## What it changes

`docs/design.md`: the new section "The look", "Four stages draw everything", "One surface, from orbit to a street". `docs/plan.md`: milestone 0 gains the moving town and the cloud of the Sun, and its exit changes.

## How it is tested

Gate 20, first on the moving town. Strokes stray at most 0.5 pixel for 95% of cases, and no stroke jumps more than 1 pixel without a cause that the plan of the picture explains. Both marks are proposals. If the town cannot hold them inside the limit for one picture, the look changes in milestone 0, while that is cheap.
