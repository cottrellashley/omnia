# D-0288. A web gathers and a cloud can carry prepared fields

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R89, R91 and R99](../requirements.md)

## Decision

A web may give `gathering`, an ordered list of nondecreasing shares by date. It is 0 at the scattered starting positions and 1 at the positions of the mature web. The older rule applies when the list is absent. The separate `there` governs light. Cooling, fading or the replacement of a population must never pull the matter back out of a knot. Gas and stars intended to share a web use the same scale, seed and gathering keys.

Choose the destination just once per seeded candidate by the existing bent grid rule. Split its displacement into three perpendicular components. With a fraction u left to travel, the residual across the sheet is u⁵, across the thread within the sheet u², and along the thread u. This is an illustrative motion model. The final point, the maximum distance used for culling, the identity of the member and the rule for its luminosity all survive. The gas reuses the prepared three-dimensional maps of sheets, threads and knots. As filaments thin, their light per unit area rises. Gas density is an approximation to the changing distribution. The renderer does not integrate fluid flow.

A luminous ball can give a `field` of two to twenty dated temperatures and up to as many relative intensity grids. The first and last keys carry grids. Other keys can update the temperature alone. The first temperature agrees with the light of the cloud. Each grid is 16 samples on each of three axes in the co-moving bounding cube. X varies fastest. A character in [LEVELS](../../contract/fields.ts) encodes intensity from 0 to 2 in 64 equal levels. A cube is a sampling domain only. The cloud's finite radial profile supplies its support and the sample coordinates stay inside the texel centres.

The plan finds adjacent keys for temperature and for spatial structure separately. The stage packs the two grids as a pair of eight-bit channels, samples the pair once per step in that cloud and interpolates by date. No upload is needed while the same two grids occupy that slot. The maximum texture storage is 384 KiB, with 8 KiB uploaded per changed pair. An ordinary volume avoids this fetch. No picture waits on a simulation or a network response.

## Why

The native projection has several scales of structure, deep views, a brightness distribution constrained by counts, and a route into named galaxies. The Continuum experiment showed why travel itself matters when the first lights appear. Use its staged collapse in the actual volume. A view can start halfway through, reverse repeatedly and return directly. Stored temperature keys are cheap even when a complete new density field would be wasteful.

## What it gives up

The three scales are statistical representations with different seeds. A point in one is not an identified ancestor of a point at another scale. The near-field experiment's 50 Mpc periodic simulation stays separate. The [early field](../../content/cosmos/first-light.json) is a coarse synthetic realisation with enhanced contrast. It does not resolve atoms or describe an observer's microwave sky. The [log](../log/2026-12-30-one-sky.md) gives the calibration and what is illustrative.

## What it changes

[Design](../design.md), [deep space](../handoff/deep-space.md), the cloud and spread readers, the CPU and shader rules for a web, the space stage and the two content records of the young universe. The fields are optional. No earlier release requires them. A new world and the engine that reads it are published together.

## How it is tested

Gates 1 and 4 apply. [Web geometry](../../tests/contract/webs.test.ts) checks bounds, bends, progression and exact reversal. [Recipe checks](../../tests/contract/swarms.test.ts) reject malformed fields and backward gathering. [The content tests](../../tests/content/web.test.ts) hold the four populations at each scale together. [Expansion](../../tests/content/expansion.test.ts) checks temperature, dates, packing and field coverage. [The software chip](../../tests/gpu/space.chip.test.ts) compares intermediate positions with the CPU rule and exercises slot reuse across a jump and rewind. The cost on the reference laptops still needs a Gate 16 run.
