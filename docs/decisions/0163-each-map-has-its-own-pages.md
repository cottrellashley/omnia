# D-0163: Each map has its own pages of the directory, and the room for them goes by bytes

- Date: 28 December 2026
- Status: accepted. The 40 MiB are a proposal. They are 36 since [D-0114](0114-which-thing-leads-down.md), because samples of matter need room as well
- Decided by: the agent that makes the order of loading faster
- Raised by: a review of the brain. On a globe with six maps a picture needed up to 69 pages of the directory, and the question was whether one page could serve all the maps of a body

## Decision

**Each map keeps its own pages of the directory.** A page speaks of 16 tiles of one map, with all the layers and plates in it, as before.

**The engine keeps as many pages of the directory as fit into 40 MiB.** Until now it kept 128, whatever they weighed. A page that is read into objects counts as 1.8 times its bytes unpacked. The page that was in use the longest time ago goes out first, and none that a picture rests on goes at all. The other 8 MiB that [limits.md](../limits.md) gives the directory are for the 32 pages with things and with outlines.

**The limit of 64 pages holds for each map.** It counts both levels that a picture mixes, and all the plates in the map. A body with several maps needs as many pages as its maps need together.

## Why

**The old room was too small, and nobody would have been told.** What a picture rests on never goes out. So where a picture needed more than 128 pages, the rest found no place and was never asked for. That picture stayed coarse for good. These are pages of the directory for one picture, on globes where each map has as many plates.

| Globe | In the middle | For 95% of pictures | The most |
|---|---|---|---|
| 1 map on 6 plates | 7 | 30 | 38 |
| 3 maps on 6 plates | 21 | 90 | 114 |
| 6 maps on 6 plates | 42 | 180 | 228 |
| 2 maps on 15 plates | 14 | 58 | 80 |
| 4 maps on 15 plates | 28 | 116 | 160 |

Each row is from 600 random pictures. With one map, 500 pictures on 52 plates needed 47 pages at most, and 200 on 150 plates 53. So the limit of 64 for a map holds. These are counts and not times.

**One page for all maps would save next to nothing.** The pages of a picture are asked for together, and the loader lets some 95 of them be under way from the start. So their number adds no round trip. Their bytes are the same in both ways, because nearly all of them are names, and names do not pack. This was worked out with the gauge of the loader and pages packed as the cook packs them. It is an estimate, and no real line took part.

| Until the pages of a heavy picture are here, on 30 Mbit/s and 60 ms | A page for each map | One for all |
|---|---|---|
| 3 maps, 7 sheets in each, on one date | 90 pages, 131 ms | 30 pages, 126 ms |
| 6 maps, 7 sheets in each, on one date | 180 pages, 203 ms | 30 pages, 188 ms |
| 4 maps, 16 sheets in each, on five dates | 116 pages, 895 ms | 29 pages, 881 ms |

A sheet is a layer, or what one plate carries in it.

**And it would cost something.**

- A page may take 256 KiB. In the last row the page for all maps takes 666.
- A map of its own is the remedy for a layer that changes far more often than the others ([D-0154](0154-the-lists-of-tiles-are-cut-by-date.md)). With one page for all, every map would be cut on the dates of the busiest one.
- Whoever changes one map would change the pages of all the others.

**Bytes are what fills the memory.** An ordinary page of the two tiny worlds takes 13 KiB unpacked, and the heaviest that the cook allows 256. In 40 MiB there is room for 88 of the heaviest, or for some 1,700 ordinary ones. Counted in Node on a machine in the cloud, pages of 3 to 290 KiB took 1.6 to 1.8 times as much once they were read.

## What it gives up

- **A picture can still need more than there is room for,** where several maps with long histories meet. The 228 pages of six maps fit if they take 100 KiB each or less, unpacked. Beyond that the picture stays coarse, as before. The cook does not warn of it.
- A page has to be asked for before anybody knows how heavy it is. So one is asked for only while the heaviest would find a place, and the last half MiB stays empty.
- An author who gives every layer a map of its own makes more requests than needed. Layers that change at the same pace belong in one map.

## What it changes

[limits.md](../limits.md): "The line". `docs/design.md`: "The directory" and "The fixed room". [D-0054](0054-the-engine-is-joined.md) and [D-0162](0162-the-circles-and-the-pages-of-a-picture.md): their status. In the code: `engine/plan/room.ts`, `engine/brain/room.ts`, `engine/run/pool.ts` and `engine/run/held.ts`. A page of the directory now says how large it is when the fetcher hands it over, in `engine/load/fetcher/cooked.ts`.

## How it is tested

- `tests/run/held.test.ts`: every page finds a place that a picture needs of a globe with six maps, each with six plates of its own. With the old room, 28 pages found none.
- `tests/brain/room.test.ts`: the table that goes by bytes is held against a slow one. It never takes more than it may, the oldest pages go first, and a page that was told that there is a place is never turned away.
- `tests/run/faults.test.ts`: with a room of 2 MiB, whatever goes wrong with the line, each plan follows from the pages that are held.
- It belongs to gates 7 and 23.
