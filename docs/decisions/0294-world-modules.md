# D-0294. Independent contributions to one physical world

Accepted on 30 December 2026 for [R103](../requirements.md). The owner asked how hundreds of places, regional processes and new assets can be contributed without editing the existing engine each time.

## Decision

Discover inert versioned modules and asset dictionaries in each recipe folder tree. A part chooses an installed kind and version by name. Expand it before the ordinary contract checks, chronology, indexing and cooking. Keep ordinary recipes available alongside it. A module may contribute a district, a physical layer, events, or a combination. There is no module loader in the browser. See [the guide](../handoff/world-modules.md).

Give the author of a new behaviour a reviewed TypeScript file in the cook. Give the author of a new surface a reviewed WGSL file in the kit. Generate ordinary static imports and check freshness. This preserves the folder rules and lets code review see exactly what becomes executable. The software that reads a module never imports a file it names.

A physical map layer can declare its own `surface` in the vocabulary of typical ground. It must be visible in every view. A second declaration in the ground's `under` list is an error. The cook registers that surface with the rules of the parent globe and includes it in their dependency hash. Bodies without typical ground still get the map. The rules for ordinary layers remain unchanged.

A happening at a fixed location can give its search arrival `width` in metres. Its name entry then carries a place and the uncertainty on its date even when its global rank is low. Picking it uses the ordinary date and flight controls. A local ground survey may give an arrival width as well. On Earth a close visit filters incidental captions and suggestions by distance. The first 128 global time marks remain available everywhere. Search can reach the rest. Material lookup skips remote outline pages only when every relevant carrier at the chosen date rules out the current place.

At a local survey edge the ink pass ignores the coverage bit alone when comparing the same land. A small depth separation keeps flat streets above their ground. Neither change resolves a disagreement in street layout between adjacent surveys. Physical layers follow general background maps so that a closer material lookup also finds the local surface.

## Why

The [structural experiment](../measurements/README.md#module-scale) found that one map per feature exhausted the budget of the page holding the planet. In contrast, hundreds of dated events fit the existing indexes. **A unit of authorship must be independent of a unit of drawing.**

Combine only adjacent, compatible, always visible, single-outline physical layers. Match parent, account, lifetime, detail, look, material, state, carrier and every key date. A spherical cap must enclose the full sweep and be strictly disjoint from earlier caps in the batch. Cap lookup uses Cartesian cells to handle the poles and antimeridian. An uncertain, large, crossing or differently timed feature stays separate. Combining preserves shape correspondence and stack order. Every source remains on the original world. Every contributing outline enters the hash of the cooked key.

## What it gives up

Adding data changes a release and requires a new cook. There is no downloading untrusted behaviour. The existing renderer must already support what a kind emits. A new physical primitive still needs engineering review. Registered GPU code adds to the shader library, so one reusable shader should serve a family of assets. A common schedule allows more grouping than independent histories do. One correction can recook its batch. Coverage at a coarse pixel may differ from compositing separate antialiased outlines. Large district populations still increase shared metadata and the number of files.

## What it changes

The [design](../design.md), [author guide](../handoff/world-modules.md), recipe reader, map and happening contract, search index, typical ground assembly, kit surface discovery and search flight. Existing page fields remain readable. No gate, motion rule, page budget or frame target changes.

## How it is tested

The existing verification shares run [discovery](../../tests/cook/installed.test.ts), [composition, ownership and mixed clocks](../../tests/cook/modules.test.ts), [districts](../../tests/cook/district.test.ts), [dated surfaces](../../tests/cook/regions.test.ts), [flights](../../tests/omnia/find.test.ts) and [shader names](../../tests/kit/looks/names.test.ts). The larger synthetic exercise runs separately. It counts actual pages and proves their links and cover. It cannot certify a target laptop's frame rate.
