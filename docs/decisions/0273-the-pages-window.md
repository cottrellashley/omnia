# D-0273. Pages lives in a window beside the universe

- Date: 29 December 2026
- Status: accepted for the separate window and its four layouts. The first layout and controls are proposed.
- Decided by: the owner for the window, the site authors for the first controls
- Raised by: [R70](../requirements.md)

## Decision

Pages is an optional part of the site. A reader can follow the thing in view or keep reading while travelling elsewhere. Links, the reading trail and the controls of a figure stay in Pages. The engine still decides what is present and draws the world. It receives the space available to it.

A half gives the universe the other half. Free placement covers part of the whole picture. Full screen keeps the last viewport behind the reader, so the same dock can return without a resize. The first visit opens on the right. On a narrow screen the halves run from top to bottom. The browser can remember placement. It keeps reading history only for the visit.

## Why

The owner wants to study a subject in depth as in [context-space](https://github.com/cottrellashley/context-space). Someone reading about the tilt of the Earth may want to travel to the Moon without losing the example. A separate reading trail and a separate clock for the figure allow this. Opening Pages never sends a command to travel.

## What it gives up

One window can show one article at a time. A dock costs half the room for the picture. A floating window can cover a label. While the view is travelling the reader waits for the next subject to settle. Where the notice cannot identify the specimen, the page keeps the last named step.

## What it changes

[The design](../design.md#what-sits-on-top), [the handoff](../handoff/pages.md), the site in `apps/omnia` and its tests. The engine contract, cooked records and limits stay the same.

## How it is tested

[Tests of placement](../../tests/omnia/placement.test.ts), [the subject](../../tests/omnia/subject.test.ts) and [the site in a browser](../../tests/omnia/omnia.chip.test.ts) exercise the boundary in [gates 10, 11 and 13](../gates.md). They leave the wider promises of those gates open.
