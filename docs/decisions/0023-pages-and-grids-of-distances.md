# D-0023: How a page is laid out, and how an outline becomes a tile

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that built change 0008
- Raised by: change 0008. The contract said what stands at the head of a page. It left open what follows, what a tile holds, and what is shown between two keys of a layer that grows

## Decision

### A page

**Every page is one file, in one form.** First comes its head, which says what the page is. Then comes a list: the entries of a page of the directory, or the children in a page of outsides. Then come its grids, one after another. Head and list are JSON, each behind the count of its bytes. The file is packed with deflate, which a browser unpacks by itself. `contract/page-file.ts` lays it out for the cook, and reads it back for the loader.

**A page of content is named by the hash of what it holds before it is packed.** Two programs may pack one page in two ways, and it still has one name. How many bytes it takes over the line stands in the directory alone.

**A page of another version of the contract is refused before anything else in it is read.**

**The page of a tile holds one grid: what one plate carries in one layer, or what none does, on one tile and at one date.** The directory says from when to when it serves, and can name it for several stretches of dates. So one page on the line is one slot on the chip. Such a page speaks of no date itself, and lists none. The notches of [D-0022](0022-notches-and-addresses.md) are for pages that hold many lives, such as those of a town, and no such page is cooked yet.

### A tile

**A grid says how far each pixel lies from the nearest outline,** inside it or outside, in steps of an eighth of a pixel. From 16 pixels on, all distances read alike. A grid is 264 numbers across: the 256 pixels of the tile, and 4 of the ground round it on each side.

**A tile needs no page where a layer covers all of it, or where nothing of the layer is near.** The directory says which of the two it is. All the tiles under such a one look the same.

**In every layer, each plate that carries something has tiles of its own, and so has all that no plate carries** ([D-0049](0049-what-lies-on-a-plate-goes-with-it.md)). They are cut as the globe lies when that plate has turned by 0. So no tile changes because a plate turns, and the engine works out the turn. The outside of a map names for each layer what has tiles in it. For each of those it gives a circle that all its outlines keep within, on every date. So nobody asks for tiles of a plate that lies out of the picture.

| The layer | Its tiles, from one of its dates to the next |
|---|---|
| Moves or jumps | The same ones. At its next date others take their place at once, and never by a blend |
| Grows | Every corner goes straight to its place in the next key, at one speed. The cook adds keys between two of the recipe's, in equal steps, and the engine blends from each to the next. It adds the fewest with which the outline that is shown strays by half a pixel at most. A coarse level has larger pixels, so it needs fewer |

**There are levels in time as there are levels in space.** Each holds half of the keys of the one before it, rounded up. Those that lie closest together go first, because at a fast pace they are the ones that would rush past. A key at which nothing changes is left out before that, for each plate alone. Otherwise it would take the place of one at which something does.

**Which plate lies under a place is read from the outlines themselves.** The pin asks for it as the date starts to move ([D-0047](0047-a-drag-and-the-place-under-the-eye.md)). No tile can say it, because a tile shows one plate, and only as finely as its level. So the outlines of a map lie whole in pages of their own, for its layers that move and are always shown, at every key. They are cut by dates, and the outside of the map names each page with the date from which it serves ([D-0150](0150-outlines-are-cut-by-dates.md)). Where two outlines of a layer lie over each other, the first of them counts.

**Everything that an outline goes round is inside it.** That settles an outline that crosses itself, which [D-0042](0042-what-counts-for-nothing-is-refused.md) left open. The check of recipes refuses three more slips: an outline that cuts the globe into two halves of one size, one that would turn inside out on its way to the next key, and a second line for one orbit.

### What a parent holds

**All the children of a thing are in one page.** For each it holds the outside, made from the recipes of the child, and a coarse look: a grid for each layer, each key and each face of its globe, 64 pixels across. That is fine enough for a disc of 256 pixels. The page is 128 KiB or less over the line, because whoever chooses one of the children waits for it first. The cook refuses a larger one, and says how much each child weighs.

### The same on every machine

**The cook uses only sums that every machine rounds alike:** plus, minus, times, divided by, and the square root. `contract/angles.ts` works out sines, cosines and tangents from those.

## Why

- Distances can be enlarged four times, and blended, and the outline between them stays clean. The share of each pixel that is covered can do neither.
- A page with several dates would be sent again whenever one of them changed. It would also take several slots, or bring grids that nobody looks at.
- A machine may round `Math.sin` and its kin in its own way. On 200,000 numbers, two versions of one JavaScript engine differed in the last bit of 3% of all sines, cosines and tangents. One such bit gives a page another name, and gate 22 fails.
- A blend over a long way shows an outline that is nowhere near the true one. In the first tiny world the edge of the ice goes up to 2,600 km between two of its dates, and a grid knows no distance beyond 16 pixels.

## What it costs

These are counts of what the cook writes. They are no measurements of speed.

| | World one | World two |
|---|---|---|
| Pages of tiles | 3,063, in 4.0 MB | 2,710, in 4.1 MB |
| Of these, for the one layer that grows | 2,921 | 2,346 for what lies on no plate, and 269 for what lies on one |
| Keys of that layer at the finest level | 136, for 4 in its recipe | 106 and 40, for 2 in its recipe |
| The heaviest tile, all its layers together | 9.2 KB | 6.8 KB |
| The largest page of outsides | 15.3 KB | 13.3 KB |

A steady zoom from the root to the ground was added up for world one, in a picture of 1280 x 720, for 20 places on the heaviest date. Everything before the ground takes 19 KB. The ground takes 295 KB at the worst place, and 108 KB of that is directory. The four levels of the ground pass in 1.2 seconds, in which the line can bring 2.9 MB. So the tiny worlds stay far inside the limit.

## What it gives up, and what real worlds will meet

**A real history of ice does not fit in this form.** The pages of a layer that grows go up with how many pixels its edge moves, times how long the edge is. A made-up sheet of ice was tried, whose edge goes 2,000 km, at 1.2 km to a pixel. It needs 245 keys, and by the sum about 13,000 pages for that one stretch. The ice of the Earth has come and gone some 50 times in the last 2.6 million years, which is 100 such stretches and more than a million pages. For an edge that only goes forward there is a smaller form: one grid that says for each pixel when the edge passed it. It took 3 to 15 KB a tile for the whole stretch, in place of about 43 pages. The form has to be settled before the first real ice is cooked, in milestone 2.

**Counting those keys is slow.** The cook compares every place that it tries with every edge of the outline. For the same sheet, with only 48 corners, one processor of the building machine took more than two minutes. An outline with thousands of corners first needs an index of its edges.

**24 KB for a tile holds about three rich layers, and one that grows counts twice.** In most tiles a smooth outline takes about 1.2 KB, and one that is rough at every scale, as a real coast is, 5 to 8 KB. In the heaviest tiles a rough one takes up to 18 KB, and the most that any outline took was 32 KB. A map with a rough coast, ice on the move and rivers at one date will pass the limit in places. The cook refuses such a tile, and names it with its date. What lies on several plates is added up as it lies when all of them have turned by 0. [limits.md](../limits.md) keeps its number for now, and has to be looked at again once real coasts are cooked.

**A row of a grid is 264 bytes, and the chip copies rows that start at multiples of 256** ([D-0063](0063-pixels-go-through-open-buffers.md)). So a grid is laid into the open buffers row by row, and each row takes 512 bytes there. All of them together hold 48 grids at a time, where they would hold 128 of 256 across. On the building machine a grid took a hundredth of a millisecond that way, and a third of that where the rows fit. The other way is to count the border into the 256. Then 248 pixels are left for the tile itself, and every picture needs about 7% more tiles. The loader and the first real picture will tell which is better, before version 1 is frozen.

**128 KiB for all the children of a thing will not hold the Earth.** A coarse grid of a rough coast takes 2 to 2.4 KB. So there is room for about 55 of them, over all children, layers, faces and dates together. The plainest way out is to cut the page into stretches of dates. That changes the contract, so it has to be done before version 1 is frozen.

**The outlines of a real map can be too much for one page.** The pages of outlines hold every corner at every key. In the tiny worlds that is 300 bytes. They are cut by dates ([D-0150](0150-outlines-are-cut-by-dates.md)), but a fine coast has hundreds of thousands of corners on one date alone, and the cook refuses such a map. So for a real world these pages have to hold coarser corners than the tiles do, or be cut by place as well. That has to be settled before the first real coast is cooked, in milestone 2.

## What it changes

`contract/`: `page-file.ts`, `grids.ts`, `outlines.ts`, `angles.ts` and `directions.ts` are new. `pages.ts`, `outside.ts`, `tiles.ts`, `shapes.ts` and `parts.ts` change. `cook/`: `globe`, `map` and `outside`. `docs/design.md`: "One surface, from orbit to a street", "Crossings" and "The directory". `docs/changes/0010-the-loader.md` and `0012-surface-far.md`. `docs/glossary.md`.

## How it is tested

- Every key of every layer in both tiny worlds is drawn, and held against the slow oracle at places on every level. So are random outlines, some of which cross themselves, and outlines with corners where the faces meet.
- Between two keys that the cook adds, the blend is held against the exact outline, in both worlds and for random ones.
- 300 random tiles of each world, on random dates, are found through the directory as a loader finds them, and held against the recipes. So are 150 coarse looks.
- At 1,000 random places and dates of each world, the pages show the layers that the oracle of layers names there. Close to half of the places lie within 16 pixels of an outline, and more than 100 of the dates between two keys of a layer that grows. The same is done where an island grows on a plate that turns by 70 degrees meanwhile, beside one that lies on no plate.
- At 1,000 random places and dates of each world, the outlines in their own pages give the plate that the oracle of plates names. No outline reaches out of its circle, at a key or between two.
- A page with one bit changed, one cut short, one under another name and one of another version are each refused in plain words.
- A scan of the code that the cook reaches finds any use of a sum that machines round in their own way.
