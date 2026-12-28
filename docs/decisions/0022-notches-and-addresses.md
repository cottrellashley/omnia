# D-0022: A page is notched at its dates, and a page of the directory is found by its address

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It replaces how dates reach the chip in [D-0003](0003-exact-time.md) and [D-0015](0015-exact-time-in-words-and-numbers.md), and how the directory is found in [D-0006](0006-the-directory.md). [D-0032](0032-the-directory-cover-and-the-record.md) lets the root name the pages on the way to the first view, and no others. The page of a tile has no notches, because it holds one date only ([D-0023](0023-pages-and-grids-of-distances.md))
- Decided by: the agent that builds the changes
- Raised by: a search for faults in the merged plan, before the cook and the brain were built. Both faults were shown with numbers

## Decision

**The chip gets no dates.** A page lists every date that it speaks of, exactly, each once and in order. These are its notches. What the page holds names a date by the count of its notch.

- The brain finds the notch that the date of the picture has reached, by one short search. The chip gets the count of that notch.
- What starts at one notch and ends at another is there where the reached notch is no less than the first and less than the second. All three are small whole numbers, so the chip compares them exactly. No date is ever refused.
- Where the chip blends two keys, the brain works out the share that is gone between them from the exact dates, and hands over one number from 0 to 1. Only the blend is rounded, and never whether something is there.

**A page of the directory is named by the hash of its address.** The address is the release, and what the page speaks of: the root, one thing in the tree, the tiles of a map below one tile, or a piece of an index. So whoever knows what to look up works out where it lies. At its head such a page repeats its address, and gives the hash of all that follows. An answer that is wrong, or cut short, is found out by the two.

**A page of content is named by the hash of what it holds,** as before.

**The root of a release does not grow with what is in the block.** It holds what is true of the whole release, and names no other page. It is found by its address too.

**One tile can need no page.** The directory says from when to when a page serves a tile, from when to when the layer covers all of it, and from when to when nothing of the layer is there.

**A release that has been published is never cooked again under the same name.** Its directory lies where the old one lay, so the two could be mixed.

## Why

- **Dates.** The first form counted dates in units from an epoch, and allowed 16,777,216 units either way. The date of a picture is hardly ever a whole number of units from an epoch, so it was refused, and a finer unit did not help. In the first tiny world the first two keys of the ice lie 36,524,250 days apart. Nothing between them could have been drawn.
- **The directory.** The first form named every page by the hash of what it holds, kept the root small, and promised any page within two requests of the root. Those three cannot all hold, because the root must then name every page of the directory. One page of the directory covers a tile and the three levels below it, which is 85 tiles. A globe of the Earth's size, cut to 76 m a pixel, needs 394,758 such pages, and their names alone take 12 MiB. At 4.8 m a pixel it needs 101 million, and 3 GiB. The tiny worlds have so few tiles that the gate would have passed on them.

## What it gives up

- A page of the directory can change while its name stays. So a browser may keep one for good only where its release will never change. That is what the last rule above is for.
- Every date in a page is written out exactly in its header. A page with very many lives has to write them as differences, or be cut shorter.
- Two entries that are blended by the same page need shares of their own where their keys differ, and the brain works out each.
- `onChip`, which change 0002 built, is taken out.

## What it changes

`contract/time/notches.ts` is new, and takes the place of the small numbers that change 0002 built. `contract/pages.ts`: the two sorts of header, the address, the names, and the entries of the directory. `contract/outside.ts`: what a parent holds of a child, with the page of what lies in it. `docs/design.md`: "Exact time and the line of time", "One surface, from orbit to a street" and "The directory". `docs/gates.md`: gate 23. `docs/glossary.md`. The pages of changes 0002, 0003, 0008 and 0010.

## How it is tested

- For 10,000 random dates, and one tick before, on and after each of 200 notches, what the notches say is there equals what the exact dates say.
- The share is compared with exact fractions, and never goes back while the date goes on.
- Every address gives a name of its own. The name of a root is held to a fixed answer, because a page that moved could not be found.
- Gate 23 now asks for a root that is no larger for a globe with more tiles.
