# D-0032: How the directory is shared out, how cover is proved, and what the cook remembers

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to [D-0022](0022-notches-and-addresses.md), and settles what [D-0043](0043-an-opened-link-fits-its-release.md) left to change 0008. [D-0143](0143-how-a-thing-grows.md) says how large a thing is that gives its reach
- Decided by: the agent that built change 0008
- Raised by: change 0008. The design names the pages of the directory, the proof of cover and the record of what depended on what. It leaves open what each page says, what the proof holds it to, and how the record comes about

## Decision

### The directory

| A page for | Says | What makes it longer |
|---|---|---|
| The root | What is true of the whole release, and what the page of the first view's thing says | A new name of a layer that is shown only when asked. Nothing else |
| One thing | The outside of everything from the root of the tree down to it, and of all that can stand in for it | How deep it lies in the tree, and how much it came from |
| Some tiles | For the 16 tiles two levels below its own ([D-0060](0060-small-pages-of-the-directory.md)): which page of each layer serves from when. The page of a face speaks of the face and of its quarters too | The dates at which they change |
| What the zoom shows | For one thing: on which dates and at which widths there is a picture, a diagram, a plain "nothing here" or a plain "not made yet" | The phases that the thing goes through |
| A piece of an index | 128 happenings by their dates, or 128 names by their letters | Nothing. A longer index has more pieces |

**How requests are counted.** A link names the release and the chosen thing, so the root and the page of that thing are asked for together. From those two, every page is reached in two requests at most, one after another: a page of the directory, and then a page of content. Gate 23 now says so. The pages that may speak of one place, one for each level, are asked for together too, because their addresses follow from the place.

**The root names no page but those on the way to the first view.** D-0022 let it name none. A visitor who brings no link then has the first page of content one request sooner.

**A page for tiles is there only where it has something to say.** Each face of a globe has one. Any other tile has one only where some layer has a grid on one of its quarters. Where there is none, each tile that it would speak of looks like the tile over it.

**A page that is there tells every layer of each of its tiles,** also where that is a plain "nothing" at every date. So whoever holds it needs no other to read it. That makes the pages of the tiny worlds 4% larger at most.

**An index comes in two levels.** The first piece holds the 128 entries of highest rank, and gives the first key of every other piece. So what matters most takes one request, and everything else two. A name is looked for by what a person types, so "enee" finds "Énée" and "lodz" finds "Łódź" ([D-0151](0151-how-a-name-is-typed.md)).

**The root lists the layers that are shown only when asked,** each name once. An opened link that asks for a layer which no map has is refused, as one with a date outside the release is. A mark on a thing that the release does not hold is found out as a chosen thing is: the directory has no page for it. The root of the tree has a page like every other thing.

### The proof of cover

**The recipes promise, and the directory has to keep it.** From the recipes the proof works out on which dates and at which widths each thing has a picture.

- A ball gives one from the width of its own radius up, in each of its phases. While it goes from one phase to the next ([D-0048](0048-how-a-ball-changes-with-time.md)), the larger of its two sizes counts. So a picture is promised only where there is one on every date of the change.
- A map gives one from each of its levels. The finest serves until it is enlarged four times.
- A child in the middle of a thing gives its own pictures. One that lies elsewhere gives its mark, from twice its distance up. What lies in a ball is hidden by it, and gives nothing.
- A ball that is not in the middle gives its pictures from twice the way to its near edge up. Where it is only a mark by then, its middle counts. That goes for a child, and for what lies round a thing in space that is no ball itself ([D-0152](0152-cover-round-a-thing-in-space.md)).
- What lies on the ground shows that ground.

Then date and width are cut wherever anything starts or ends, and in every piece the promise is held against the directory. These are holes: a piece of which the directory says nothing, a plain answer where a picture is promised, "nothing here" where no recipe says that nothing is, and "a picture" where nothing gives one. A tile without its page counts as the last of these, and so does a thing without its outside. So nobody passes the proof by writing "nothing here" into every gap. The message names the thing, the dates, the widths and what is missing.

**"Nothing here" is only for a place where a recipe says that nothing is** ([D-0052](0052-the-build-goes-on.md)). A recipe says so with the word `nothing` as the material of a thing. Nothing that shows can be made of that. Everywhere else, where no picture is promised, something is there and nobody has made its picture. Then the answer is "not made yet". Both commands count those places and list them. Where a picture may reach something beside such a place, the answer is "not made yet" as well (D-0152).

**An old page that goes on is a hole as well.** The directory does not say what a page shows. But no page is right both before and after an outline in it has moved by 2 pixels. So from then on the tile needs another page.

**How a tile goes over from one cut to the next has to be as its layer changes.** In a layer that grows, a cut from the first key of the recipe up to its last blends wherever the next cut shows something else. Nowhere else may one blend. So land that slides over between two dates is found, where the recipe moves it on one day. So is ice that jumps from key to key. That holds at every level in time.

**A picture is about a thing up to the width at which what lies round it takes over.** That is 45 radii of its ball at its largest ([D-0040](0040-what-is-in-front-and-what-stands-in.md)), or 45 times as far as anything in it reaches where it is no ball. From there up the thing is a mark in the picture of its parent, and the cover of the parent counts.

### The record of dependencies

**Whatever the cook makes is noted with all that it was made from, by the reading itself.** While a page is made, the recipes stand behind a layer that writes down each field that is read, and each that is looked for and not there. Only for the tiles is the list written by hand, because other threads draw them.

**A long step is done once.** It goes by the hash of everything that it was given. The next cook takes over what the last one left, as long as it is the same cook and the pages are still there. Which thread does a step, and when, changes nothing.

**The names of the pages of both tiny worlds are kept in the repository,** in `tests/cook/names`, as one hash for each sort of page. The one command compares them, and so does a second job of the workflow, on another sort of processor. Whoever changes the cook on purpose renews them, and the change then shows which sorts of page came out otherwise.

## Why

- A list of dependencies that is kept by hand forgets one sooner or later. Then an edit leaves an old page behind, and nobody notices.
- The proof reads the directory because the engine finds its pages there too. A page that lies in a folder and is named nowhere helps nobody.
- Without the promise of the recipes, a cook that forgot a whole layer would still have an answer for every date.

## What it gives up, and what real worlds will meet

**Gate 23 counts from the page of the chosen thing.** [D-0006](0006-the-directory.md) counted from the link, which is one request fewer than there now is. A link does not feel it, because that page comes together with the root. Whoever opens a view of a thing elsewhere, with the root held already, waits for one more round trip, which is 60 ms on the line of the limits. Without that page nobody knows on which body the thing lies, nor what its maps are called.

None of the following stops the tiny worlds. The first three need a change to the contract, so they have to be settled before version 1 is frozen.

- **A page for tiles is bounded in tiles, and not in dates.** That of the face at the pole of world one holds 1,653 changes in 22 KB, nearly all of them for the one layer that grows. With the hundred stretches of a real history of ice ([D-0023](0023-pages-and-grids-of-distances.md)) such a page would take about 2 MB, by the sum. The proposed way out is to cut such a page into stretches of dates as well, and to list the cuts in the outside of its map. That costs no further request. The simulation behind the order of loading ([D-0066](0066-the-order-of-loading.md)) counts with 2.1 KB for such a page. With 7.3 KB for every one, the mean of world one, it holds all its marks. With 22 KB, 95% of its stops are sharp after 1.07 s in place of 0.85 s, and the mark is 1 s.
- **Every release writes its whole directory anew,** because the name of the release stands in every address. A globe of the Earth's size, cut to 76 m a pixel, can have 131,070 such pages. The proposed way out is that the outside of a map says in which release its pages were last cooked.
- **The page of a thing grows with all that it came from.** A long line of descent, such as that of a living kind, needs a bound.
- **An index holds 131,200 entries at most.** With more, two requests do not reach all of them. The cook then stops, and says so.
- **Whoever opens a view far down asks for pages that may not be there.** Nothing says beforehand how far down the pages go at a place. So a link to a place asks at once for the pages of its own level and of every level above it. That is 21 pages in the middle case and 42 at most, over 1,700 random pictures of a globe. On a steady zoom nobody asks in vain, because the pages at hand say where there are more.
- **Nobody knows beforehand how large a page of the directory is,** nor the page of all that lies in a thing. The gauge of [D-0067](0067-how-much-is-under-way.md) counts the bytes that are under way, so there the loader has to guess. In the tiny worlds a page of the directory takes 3 KB in the mean and 22 KB at most.
- What the page of a thing says stands in the pages of all the things below it too. A new name for the root of the tree renews the page of every thing.
- No line along the ground, no effect, no part of a happening, no journey and no source has a page yet. Both commands say so each time.

## What it changes

`contract/`: `directory.ts` is new, and holds the entries that stood in `pages.ts`. `release.ts`, `opened.ts` and `fit/` for the names of the layers. `things.ts` and `parts.ts` for the word `nothing`. `cook/`: `directory`, `cover`, `work` and `command`. `.github/workflows/verify.yml`. `docs/design.md`: "The view", "The directory" and "What a release is". `docs/gates.md` and `docs/limits.md`: from where requests are counted. `docs/plan.md`: "Still to settle". The pages of changes 0008 and 0010. `docs/glossary.md`. `CONTRIBUTING.md`.

## How it is tested

- **Gate 3, for cover.** A hole of one nanosecond and one step of zoom is planted for every thing of three worlds, and in single tiles. Each is found, with the right thing, dates and widths. A "nothing here" over a promised picture is found, and so are one where something is, and a lie that two pages of the directory agree on. A cook that forgot any one key of a layer is found too. So is each single cut that blends where its layer does not grow, or that does not where it grows.
- **Gate 22.** More than 100 changes to each world, spread over every field that its recipes have, are each cooked twice: once after the cook before, and once from nothing. So is each world without any one key of a layer. Twelve larger changes to a small world, such as a globe that loses its map, are cooked there and back. The pages and the record come out the same byte for byte, and every new page is one that the record names.
- **Gate 23.** The requests are counted as a loader makes them. The root has the same size for a globe with four times as many tiles, and for a world with 1,000 more things and happenings.
- The cut of dates and widths agrees with the oracle of cover, for random pieces.
- What the page of a thing holds is held against the oracle of what a view is about, in both worlds and in random trees.
