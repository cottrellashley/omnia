# D-0289. Sharing a waiting destination

- Date: 30 December 2026
- Status: accepted for implementation
- Decided by: the engine team
- Raised by: [R90 and R99](../requirements.md) and the journey in [D-0284](0284-when-the-way-in-opens.md)

## Decision

Keep the visible View in the existing link format. While the requested destination waits, add one optional `intent=1.` followed by the escaped link of the requested View. Within it, `full` can hold the width in metres to recover as the whole grows. A waiting place also keeps the optional [tracking choice](0285-earth-continuity.md) in `intent.tracking`. The choice of land or coordinates can survive an unmapped location or a turn away from the ground. Both dates retain every digit. Each link still opens at rest. A control can read the pair with `readVisitLink`, supply both to `open` and save them from the same `Shown` notice with `visitLink`.

A place can need a plate outline from its original date. While it is outstanding, `Shown.intentPending` tells the page that time must wait for the answer. This temporary status belongs to neither view in the link. Offer a way to keep fixed coordinates even while the ground controls are hidden. Choosing it cancels any outstanding date request, as it does on the ground. The visitor can then choose a date again.

The visitor can turn or change time while waiting for a branch. On crossing back, use the requested place and width, the present direction in the sky and the new date. Choosing another destination releases the request. Both views must pass the release and access checks. Only the appropriate surrounding view can carry a waiting destination. A nested intent or an unknown version is an error.

Allow a release to identify kinds of `branch swarms`. Each named child of such a group opens at its own start. The cook derives the latest applicable start for each descendant from the tree and the lifetimes. This makes search and clicks agree while a page is loading. Existing rules for what stands in for an absent object continue within an open branch.

An opening marked `source: 'link'` may redirect an individual distant body to the nearest allowed ancestor. A distant pick or retained click is cleared. The engine reports the change and the page explains it. The system takes its ordinary arrival width if needed. The link retains its date, sky angles and theme. A direct choice or a hidden stellar target remains invalid.

## Why

A link to the early universe alone could not distinguish a return to a place on a plate from a return to a different galaxy. A link to a star used to leave the visitor at the release's default view. A galaxy inside a cluster could become reachable as soon as the cluster began.

## What it gives up

Saving a waiting destination can nearly double a link and discloses the requested location as well as the visible one to its recipient. Older readers see the surroundings alone. An old link with no destination cannot recover one. A stellar redirect discards offsets tied to the surface of the former subject.

## What it changes

The [release](../../contract/release.ts), [links](../../contract/link.ts), [controls](../../engine/act/actions.ts), [opening checks](../../engine/run/reopen.ts), [page address](../../apps/omnia/address.ts) and [deep-space handoff](../handoff/deep-space.md). See the [journey and examples](../log/2026-12-30-waiting-destinations.md).

## How it is tested

For [gates 1, 2 and 21](../gates.md), check [exact links](../../tests/contract/link.test.ts), [old addresses](../../tests/omnia/address.test.ts), [lost workers](../../tests/act/engine.test.ts), [a cooked visit](../../tests/run/navigation.test.ts) and [the sky release](../../tests/content/navigation.test.ts). These focused checks cover navigation. They do not establish the picture or speed gates.
