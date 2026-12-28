# D-0130: What stands on the ground, and how it is cut into pages

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: change 0018, and the line in [D-0023](0023-pages-and-grids-of-distances.md) that no page with many lives is cooked yet

## Decision

**One thing that stands at one place, from its start to its end, is a stay.** A house is one stay, and the house that is built in its place is another. A stay is a copy of a model, or it has a shape of its own, as a real building has. Both go through the same pages. What never changes, such as a rock, is a stay with a long life.

**A page holds up to 512 stays, and up to 64 KiB of shapes.** It holds the exact date of every start and every end, and each stay names its two by their notches. So the chip compares small whole numbers, and is right to the nanosecond. A stay takes 32 bytes on the chip. Eight of them belong to whoever draws it.

**A page serves one tile and one stretch of dates, for stays of like size and like length of life.**

- **By size.** A stay is kept under the finest tile that is 1,024 times as wide as it is large, or a little wider. Only every third level is used, so there is one row of tiles for each eightfold step in size. A picture asks only for the rows of what is large enough to be seen in it.
- **By length of life.** Each band is eight times as long as the one before. The cook works a band out from the length in nanoseconds alone.
- **By date, and then by place.** Where a band has too many stays for a page, its stretch of dates is halved. That goes on until a stretch is half as long as the longest life of the band. From there the tile is cut into quarters.
- **Bands go together** in one page where all that is left fits.

A halving always falls on the same date and a quarter on the same line, whatever is in the block. So one house more changes only the pages that it lies in, and all the others keep their names.

**A page of the directory speaks of one tile and one piece of the dates.** The outside of the body says at which levels anything is kept, how large it is at most, and from when on each piece speaks. So one request leads to the directory, and one more to any page of stays. Where the directory has no page, nothing stands there. The directory also names the models of each page, so that they come along with it.

**What is there still has no end in its page.** The present of the release is not written into it. So a later release keeps the pages of all that has not changed.

## Why

A throwaway script made up a town of 99,411 stays over 2,000 years, and cut it in more than 80 ways. These are counts and not times, so they hold on any machine. In the busiest century 38,303 stays began or ended. All pages held up to 512 stays. The middle of the town lay where four tiles meet, which is the worst place for it.

| Way | Pages in all | Most pages for one stay | The whole town at one date: pages, and stays in them | One street at one date | Through the busiest century, whole town |
|---|---|---|---|---|---|
| By place alone, each page for all dates | 427 | 1 | 387, 89,427 | 46, 10,899 | none more |
| By date and place, no bands, a page for 128 years or more | 529 | 6 | 66, 13,466 | 12, 3,079 | 105, 30,083 |
| By date and place, no bands, a page for 32 years or more | 876 | 10 | 38, 5,742 | 9, 2,442 | 130, 23,891 |
| **Eightfold bands, a page for half the longest life or more** | 565 | 3 | 41, 8,894 | 15, 3,927 | 104, 23,948 |
| The same, for the longest life or more | 466 | 2 | 65, 14,382 | 15, 3,922 | 67, 18,800 |
| The same, for a quarter of it or more | 820 | 5 | 30, 6,618 | 14, 3,920 | 134, 30,228 |

About 1,930 stays stood in the town at one date, and 72 in the street.

- Without dates in the cut, one look at the town fetches nearly all of its history.
- Without bands a good answer needs a length of page that fits the town. 32 years fits this one. A cathedral is then fetched again with every page, ten times over. With bands the length follows from the lives themselves, and in the busiest century no page of a long band is fetched at all.
- In the chosen way a stay lies in 1.4 pages on average.
- With pages of 256 stays a street fetches half as much, and the whole town needs twice as many requests. With pages of 1,024 it is the other way round.
- A city of 597,000 stays, cut in the same way, opened from 54 pages and 23 for a street. So what a view fetches hardly grows with the size of the history.

**Why sizes are in metres, and no width of a view is written down.** When a thing begins to show is a rule of the brain. It can change without a new cook.

## What it gives up

- Whoever opens a view in the past fetches about four stays for each one that stands there, because a page also holds those before and after it.
- A stay stands still. What moves, such as a ship on its way, is a line with something on it, or a swarm.
- A page of the directory is asked for at each row of tiles, up to four at each. A town has three such rows.
- 255 models at most in one page, and 65,536 directions to be turned in.
- What stands across the edge of its tile is looked for only by its middle. So a view asks for tiles a little beyond its edge.

## What it changes

New: `contract/lives.ts`. A sort of page in `contract/pages.ts` and `contract/page-file.ts`, one in `contract/directory.ts`, and a field in `contract/outside.ts`. [design.md](../design.md): "Lives long and short" and "The directory". [glossary.md](../glossary.md).

## How it is tested

- A page comes back from its file with every date, stay and shape. At each of its dates, one nanosecond before and one after, the table says who is there just as the dates themselves do.
- A stay gets the same number by chance in every page that holds it.
- A wrong head and a wrong entry of the directory each get a plain message.
- The cutting is tested with the cook in change 0018, on the made-up town. It belongs to gates 15, 22 and 23.
