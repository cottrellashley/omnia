# D-0158: The lists of what stands on the ground are short, and each level has its own

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. It changes [D-0130](0130-what-stands-on-the-ground.md)
- Decided by: the agent that mends the cook, with the agent that writes the contract
- Raised by: the first cook of all of New York with its years since 1624. One page of the directory took 865 KiB for a single date, where 256 are allowed, and cutting the dates in halves never came to an end

## Decision

**Whatever comes out in every picture that shows the ground is kept under tiles of one level.** The ground rises out of the picture from above below a width of 12,000 m, and something is drawn as soon as it is 2.7 of 720 pixels large. So whatever is 45 m or larger comes out in every picture that draws any of what stands there. No picture ever needs the large part of it alone. So all of it lies in the same pages, under the level for 45 m, and the directory begins at that level. On the Earth this is level 9, with tiles that are about 20 km wide. Smaller things are kept as before, by size.

**A tile of a coarser level has no page of the directory, and names nothing.** No picture asks there. If a picture ever did, because its edge takes in more tiles than it may ask about, it would draw nothing of what stands on that ground.

**In those pages the largest things come first.** A page takes as many of the largest in a tile as it has room for. If what is left has room in one more page, it gets that. Otherwise it goes on in the quarters of the tile. So a picture that needs more pages than it may have takes the largest things of the whole place, and leaves out the small ones everywhere alike. Of what such a page holds, two fifths or more are there on any of its dates, on average. Where it would be less, its stretch of dates is halved.

**Each level of the tiles has its own pieces of the dates,** as the maps have since [D-0154](0154-the-lists-of-tiles-are-cut-by-date.md). `starts` in the outside of the body holds the dates on which the shortest pieces begin. `together` says for each level how many of them one page takes together: 1, 2, 4 or more. A tile has no longer pieces than its quarters have. So whoever goes down by the tiles finds the next one in one page.

**The dates are cut where a page of stays begins to serve,** and each piece is as long as every page has room for. A page is to take no more than 192 KiB. Where one date alone needs more than 144 KiB, the pages of that level may take up to a third more than that date does, as long as they stay within the limit of 256.

**Where nearly everything gives way at one date, no page speaks of both sides of it.** A forest gives way to a town in that manner. Each side is then cut by itself, and all sides get the same number of pieces: 1, 2, 4 or more. So a page for a narrow tile, which takes pieces together, stays on one side as well. A date counts as such where each side holds an eighth or more of all that the lists say, and no more than a sixteenth of the lesser side stays on over it.

**In its file, such a page is a table.** Each page of stays is a row of plain numbers, without a word beside each of them. The dates, the longest lives and the models stand once, and a row says which of them it means. So does the size of the largest stay, by its step, as the chip counts it. Whoever reads the page gets the same entry as before. The dates are cut by what the rows take.

## Why

- **It fits the city.** The trial held New York through its years, in 42,504 pages of stays. In the old form, and with all else in this note, the fullest page of the directory took 697 KiB and all of them 189 MB. In rows it is 200 KiB and 52 MB. The fullest one names 2,292 pages, with 91 bytes for each where it was 311.
- **Large things lay in thin pages.** A level of its own for each doubling of size, times a band for each length of life, times a stretch of dates, left some 30 things in a page that has room for 512. That is what filled the directory, and not the city.
- **One cut for all tiles was wrong for nearly all of them.** The wide tiles of the city need four pieces, and those of 5 km or less need one. Cut together, each narrow tile would be told four times.
- **Room alone is not enough.** The land of New York before 1624 has thousands of generations of trees. By room alone, one page for a street told of them and of the town, and most of its names were of trees that nobody sees from there. All lists for a picture 300 m wide in the middle of New York today came to 594 KiB, packed. Cut at such dates they come to 430 KiB, with three times as many lines of people, cars and lamps in them.
- **A picture 3 to 11 km wide needs more of a city than it has room for.** When the pages were cut by length of life and by place alone, each held a bridge or a wood beside dozens of houses, and was as important as every other. So the room of 192 pages went to whichever few held the largest things, and most of the city was missing. The table below counts it on all five boroughs.
- **To halve the dates until all pages have room can go on for good,** where one date alone has no room. Going through the dates once takes a second or two for the city.

## What a wide picture shows

All five boroughs, with everything from 1624 to today, seen from above the south of Manhattan. The first number is how many pages the picture would need for all that is large enough to be seen. The second is from which size on things have room.

| Picture | By life and place alone | The largest first |
|---|---|---|
| 3 km wide, in 1850 | 290 pages, from 117 m | 256 pages, from 17 m |
| 6 km wide, in 1850 | 515 pages, from 331 m | 414 pages, from 85 m |
| 6 km wide, in 1900 | 1,029 pages, from 305 m | 703 pages, from 101 m |
| 6 km wide, in 1930 | 787 pages, from 286 m | 565 pages, from 63 m |
| 6 km wide, today | 341 pages, from 99 m | 307 pages, from 33 m |
| 11 km wide, in 1930 | 1,582 pages, from 417 m | 717 pages, from 138 m |

## What else was tried

All that stands in the fullest tile of 20 km, 1.28 million stays, was cut in 17 ways by a throwaway script. These are counts for that one tile. A picture is the mean of three places in the middle of the city.

| Way | Pages | Times that a stay is written | Named for the tile in 1900 | In 1930 | Pages for a picture of 3 km in 1900 |
|---|---|---|---|---|---|
| **As D-0130 has it** | 9,465 | 1.20 | 1,064 | 1,173 | 114 |
| Bands of four times the length | 11,300 | 1.51 | 1,098 | 1,114 | 114 |
| Each band cut by itself | 11,643 | 1.34 | 1,066 | 1,192 | 124 |
| A page for a quarter of the longest life | 12,808 | 1.72 | 1,012 | 1,017 | 104 |
| A page for an eighth of it | 19,155 | 2.59 | 738 | 765 | 71 |
| Each cut where it saves the most fetching, and each stay in one page | 7,231 | 1.00 | 891 | 1,030 | 115 |

No way makes the lists small enough by itself, but for those that make the city twice as large. So the cut stays as it is. The last way would make the city a fifth smaller, and is the one to try next.

## What it gives up

- A large thing that stands for long is written into every page of its place that serves other dates. Of those that are 45 m or larger, each is written 2.5 times on average, where it was 1.4 times. That makes the city some 25 MB larger before it is packed.
- **A page of the directory for what stands on the ground can no longer be read by eye.** The table in `contract/lives-rows.ts` says what each number of a row is.

- **The cook now knows the widest picture that shows the ground, and how large something has to be in it.** D-0130 had kept both out of the cook. Whoever raises the 12,000 m or lowers the 2.7 pixels has to cook again. Every build of the page does so, and the key of a pack holds the level. So a pack that was cooked for other pictures is not taken.
- A page of large things holds houses of 50 m beside a tower of 400 m. In a narrow picture both come out in any case.
- One that reaches far, such as a long bridge, makes its page asked for from as far away as it reaches. The page now holds others as well.
- Where a wide tile needs shorter pieces than a narrow one, so do all wider tiles over it, whether they are full or not. There are few of those.

## What it changes

`contract/`: `lives-rows.ts` is new, with changes in `lives.ts`, `page-file.ts` and `tiles-by-date.ts`. `cook/`: `lives/by-date.ts` and `lives/weights.ts` are new, with changes in `page.ts`, `lives/cut.ts`, `lives/listed.ts`, `lives/directory.ts`, `lives/place.ts`, `lives/walk.ts`, `directory/heavy.ts` and `pack/key.ts`. `engine/`: `brain/standing.ts`, `brain/lives-ahead.ts` and `brain/named.ts`. In `docs/`: `design.md`, "The directory". No limit changes.

## How it is tested

- `tests/contract/lives-rows.test.ts`: random entries come back from their rows to the last digit, and take less than half as much.
- `tests/cook/lives-weights.test.ts`: over random pages and stretches of dates, the directory never takes more than what the dates are cut by.
- `tests/cook/lives-by-date.test.ts`: over random tiles, no page is too large wherever one date alone has room, and nothing is cut that has room. Of a random forest and the town that takes its place, no page names both.
- `tests/cook/lives.test.ts`: a town and a city of 40 by 40 km are found again, on any date and in any tile, by whoever reads the directory. The wide tiles of that city are cut by date, and its narrow ones are not. Things of 50 m to 3 km are kept under one level.
- `tests/cook/lives-cut.test.ts`: in a random city, whoever is there is on a page of its place and date. A picture that may have a third of the pages gets everything that is larger than what it leaves out, and that is a tenth of all things or more. Without this order it was 12 things, where a tenth is 1,319.
- `tests/brain/lives.test.ts`: in random pictures of up to 12,000 m, of the town and of that city, whoever is there is shown and nobody else.
- `tests/brain/named.test.ts`: the pages of both say of each other whether they are there.
- `tests/contract/tiles-by-date.test.ts`: a piece of a wide tile lies whole in the piece of a narrower one that it leads to.
