# D-0150: The outlines of a map are cut by dates

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. Since [D-0260](0260-a-ball-leads-down-everywhere.md) a page also holds the layers that say what the ground is made of. It replaces what [D-0023](0023-pages-and-grids-of-distances.md) says of one page for all the outlines of a map
- Decided by: the agent that mended the cook
- Raised by: a review of change 0008. The page of outlines held every key of every layer that moves, and nobody weighed it

## Decision

**The outlines of a map lie in as many pages as they need, one after another in time.** The outside of the map names them as a list of dates and pages. Each page serves from its date until the next one begins, and the first begins with the map. `pageOfOutlinesAt` in `contract/outlines.ts` finds the page for a date.

**A page tells everything that shows in its stretch.** So it begins with what each layer has shown for some time already. Whoever knows the plates at one date needs one page for it, however many layers move.

**A page of outlines is 128 KiB or less over the line.** That is a proposal, as every limit is until a laptop has measured it. It is the size that the trial "Unpacking in a worker" times, and that of the first page of a thing just chosen. The cook takes one date after another into a page, for as long as the outlines in it take no more than 128 KiB before they are packed. Where the outlines of a single date take more than 128 KiB even when they are packed, the cook refuses the map. It names the date, and says how much each layer weighs.

**The proof of cover holds the list to the recipes.** A page that is left out, or that is to serve from another date, is found.

## Why

- The page is asked for when somebody begins to move the date, and the plate under the eye is not known before it is there. A made-up world with 12 plates, 1,500 corners on each and 10 dates had one page of 1.2 MB. The first picture of all may take 1.5 MB. Now it has 11 pages, and the largest takes 118 KiB.
- How small a page is packed may differ between two machines, and both have to cut in the same places. Otherwise the pages would have other names on each, and gate 22 would fail. So what counts for the cut is the size before it is packed.
- A page for each key and layer was the other choice. The outside of a map stands in the page of every thing that lies on its body, and each name in it takes about 25 bytes that do not pack any smaller. With pages that are filled up, a map with light outlines still names one page.

## What it gives up

- **The outlines of a real coast at one date can still be too heavy.** At about 7 bytes for a corner, 128 KiB holds some 18,000 corners, over all plates and layers that show at one date. A fine coast has hundreds of thousands. Such a map is refused for now. It needs outlines on this page that are coarser than those of the tiles, or a cut by place as well. That has to be settled before the first real coast is cooked, in milestone 2.
- A layer whose outlines stay the same is written again on each page that another layer makes necessary.
- Whoever moves the date across the start of a page needs the next one. Its name is known beforehand, so it can be asked for early.
- A recipe that gets one more corner at an early date can move the cuts after it. Then those pages come out with other names too.

## What it changes

`contract/`: `outlines.ts` and `outside.ts`. `cook/`: `outside`, `release.ts`, `cover/proof.ts` and `directory/reach.ts`. `docs/limits.md`, "The line". The pages of changes 0008 and 0012.

## How it is tested

- A map with nine heavy coasts and a second layer with its own dates is cooked. No page is over the limit. At each date of a key, and a nanosecond before it, the page for that date holds what every layer of the recipe shows then.
- A map with 40 light keys has one page.
- A map that is too heavy on one date is refused, with that date and the weight of each layer.
- A page taken out of the list, and one that begins a nanosecond late, are each found by the proof.
- At 1,000 random places and dates of each tiny world, the outlines give the plate that the oracle of plates names.
