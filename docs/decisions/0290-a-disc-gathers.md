# D-0290. A disc gathers

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R91 and R99](../requirements.md)

## Decision

A glowing disc without a hole, arms or dimming can give `assembly` as an increasing list of dated shares. Zero starts the first infall. One leaves a settled disc. Omission keeps the existing diffuse light. The amount of light still follows `there`. The cloud seed and assembly at the requested date give up to four inclined paths in units of the current disc radius. A group takes some light from the diffuse disc, concentrates it, stretches into debris and returns the light.

Each bound group splits its power between one extended envelope and three fragments. A conservative sphere about a ray segment skips a group only when their enclosing spheres cannot touch. The same filtered billows as the rest of the gas move in the orbital frame of each group. Their contrast preserves mean light statistically. The compact profiles before that texture have unit integral.

For a pair of ragged arms, turn some of the unresolved light of the smooth stellar disc into a bar that follows the pattern. The angular average of the change is one at every radius.

For a generated star, integrate the smooth height profile of the broad dust disc and its matching spiral layer from the star to the eye. Use the middle of each column by optical depth to sample the radial profile and the arm contrast. Account for light already assigned to points before absorption. The observed catalogue keeps the light already measured at the eye.

## Why

The same cloud can brighten while still accreting or fade as it settles. A separate history lets it do both. Geometry in the frame of the disc gives the same path when seeking in either direction. The group cores and streams have compact support. [The volume shader](../../engine/stages/space/glow.wgsl) integrates through each ellipsoid analytically within a step, so a thin group can survive a long step. Each group takes 48 bytes. The existing storage binding has space for 9,216 additional bytes at the maximum of 48 clouds. The count of rays, steps and point slots stays the same.

## What it gives up

These are illustrative paths. They supply no measured progenitor identities or merger tree. The bar follows the gas pattern and has no independent orbit. Dust in the glow keeps its fine billows. For points the two smooth columns can miss small opaque knots or several arm crossings along one grazing ray. A ring or a lone lane without matching broad dust only affects the glow. Timing on the reference laptops remains open.

## What it changes

The [design](../design.md), [handoff](../handoff/deep-space.md), [cloud reader](../../contract/clouds.ts), plan, space stage and [Milky Way](../../content/cosmos/milky-way.yaml). The [log](../log/2026-12-30-a-disc-gathers.md) records the inspection route.

## How it is tested

For [gates 1 and 2](../gates.md), the [bad recipes](../../tests/contract/bad/clouds.yaml) check the permitted sources and order. [Disc history](../../tests/content/galactic-dust.test.ts) checks the handover to the arms. [Infall](../../tests/draw/infall.test.ts) checks support, inclination and light shares. [Storage](../../tests/draw/matters.test.ts) checks the dust columns and a rewind through the same buffers. The [chip suite](../../tests/gpu/space.chip.test.ts) exercises the native passes.
