# D-0279. One dated landscape at several distances

- Date: 29 December 2026
- Status: accepted for implementation. Appearance and laptop performance remain open
- Decided by: the team implementing [R84 and R85](../requirements.md#how-the-parts-serve-the-goal)

## Decision

Keep the source of a change separate from its pictures. Use the existing regional map and town histories at the date of the View. Let the chip suggest a district at a distance. Give the ground builder the same reach curve and seed when houses come into view. Give surveyed places precedence. Use the specific farmed share named by the recipe. A town, pasture and field have different meanings even if all three share a page.

Keep the optional index for contributors separate from the path of a picture. It can answer several independent questions for a subject, including across a revision. A specialised renderer can use compact columns directly. It need never construct a claim object for each window, leaf or person. See [the handoff](../handoff/landscape.md).

## Why

A single frame can include more roofs than there are pixels. [Unreal's distant representations](https://dev.epicgames.com/documentation/unreal-engine/world-partition-hierarchical-level-of-detail-in-unreal-engine) group distant objects. Here a small, dated description of the district replaces the need to draw each house. [Cesium's selection algorithm](https://cesium.com/learn/cesium-native/ref-doc/selection-algorithm-details.html) relates refinement to projected error and available detail. We keep a readable parent picture and restrict work to visible patches. [Terrain clipmaps](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry) show how a shared transition region can hide level changes. Here the map and generated ground have a span in common.

Use the existing table after the tiles have taken their places. A 16 by 16 grid carries one bit per nearby town per cell. With 32 towns, a header of 8 words, 256 masks and 12 words per town use at most 2,592 bytes. The 16 by 16 field window has two endpoints and eight header words, or 2,080 bytes. These are bounds on the extra words per eligible globe, before any transport overhead. There are no new asset files, texture bindings, passes or WebGPU buffer allocations for these two drawings. A full table simply leaves the source map alone. No frame time is inferred from these sizes.

## What it gives up

This is regional evidence. Some small settlements disappear at the budget limit. The quarter pattern suggests density and general direction. Surveyed streets, field boundaries, exact hillsides and every historical coastline require better data. A map change can still show where finer geometry differs. Shading and tiles cost work on the chip. The owner checks the look and the laptops settle the budget.

## What it changes

The [design](../design.md), [look](../look.md), [change module](../handoff/earth-change.md), town lookup, generation and the engine's plan and drawing. Cooked geography keeps its layout.

## How it is tested

For gates 1, 2 and 4, [dated settlements](../../tests/brain/settlements.test.ts), [changing fields](../../tests/contract/known-ground.test.ts), [pictures](../../tests/draw/from-above.chip.test.ts), [generated streets](../../tests/content/typical-towns.test.ts) and [independent histories](../../tests/act/participation.test.ts) exercise seeks, rewind, close approaches, masks and overflow. Gates for speed, visual quality and all crossings remain separate. No limit or approved photograph changes here.

## Several tiles can need the same unfinished input

A harbour visit exposed repeated unpacking of the same map. More source maps can be needed at once than there are places in the cache. An unfinished request used to be evicted to make room for the next request. A second caller could then start another copy of the first one. This is especially expensive while drawing many ground pages together.

[The worker](../../engine/load/fetcher/shared.ts) now shares an outstanding read by page name until it resolves or fails. Only completed results take one of the 24 retained places. The caller that started a cancelled read sees its failure. Other callers can retry with their own requests, sharing again. This leaves the network and memory limits, timeouts and fallback pictures unchanged. Live work still uses memory until it completes. [Tests](../../tests/load/shared.test.ts) check more simultaneous inputs than retained places, reuse, eviction and recovery.

## The requested ground has first claim on the available places

A temporary page used to count against the limit before the engine chose which generated pages to ask for. On a return to an earlier year, a temporary cover could finish fading after the loader had finished asking. The picture would then need a different page, and the address could stay on the later year. [Page selection](../../engine/brain/standing.ts) now reserves places for the requested date first. A borrowed page can use only a spare place. This can leave a little more of the parent map showing during a seek. The limit stays the same. [The rewind check](../../tests/run/made-rewind.test.ts) exercises a stationary camera during the handover.
