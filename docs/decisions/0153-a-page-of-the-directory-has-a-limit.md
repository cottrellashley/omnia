# D-0153: A page of the directory has a limit

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent on the build
- Raised by: the thread that joined the parts of the engine. A page of the directory lists every date on which one of its tiles changes, and nothing said how long that list may be

## Decision

A page of the directory takes 256 KiB or less once it is unpacked. The number is a proposal. The cook refuses a larger page. Its message names the thing, the map and the tile, and says of each layer how much it takes and how many dates it lists. For what stands on the ground it says how many pages are named.

The limit goes by the unpacked size, for two reasons. The page lies open for as long as anybody looks there, and that is what fills the memory. And two machines may pack a page to different sizes, while the unpacked page is the same on both.

## Why

- **It fits what there is.** The heaviest page of the two tiny worlds takes 205 KiB. It is one of tiles, in the first world. All their pages that are not of tiles take less than 7 KiB. The made-up town of 100,000 has one of 125 KiB, which names 169 pages of what stands there.
- **It fits the memory.** Read into objects, that page takes 0.33 MB, so one at the limit takes about 0.4 MB. A picture needs 20 pages of tiles at most ([D-0060](0060-small-pages-of-the-directory.md)). Those are 8 MB, and the directory and the indexes have 48 MiB.
- **Nobody would have heard of it.** A map with ten times as many dates makes pages that are ten times as heavy, and the engine would only have become slow.

## What it gives up

- About 75 dates fit where a map changes in all 16 tiles of a page on each date. A longer history of a whole globe is refused today. The list then has to be cut by dates, as the outlines are ([D-0150](0150-outlines-are-cut-by-dates.md)). That changes the address of a page, and waits until a real world needs it.
- A page with all that lies in a thing has a limit of its own, on what comes over the line. Nothing limits what that takes unpacked. The heaviest one takes 184 KiB.

## What it changes

`docs/limits.md`, "The line". `cook/directory/heavy.ts`, `cook/page.ts` and `cook/release.ts`. No page of the tiny worlds changes.

## How it is tested

`tests/cook/heavy.test.ts` holds the message for a page of tiles and for the other sorts, and that a world with such a page is not cooked. It serves gate 8.
