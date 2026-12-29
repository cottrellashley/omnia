# D-0130: What stands on the ground, and how it is cut into pages

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract, and amended by [D-0134](0134-which-thing-a-stay-is.md) and [D-0158](0158-the-lists-of-what-stands-are-cut-level-by-level.md). Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: change 0018, and the line in [D-0023](0023-pages-and-grids-of-distances.md) that no page with many lives is cooked yet

## Decision

**One thing that stands at one place, from its start to its end, is a stay.** A house is one stay, and the house that is built in its place is another. A stay is a copy of a model, or it has a shape of its own, as a real building has. Both go through the same pages. What never changes, such as a rock, is a stay with a long life.

**A page holds up to 512 stays.** The shapes in it take up to 64 KiB, and have up to 8,192 faces. It holds the exact date of every start and every end, and each stay names its two by their notches. So the chip compares small whole numbers, and is right to the nanosecond. A stay takes 32 bytes on the chip: when it is there, where it stands and how high the ground lies there, which way it is turned, how large it is, how long it lasts and how sure it is. Five bytes belong to whoever draws it.

**A page serves one tile and one stretch of dates, for stays of like size and like length of life.**

- **By size.** A stay is kept under the finest tile on which it is no larger than a pixel. That tile is 256 to 512 times as wide as the stay. So each level of tiles keeps what is up to twice as large as what the next one keeps, and a picture asks only for the levels of what is large enough to be seen in it. Where all that is left in a tile fits in one page, whatever its size, it goes into one.
- **By length of life.** Each band is eight times as long as the one before. The cook works a band out from the length in nanoseconds alone. Where all bands that are left fit in one page, they go into one.
- **By date, and then by place.** Where a band has too many stays for a page, its stretch of dates is halved. That goes on until a stretch is half as long as the longest life that the band can hold. From there the tile is cut into quarters.

A halving always falls on the same date and a quarter on the same line, whatever is in the block. So one house more changes the pages that it lies in, and nearly all the others keep their names. Where it is the one too many for a page, that page is cut in two, and those for shorter lives in the same tile may be cut anew.

**A page of the directory speaks of one tile and one piece of the dates.** It names every page of stays with anything in that tile, from the largest sizes down to those of its own level. What stands beside the tile and is no further from it than twice its own size counts as well, because the eye leans back and sees it over the tile. So a picture needs the pages of one level and no others. A tile has such a page only where something of its level or a finer one stands in it, and each page says which of its quarters have one. Where there is none, the page of the tile over it holds. The outside of the body says between which levels there are any, and from when on each piece speaks. So the pages of all levels over a place are asked for at once, and any page of stays is two requests away. The directory names the models too, so they come along. It also says between which heights the ground lies under all of it, because high ground lies further up in a tilted picture ([D-0131](0131-who-is-drawn-and-when.md)).

**What is there still has no end in its page.** The present of the release is not written into it. So a later release keeps the pages of all that has not changed.

## Why

A throwaway script made up a town of 99,411 stays over 2,000 years, and a dense city of a million buildings as it stands today. It cut both in more than 100 ways. These are counts and not times, so they hold on any machine.

**The town.** 38,303 stays began or ended in its busiest century. The view of the whole town is 1,600 metres wide and shows 1,889 stays at one date. The view of a street is 100 metres wide and shows 94.

| Way | Pages in all | Most pages for one stay | The whole town at one date | A street at one date | The whole town through its busiest century |
|---|---|---|---|---|---|
| By place alone, each page for all dates | 434 | 1 | 325 pages with 72,013 stays | 99 with 23,707 | none more |
| No bands, a page for 32 years or more | 810 | 6 | 39 with 5,519 | 21 with 5,398 | 155 with 21,907 |
| **Eightfold bands, a page for half the longest life or more** | 497 | 3 | 46 with 9,744 | 31 with 8,474 | 94 with 21,945 |
| The same, for the longest life or more | 423 | 2 | 63 with 13,053 | 32 with 8,505 | 72 with 17,697 |
| The same, for a quarter of it or more | 725 | 5 | 37 with 8,131 | 31 with 8,327 | 126 with 27,503 |

- Without dates in the cut, one look at the town fetches most of its history.
- Without bands a good answer needs a length of page that fits the town. 32 years fits this one. A cathedral is then fetched again with every page. With bands the length follows from the lives themselves, and no page of a long band is fetched in the busiest century.
- In the chosen way a stay lies in 1.34 pages on average.

**The city** decided how sizes are sorted. Its buildings are 12 metres large in the middle case, and one in 200 is larger than 75.

| Width of the view | Large enough to be seen | A level for each doubling of size, as chosen | A level for each eightfold step |
|---|---|---|---|
| 20 km | 3,356 | 36 pages with 7,430 stays | 861 with 294,432 |
| 5 km | 27,195 | 154 with 51,851 | 136 with 45,687 |
| 1,250 m | 6,086 | 49 with 16,165 | 37 with 12,976 |
| 100 m | 42 | 13 with 3,910 | 7 with 2,104 |

With wide steps, whoever sees the towers of a city from afar fetches every shed in it.

**Why sizes are in metres, and no width of a view is written down.** When a thing begins to show is a rule of the brain. It can change without a new cook.

## What it gives up

- A page also holds stays from before and after the date of a view, and from beside its picture. A street of 94 fetches 8,474, about 150 KB on the line by a rough count of 17 bytes each. With smaller pages it is less, and needs more requests.
- A picture needs 5 pages of the directory for what stands on the ground in the middle case, and 12 at most, counted over 12,000 random pictures. They come on top of the 20 for the ground itself, and [limits.md](../limits.md) has a line of its own for them.
- A stay stands still. What moves, such as a ship on its way, is a line with something on it, or a swarm.
- 255 models at most in one page, and 65,536 directions to be turned in.
- A stay is looked for by its middle. So a view asks a little beyond its edge.
- What is there still counts as long-lived only up to the present. As the years go by it moves to a longer band, and a few pages get another name.

## What it changes

New: `contract/lives.ts`. A sort of page in `contract/pages.ts` and `contract/page-file.ts`, one in `contract/directory.ts`, and a field in `contract/outside.ts`. [design.md](../design.md): "Lives long and short" and "The directory". [limits.md](../limits.md): "The line". [glossary.md](../glossary.md).

## How it is tested

- A page comes back from its file with every date, stay and shape. At each of its dates, one nanosecond before and one after, the table says who is there just as the dates themselves do.
- A stay gets the same number by chance in every page that holds it, whichever tile the page lies under.
- A wrong head and a wrong entry of the directory each get a plain message.
- The cutting is tested with the cook in change 0018, on the made-up town. It belongs to gates 15, 22 and 23.
