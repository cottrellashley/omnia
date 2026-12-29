# D-0276. Dated geography in a View

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent implementing the owner’s distinction between contributions
- Raised by: [R79 and R80](../requirements.md#how-the-parts-serve-the-goal)

## Decision

Give small contributions to a View a closed, versioned [data format](../../contract/geography.ts). A point, open line, simple region or timed track has a lifetime. The public engine helpers [read and sample it](../../engine/act/dated.ts) and [project it](../../engine/act/geography.ts) against a picture’s surface. A caller chooses which module to show and which body to put it on. The helpers need neither a running engine nor a second clock. They add no fields to a release, action, link or notice. A site that never asks for this View needs no geometry from these files.

Use the release calendar. Include a start and exclude an end. Only a track permits interpolation, at a steady angular speed on each short great-circle arc. A region changes by replacement. Clip the fill to the visible globe and window. Draw the actual edges separately so the horizon never becomes a frontier.

In the site, keep the reader, grouping, colours, visits and loading policy separate. A local file can supply plain words. It cannot supply code or commands. Reserve its own namespace even when it claims the id of a published collection. An explicit visit uses the normal public controls. The [contribution guide](../handoff/contributions.md) distinguishes local use, editorial publication and changes to a shared world.

## Why

A life, an order of battle and the jurisdiction of a law share geographic operations. The motion of debris after a collision needs different work and different evidence. Forcing each through the other’s representation would obscure the claim and put costs on unrelated visitors. Keep the original [rule about time](0029-the-laws-are-authored-once.md) and the [picture boundary](0275-showing-a-surface.md).

## What it gives up

The current reader bounds a module to 500 features and 5,000 positions. It validates simple rings inside a hemisphere. It accepts whole-day evidence and does not express holes, continuous frontier deformation, uncertainty intervals or motion along an unknown route. A local file lasts for the tab session. These are design choices, with performance still to be checked on the two laptops. There is no multi-author publication service.

## What it changes

[What sits on top](../design.md#what-sits-on-top), the geography contract, engine helpers in act, and the History and Pages interfaces in the site. The underlying globe and the lit-ball photograph are unchanged.

## How it is tested

[Time and validation](../../tests/omnia/dated.test.ts), [projection](../../tests/omnia/geography.test.ts), [the life form](../../tests/omnia/life.test.ts), [the catalogue](../../tests/omnia/collections.test.ts) and [the real View in a browser](../../tests/omnia/history.chip.test.ts) cover arrival, clipping, transitions, rewinds, independence and local import. These give evidence for [gates 4, 11 and 13](../gates.md#the-twenty-three-gates). Gate 13 still requires examples built without further engine changes. No pass mark changes.
