# D-0185: The look of an age that is over is loaded when it is asked for

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It narrows [D-0155](0155-the-coarse-look-on-earlier-dates.md)
- Decided by: the agent that brings the block through time
- Raised by: change 0021. The Earth has 15 maps for its past. With 24 KiB for each of them the first page of the Solar System came to 454 KiB, where 128 is the most

## Decision

**A map that has ended before the present has 2 KiB in the page of its parent, and not 24.** Where its look on its last date takes more, the page of the parent holds nothing of it. All its dates are then on pages of their own, up to the end of the map.

A map that is there in the present still has 24 KiB, and its last date is always inside.

The 2 KiB are a proposal. They keep a small globe with one plain map as it was.

## Why

- **Most views are of the present,** and whoever comes to the Solar System of today should not wait for the coasts of Pangaea.
- **Whoever goes to that age asks for one page more,** as for any earlier date of a long history.

## What it gives up

- The first picture of an age that is over needs one more answer, at its last date too.

## What it changes

`cook/outside/looks.ts` and `cook/map/sheets.ts`. D-0155 says so.

## How it is tested

`tests/cook/looks.test.ts`: a map with rough coasts that ends before the present has nothing in the page of its parent, and one that is there today has its last date in it. From afar both show what their recipes draw.
