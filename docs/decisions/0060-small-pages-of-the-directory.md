# D-0060: A page of the directory speaks of 16 tiles, and a name has 32 digits

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It replaces what one page of the directory covers in [D-0006](0006-the-directory.md), and how long a name is in [D-0016](0016-how-a-recipe-is-written.md). [D-0162](0162-the-circles-and-the-pages-of-a-picture.md) says what its limit of 20 pages counts, and sets another for a whole picture
- Decided by: the agent that measures the engine
- Raised by: a count of the pages that random pictures need, and a simulation of a zoom, a stop and a jump over a home line

## Decision

**A page of the directory speaks of the 16 tiles that lie two levels below its own tile,** and of no others. Nothing lies above a whole face, so the page of a face speaks of the face and of its quarters too.

**A name has 32 digits.** It is the first half of the SHA-256 of what a page of content holds, or of the address of a page of the directory.

**A picture of 1280 x 720 needs 20 pages of the directory or fewer** for one level, along one set of axes. This is a new limit in [limits.md](../limits.md).

## Why

A page used to speak of a tile and the three levels below it. At level 4, and at every fourth level after it, each tile then has a page to itself. So a picture there needed as many pages of the directory as it shows tiles.

| Pages of the directory for one picture | In the middle | For 95% of pictures | The most |
|---|---|---|---|
| A tile and the three levels below it | 9 | 81 | 136 |
| The same, at levels 4, 8, 12 and 16 | 58 | 106 | 136 |
| The 16 tiles two levels below | 7 | 12 | 17 |

These are counts and not times, so they hold on any machine. They were taken over 39,000 random pictures of a globe of the Earth's size, from the whole of it down to a width of 54 metres, with the eye straight above from afar and at the fixed tilt close in.

**What it does to waiting.** A simulation of the line, the loader and the picture ran on a machine in the cloud, with 30 Mbit/s, a round trip of 60 ms and 24 KB for each tile. With the best order of loading that was found, 82% of stops were sharp within a second with the old pages, and all of them with the new. It is an estimate. No laptop and no real line took part.

**What it does to bytes.** Written as JSON and packed by the host, a page of 85 tiles with four layers took 15.8 kB, and one of 16 tiles 2.1 kB. Most of it is names, and a name does not pack: it has no pattern.

**Why 128 bits are enough.** The chance that two of a million million pages share a name is about one in 10 ** 15. Nobody is kept out by a name: the pages are published by whoever cooks them.

## What it gives up

- A page that is asked for ahead no longer brings the next levels with it. The loader asks for the pages of the next level when it asks for the tiles of this one.
- A globe has more pages of the directory: one for every 16 tiles, and not one for up to 85.
- 64 tiles three levels below would need still fewer pages, 9 for 95% of pictures. Each is four times as large, and a picture uses fewer of the tiles in it. The simulation held up best with small pages.
- Somebody who sets out to make two different pages with one name could do it in about 2 ** 64 tries. They would have to be the author of both.

## What it changes

`contract/pages.ts`: `tileOver`, `hashOf` and `pageName`. `docs/design.md`: "The directory". `docs/limits.md`: "The line". The status lines of the two notes above.

## How it is tested

- A page speaks of 16 tiles at every level from the third on, and the three levels above that share one page for each face.
- 600 random pictures, at levels 3 to 19 and with the eye straight above or at the fixed tilt, need no more pages than the limit. The oracle counts their tiles.
- A name is held against the hash that another library works out. The name of a root is held to a fixed address, as before.
- It belongs to gate 23.
