# Handing on: every place and every age can be zoomed into

Written on 29 December 2026, for an agent that has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

## What the owner wants

The owner wants to stop at any place on the Earth, on any date back to the first continents, and zoom in. Ground that rules have made must lie there: ice, sand, stone, sea, woods. Each kind then opens into a way down of its own, as good as that of the leaf in New York. A few pieces, used again wherever they fit, give many combinations. The words are in [requirements.md](../requirements.md), R61 and R64.

## How it is built

`function (state) -> output`. Nothing is stored for a place. Four steps make its ground:

1. **What is there.** The maps of the globe say land, sea or ice at a place on a date. `content/cosmos/climate.json` gives three numbers for it: the coldest month, the warmest month and the rain.
2. **Which kind of ground.** `kindsAt` in `kit/typical.ts` chooses among the kinds in `content/cosmos/typical.yaml`. The shares of the kinds go over into each other smoothly. What somebody knows to have been there comes before the climate.
3. **What stands on it.** A kind asks for a sort, such as a tree. `standingOn` gives the plants of that sort that lived on that date and bear that climate.
4. **The pages.** A worker on the visitor's machine makes heights, covers and crowds in the form of cooked pages. The engine draws them like any other page.

## Where it stands

| Piece | State | Where |
|---|---|---|
| The rule, the climate since 540 million years ago, 27 kinds of ground | In `main` (pull request 203) | [D-0241](../decisions/0241-typical-ground-for-a-whole-globe.md) |
| **The maker of the pages**, with the brain, the loader and the cook | Works, and is not in `main`. It makes all 27 kinds from 12 km wide down to a few metres | Pull request 221, with a page in this folder on the core and made ground |
| The climate on a page of its own, on the ground of today | Its checks run | Pull request 220. The climate page is in `contract`, and D-0250 tells of it. A page in this folder on time and the old Earth follows it |
| The plants of every age: 31 plants with 19 looks | Not in `main` | Branch `claude/project-thread-vxcsu1`, with a page in this folder on plants and crowds |
| What lay where for 800,000 years, and 8,307 real towns | Not in `main` | Pull request 218 |
| Fifteen looks of natural ground, from pack ice and dunes to a bog and the floor of a wood | Not in `main` | Pull request 215 |
| Streets and houses of a typical town | Begun. The files `towns` in `contract` and `town` in the kit | On a branch of the agent that extends the contract. Its page in this folder names it |
| Fields with hedges, terraces and rice | Begun | On a branch of the agent that made pull request 218. Its page in this folder names it |
| Ways down into ice, sea-water, sand, bare stone | Being made by the agent of matter | `content/matter`, and its own page here |

A visitor sees no typical ground until the maker of the pages is in `main`. No number about its speed was measured on a laptop.

## What to do next, in this order

1. Bring the maker of the pages into `main`. All else waits for it. The best order is 220, 218, 221, and then the plants.
2. Bring in 215. It names fifteen looks in `typical.yaml`, and makes the waves of the ground broader, because those looks have shapes of their own.
3. Zoom in at the places of the table below, look at each picture from 20 km down to the material, and mend what is wrong. Most mistakes are mended in `typical.yaml` alone.
4. Add the looks that are missing: snow on land, scree, beach, open sea, dry shrub, and later lava, salt and coral.
5. Give each cover and each plant its own way down. After ice, sand and stone come needle, frond, blade, moss and bark. Until then plants lead into the leaf.
6. Then fields, villages and towns.

| Go to | On | You should find |
|---|---|---|
| 85 W, 50 N | 20,000 BC | An ice sheet |
| The sea south of Greenland | 20,000 BC, in winter | Ice floes with dark water between |
| 10 E, 24 N | Today | Dunes |
| 62 W, 5 S | Today | Rain forest |
| 100 E, 73 N | Today | Tundra |
| Land near the equator | 310 million years ago | A swamp of scale trees and giant horsetails |
| Inner land | 250 million years ago | Conifers, and desert |
| Any land | 430 million years ago | Rock with moss and small stalks |
| Any land | 1 billion years ago | Bare rock, gravel and sand |

## How to check it

- `npx vitest run tests/content/typical-ground.test.ts tests/kit/typical.test.ts tests/contract/climates.test.ts` holds the rule against what grows today at eleven places, and against what geologists say of old ages. It takes seconds.
- `npm run check -- content/cosmos` reads the recipes and says what is wrong with them, and on which line.
- `npm run cook -- content/cosmos` cooks the world and proves it. `npm run build` puts the whole site into `dist/`, and `npx vite preview --outDir dist` serves that. The address of the page holds the place, the date and the width, so copy it to come back to a view. `npm run film -- --cooked cooked/cosmos --link '<the words of a link>' --from 20000 --to 40 --each 1 --software` draws the way between two widths.
- The share `cook` of `npm run verify` did not end within ten minutes on the machine of this agent. GitHub runs it.

To make the climate again, follow [tools/climate/README.md](../../tools/climate/README.md). It names both sources, and both are free to fetch. The raw files of the model alone are 220 MB and are not kept.

## What was decided, and what did not work

- **Pieces cooked beforehand were given up.** The first plan was to cook a few patches of each kind and lay them everywhere. Making the ground on the visitor's machine needs no storage, and no patch comes twice.
- **A kind asks for a sort, never for a plant.** So nobody has to go through all kinds to add one plant.
- **The climate model is too cold away from the equator.** It is mended by what it gets wrong today at the same latitude. Ground with ice today is left out of that. Near the poles it is still too cold in warm ages: woods grew on Axel Heiberg Island 45 million years ago, and the rule lays tundra there.
- **A cell of the climate is 5 degrees wide, and knows no mountains.** A snowy peak over a warm plain is missing.
- **Before 540 million years ago** the climate of 540 million years ago holds.
- **The floes on the globe break into square steps** from about 100 m wide, because a place on the whole ball has no more digits. The made ground has to take over at about 500 m.
- **A plant may grow on some lands only.** `only in` names boxes in degrees, as the globe lies when no plate has turned. The plants' branch brings it, for cacti and others. `standingOn` then takes the place as one more fact, and a plant with `only in` stands nowhere until the maker of the pages passes it.
- **Small plants stand 1 to 3 m apart.** They can only be laid on the finest pages, near the eye.
- **The check refuses a layer that no map has.** So a new map goes in first, and its line under `under` after it.
- **All numbers for heights of hills and for how far plants stand apart are examples.** Nobody measured them.

## How the maker of the pages works

The agent that built it wrote this for those who add towns and fields, at 05:59 UTC on 29 December 2026. The files lie in `kit/templates/typical/`, and come with pull request 221. Where the code says something else, the code is right.

### How a page comes about

1. **What is there** (the file `here`), one for each cell of 39 km (level 8). It is made from the rules, the climate, the known
   ground and the maps of the globe at a date. It is a short text: which surfaces, which kinds with which share in the four
   corners of the cell, which plants and stones suit.
2. **The pages of the ground** (the file `page`): heights, covers, crowds. The name of each holds the page of the rules, the plate,
   the tile and that text, and nothing else. So a page can only be made from those. No date is in it.

The pages are asked for one by one and none waits for another. Each calls the same functions of a place.

### The functions of a place (the file `there`)

```ts
const there = groundThere(ground, apart);       // apart: how fine you look, in metres. 0 for the finest
there.goTo(placeIn(tile, across, up));          // across and up: shares of the tile, from its left and its bottom
there.height();                                 // metres over the globe. 0 at the shore, less than 0 nowhere
there.kind();                                   // the kind of ground there, by its place in there.kinds, or -1
there.inside[k];                                // how many metres the place lies inside of that kind. Less than 0: outside
```

So steep is two calls of `height()`, wet is a kind on the surface `sea`, and near the shore is a small `inside`.
A call of `goTo` with `kind` takes about a microsecond, with `height` about three.

### Tiles and their frame

A tile is `{ face, level, x, y }`. On the Earth one of level 10 is 9.8 km wide, 12 is 2.4 km, 13 is 1.2 km, 14 is 610 m,
15 is 305 m, 16 is 153 m, 18 is 38 m and 20 is 9.5 m. Toward the corners of a face it is down to 0.7 of that.
`placedIn(tile, [across, up], radius)` gives the place of a stay and a flat sheet that touches the globe there.
`sheet.offsetOf(placeIn(...).way)` gives metres to the right and ahead on that sheet. All shapes are told so.
Turn is counted from the way up in the tile.

### What a page may hold

512 stays, 8,192 faces and 65,536 bytes of shapes. Whatever goes beyond that is left out from the end, so give what matters
most first. Aim at 20 ms for a page on this machine.

### The forms

Everything is a `StayMade` (the file `placed`): `across, up, height, size, own, shape, faces`. I add `turn`.

| What | Its shape | Its five own bytes |
|---|---|---|
| A house | `bytesOf(solid, sight)` of `kit/templates/building/packed.ts` | `dressOf` in `kit/templates/building/dress.ts`; for a solid that stands for several, `dressOfAll` |
| A field, a yard, a square | `bytesOfCover(rounded({ line }, doubled), doubled)` | the look, then the order in two bytes |
| A lane, a street | the same with `width`: the line through its middle | the same |
| A hedge, a row of trees | trees: `bytesOfTrees([...])`, one place for up to some 60 of them | the look of the crowd |
| Goers on a street | `bytesOfStretch(...)` | the look of the crowd |

**Covers are told anew at every level**, because each finer level lies over the coarser one. So give fields and streets as
functions of a tile at any level from 10 to 20: I call them for each. A square of the net is 1/64 of a tile. Leave out what
is narrower than 0.6 of a square, and cut long lines at the tile with one square to spare. Which order they get is mine:
tell me only which of them lies over which.

**Houses get pages of their own**: tiles of level 15 (305 m), so 512 houses fill a dense town. A house counts as large as
0.8 times the distance to the next one, but no more than its own size. It begins to come out in a picture 267 times as wide
as that. **One solid for a row or a block** goes on tiles of level 13 (1.2 km), and says for how large houses it stands.

### Where a town is

Best is a short list in what is there: for each town that reaches into the cell its middle, how far it reaches, how many
live there, and a number by chance. It is worked out once for a cell and then stands in the name of each page, so keep it
to a few numbers. All else follows from those numbers. Two cells beside each other must say the same of a town between them.
Tell me the fields, and I add them to `Here`, or write them into the file `here` in your bundle.
