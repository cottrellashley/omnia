# D-0158: The lists of what stands on the ground are cut level by level, and large things lie together

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. It changes [D-0130](0130-what-stands-on-the-ground.md)
- Decided by: the agent that mends the cook, with the agent that writes the contract
- Raised by: the first cook of all of New York with its years since 1624. One page of the directory took 865 KiB for a single date, where 256 are allowed, and cutting the dates in halves never came to an end

## Decision

**Whatever comes out in every picture that shows the ground is kept under tiles of one level.** The ground rises out of the picture from above below a width of 12,000 m, and something is drawn as soon as it is 2.7 of 720 pixels large. So whatever is 45 m or larger comes out in every picture that draws any of what stands there. No picture ever needs the large part of it alone. So all of it lies in the same pages, under the level for 45 m, and the directory begins at that level. On the Earth this is level 9, with tiles that are about 20 km wide. Smaller things are kept as before, by size.

**A tile of a coarser level has no page of the directory, and names nothing.** No picture asks there. If a picture ever did, because its edge takes in more tiles than it may ask about, it would draw nothing of what stands on that ground.

**Each level of the tiles has its own pieces of the dates,** as the maps have since [D-0154](0154-the-lists-of-tiles-are-cut-by-date.md). `starts` in the outside of the body holds the dates on which the shortest pieces begin. `together` says for each level how many of them one page takes together: 1, 2, 4 or more. A tile has no longer pieces than its quarters have. So whoever goes down by the tiles finds the next one in one page.

**The dates are cut where a page of stays begins to serve,** and each piece is as long as every page has room for. A page is to take no more than 192 KiB. Where one date alone needs more than 144 KiB, the pages of that level may take up to a third more than that date does, as long as they stay within the limit of 256.

## Why

- **It fits the city.** NUMBERS
- **Large things lay in thin pages.** A level of its own for each doubling of size, times a band for each length of life, times a stretch of dates, left some 30 things in a page that has room for 512. That is what filled the directory, and not the city.
- **One cut for all tiles was wrong for nearly all of them.** The wide tiles of the city need NN pieces, and the narrow ones need one. Cut together, each narrow tile was told NN times.
- **To halve the dates until all pages have room can go on for good,** where one date alone has no room. Going through the dates once takes a second or two for the city.

## What it gives up

- **The cook now knows the widest picture that shows the ground, and how large something has to be in it.** D-0130 had kept both out of the cook. Whoever raises the 12,000 m or lowers the 2.7 pixels has to cook again. Every build of the page does so, and the key of a pack holds the level. So a pack that was cooked for other pictures is not taken.
- A page of large things holds houses of 50 m beside a tower of 400 m. In a narrow picture both come out in any case.
- One that reaches far, such as a long bridge, makes its page asked for from as far away as it reaches. The page now holds others as well.
- Where a wide tile needs shorter pieces than a narrow one, so do all wider tiles over it, whether they are full or not. There are few of those.

## What it changes

`contract/`: `lives.ts` and `tiles-by-date.ts`. `cook/`: `lives/by-date.ts` is new, with changes in `lives/directory.ts`, `lives/place.ts`, `lives/walk.ts`, `directory/heavy.ts` and `pack/key.ts`. `engine/`: `brain/standing.ts`, `brain/lives-ahead.ts` and `brain/named.ts`. In `docs/`: `design.md`, "The directory". No limit changes.

## How it is tested

- `tests/cook/lives-by-date.test.ts`: over random tiles, no page is too large wherever one date alone has room, and nothing is cut that has room.
- `tests/cook/lives.test.ts`: a town and a city of 40 by 40 km are found again, on any date and in any tile, by whoever reads the directory. The wide tiles of that city are cut by date, and its narrow ones are not. Things of 50 m to 3 km are kept under one level.
- `tests/brain/lives.test.ts`: in random pictures of up to 12,000 m, of the town and of that city, whoever is there is shown and nobody else.
- `tests/brain/named.test.ts`: the pages of both say of each other whether they are there.
- `tests/contract/tiles-by-date.test.ts`: a piece of a wide tile lies whole in the piece of a narrower one that it leads to.
