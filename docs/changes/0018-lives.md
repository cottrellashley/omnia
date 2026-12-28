# Change 0018: Lives that come and go

- Milestone: 1, part 1c. It is built early, beside changes 14 to 17
- Needs: changes 8 and 9. Change 15 draws what this one keeps
- Needs the owner: no
- Gates it moves: 15, and of gate 6 the part about entries. Gates 8, 14, 22 and 23 hold for the new pages too

## Why

Near the human scale things come and go, and a town changes every year. The engine has to show any day of that at once, and it may only fetch what changes. What stays must cost nothing while the date moves. That is what the owner asked for in R27.

## Build

The first two items come in a small pull request of their own, because other changes wait for the form of the pages.

- **The form**, in `contract/lives.ts`, by [D-0130](../decisions/0130-what-stands-on-the-ground.md). One thing that stands at one place from its start to its end is a stay. A stay is a copy of a model, or it has a shape of its own, as a real building has. A page holds up to 512 stays with the exact dates of them all. A page of the directory speaks of a tile and of a piece of the dates.
- **What a body tells of it**, in its outside: which plates carry something, between which levels, and from when on each piece of the directory speaks.
- **The cutting**, in `cook/lives`. Stays are sorted by size, a level of tiles for each doubling, and then into bands by the length of their lives. Each band is eight times as long as the one before. A page covers at least half the longest life of its band. Pages are filled by count and by weight, and never by the calendar.
- **The choice**, in `engine/brain`, by [D-0131](../decisions/0131-who-is-drawn-and-when.md). From a view alone `standing.ts` finds the pages that show, and those that are missing. `lives.ts` writes them into the plan, with the notch that the date has reached in each. `lives-ahead.ts` asks ahead for the next pages in time, and for those of the long bands while nothing moves.
- **What fast time does.** Each stay shows by the length of its life. Where several tell of one thing, the life of the whole counts ([D-0134](../decisions/0134-which-thing-a-stay-is.md)). What is too short to be watched at the pace of the view is left out, and a page that holds nothing longer is not asked for.
- **On the chip**, by [D-0132](../decisions/0132-the-chip-finds-who-is-there.md): a table of 32 bytes for each stay, and one row for each page of a picture, which `engine/plan/lives.ts` writes. In `kit/shaders/lives.wgsl` one function says whether a stay is drawn, and one says where it stands. Change 15 calls both from the shaders that draw models and buildings.
- **The built-up shape**, by [D-0133](../decisions/0133-all-that-is-built-as-one-shape.md): one shape by date for all buildings that stand close together. It is a layer of a map, and shows a town from afar, and at a pace at which its houses cannot be watched. Its pages say of each spot of ground from when until when it is built up. `cook/years` makes them where a recipe says `built up`.
- **A made-up town** of 100,000 stays over 2,000 years, in `tests/cook/town.ts`. It holds houses, sheds, trees, great buildings, stalls, ships and people, and one century that is far busier than the rest.

## Tests

- The town at thousands of dates, places and widths, held against the oracle: a plain search through all 100,000 stays. Whoever is there and large enough to see is in the plan, and nobody else.
- Gate 15. The date is dragged through the busiest century, forwards and backwards, over the imitated line. Only short bands are fetched, no page is fetched twice while it is held, and any date opens from a few pages.
- Gate 6. Stays are drawn one nanosecond before, on and after their start and their end, and read back from the picture.
- No stay lies in more than three pages, and every page keeps to its count and its weight.
- One house more changes three pages at most. The others keep their names.
- The town cooked again, and on another sort of processor, gives the same names.
- Any page is two requests away, and the pages of the directory for one picture are counted.

## Done when

- Gate 15 passes on any machine, and gate 6 passes in all that a software chip can prove.
- [plan.md](../plan.md), [design.md](../design.md) and [status.md](../status.md) say what holds.
- The one command is green.

## Where this stopped

This change was parked on 28 December 2026, because New York comes first. The built-up shape is made and proved, and nothing draws it yet.

Done:

- The form of the pages, the cutting, the choice in the brain, the order of loading, and the shader that says who is there and where. Gate 15 passes, and so does gate 6 for what stands on the ground.
- The built-up shape in the contract and in the cook, with its proof. The town of the second tiny world has one.

Left, in this order:

1. A pool on the chip for the pages of the shape: two numbers of one byte for each pixel, 264 x 264 of them.
2. The shape in the plan. `reachedIn` in `contract/years.ts` gives the one number that a picture needs for each page. `mapsShown` in `engine/brain/layers.ts` leaves such a layer out until then, and `engine/run/held.ts` keeps none of its pages.
3. The shader: `insideYears` at the four pixels round a place, blended.
4. The look `town` in `kit/looks`: the wash that a town has from a satellite ([D-0170](../decisions/0170-who-draws-what-on-the-way-down.md)). Until then a layer of that look has none.
5. The hand-over from the wash to plain blocks and single houses. A house begins to come out at 2.7 pixels ([D-0131](../decisions/0131-who-is-drawn-and-when.md)). At speed it goes the other way, as soon as the houses are too short to be watched.
6. A photograph of a town at three dates, and a test on the software chip that reads the shape back one nanosecond before and on the day of a fire.
7. A look for speed for whatever stands on the ground and is no building, such as people, ships and trees. No note says yet how a crowd shows its paths.

## Do not

- Do not draw models, buildings or ground here. That is change 15.
- Do not write a rule for towns. The engine sees sizes, places and lives, and nothing else.
- Do not fade anything in. It is there or it is not, to the exact tick.

## Read first

[design.md](../design.md): "Lives long and short", "The directory" and "When time runs too fast to show". Decision notes [D-0022](../decisions/0022-notches-and-addresses.md), [D-0023](../decisions/0023-pages-and-grids-of-distances.md), [D-0032](../decisions/0032-the-directory-cover-and-the-record.md) and [D-0060](../decisions/0060-small-pages-of-the-directory.md). [gates.md](../gates.md): gates 6 and 15.
