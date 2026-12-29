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
- **The built-up shape**: one outline by date round all that stands close together. It is a layer of a map, and shows a town from afar, and at a pace at which its houses cannot be watched.
- **Crowds**, by [D-0135](../decisions/0135-what-is-there-by-the-many.md): what is on a ground by the many. Trees stand where the recipe says, and cars, boats, lamps and people are laid out along lines. `cook/ground/crowds.ts` brings them onto the pages of stays, and `engine/stages/ground/crowds.ts` draws them. Of all that goes along a line, the chip finds for each picture who is in it ([D-0136](../decisions/0136-whoever-goes-along-a-line.md)). Close by a tree shows its leaves one by one, and people and cars are round ([D-0137](../decisions/0137-what-is-there-by-the-many-close-by.md)).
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

## Where this stands

New York comes first since 28 December 2026. So the made-up town was parked, and what was built for it serves New York.

Done:

- The form of the pages, the cutting, the choice in the brain, the order of loading, and the shader that says who is there and where. Gate 15 passes, and so does gate 6 for what stands on the ground.
- Trees, cars, boats with their foam, street lamps and people, from the recipe to the picture.
- Leaves and branches, people and cars from close by.
- The way from a leaf down to its chlorophyll, and from a coat down to its cellulose ([D-0138](../decisions/0138-the-way-into-what-grows.md)).
- The way from skin, hair and leather down to the proteins that they are made of.
- Shapes for the crowds of earlier dates: horses and all that they draw, ships under sail and under steam, the first cars, and people in the clothes of three ages ([D-0139](../decisions/0139-the-crowds-of-earlier-dates.md)).
- The light that street lamps throw ([D-0178](../decisions/0178-each-lamp-lays-its-own-light.md)), and the seasons of trees and lawns ([D-0248](../decisions/0248-trees-and-lawns-follow-the-year.md)).
- 21 plants of all ages and climates, and the table that says which of them stands where and when ([D-0255](../decisions/0255-the-plants-of-every-place-and-age.md)).

Next, in this order: a way in for a needle, a frond, a blade of grass, moss and the bark of a tree, the paths of a crowd while time races, and fewer people and cars by night.

Parked, until New York is there: **the built-up shape**. It is made and proved in the cook, with its place in the contract, and nothing draws it. It is not in `main`, because nobody would use it there. It lies in the history of `main` at commit `7915599`, with its decision note D-0133 and a list of what is left to do. The commit after that one, `981061c`, took it out, so `git revert 981061c` brings all of it back.

## Do not

- Do not draw models, buildings or ground here. That is change 15.
- Do not write a rule for towns. The engine sees sizes, places and lives, and nothing else.
- Do not fade anything in. It is there or it is not, to the exact tick.

## Read first

[design.md](../design.md): "Lives long and short", "The directory" and "When time runs too fast to show". Decision notes [D-0022](../decisions/0022-notches-and-addresses.md), [D-0023](../decisions/0023-pages-and-grids-of-distances.md), [D-0032](../decisions/0032-the-directory-cover-and-the-record.md) and [D-0060](../decisions/0060-small-pages-of-the-directory.md). [gates.md](../gates.md): gates 6 and 15.
