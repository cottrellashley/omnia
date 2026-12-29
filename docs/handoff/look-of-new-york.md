# How New York is drawn

For whoever goes on with the look of the ground: houses, blocks, streets, light, themes and the year, from the satellite view down to a wall. It was written on 29 December 2026, for somebody who has nothing but this repository. [The look](../look.md) holds the rules. This page says what is there, what is not, and how to go on.

## What the owner wants

- The owner's first words on it: "I'm just concerned we pick on which looks AWESOME and not childreny", and it has to be easy to "BUILD an entire MAP of the earth on top of".
- On 28 December the owner saw the same streets drawn in two ways, and chose **ink and colour**: true places, sizes and colours, laid as flat washes with fine dark lines. Realism was ruled out before that: "When we make something look exactly LIKe reality we loose peple as it TRIES and can never get there".
- **Space looks as a camera sees it, in every theme.** The ink comes in between 1,911 and 637 km on the way down.
- "stop asking me questions! I need all agents to act as they see fit to get this all done!" So choose, write down in a line what you chose, and go on.

## What is there

| What is seen | Where it is made | Why it is so |
|---|---|---|
| Washes, shade, the grain of paper, water, lines | `kit/shaders/drawn.wgsl`, `kit/shaders/paint.wgsl`, `kit/looks/paint.ts` | [D-0140](../decisions/0140-ink-and-colour-on-the-ground.md), [D-0175](../decisions/0175-one-paint-for-every-scale.md), [D-0203](../decisions/0203-shadows-ink-and-edges.md) |
| Five themes: a theme is a row of numbers | `kit/looks/themes.ts`, `contract/theme.ts` | [D-0174](../decisions/0174-a-theme-is-a-row-of-numbers.md) |
| Walls of ten sorts with their windows, and close by with real depth | `kit/looks/walls*.wgsl`, `shops.wgsl`, `stairs.wgsl`, `bricks.wgsl` | [D-0173](../decisions/0173-a-wall-close-by.md) |
| Roofs, their low walls, tanks and lifts | `kit/looks/roofs*.wgsl`, `rims.wgsl` | [D-0218](../decisions/0218-what-stands-on-a-flat-roof.md) |
| Blocks from a plane, 11 to 1.2 km across: painted roofs, yards and walls | `kit/looks/rows.wgsl`, `kit/templates/building/rows.ts` | [D-0249](../decisions/0249-a-block-shows-the-roofs-of-its-houses.md) |
| Night: lamps along the streets, lit windows, headlights. No lamps before a place had them | `engine/stages/ground/lamplight.*` | [D-0178](../decisions/0178-each-lamp-lays-its-own-light.md) |
| Trees and lawns through the year, by the light of a day | `engine/brain/year.ts`, `kit/shaders/trees.wgsl`, `kit/looks/grounds.wgsl` | [D-0248](../decisions/0248-trees-and-lawns-follow-the-year.md) |

Each has a test that asks the chip for numbers, in the folder `tests/kit`. They hold a look against a slow and plain way of working out the same thing, so they tell you at once when a change goes wrong.

## What is not finished, most useful first

1. **No laptop has timed the roofs of blocks.** On the software chip a pixel of them takes three times as long as one of gravel. Open the public page on a Mac at 3 km over Manhattan and read the speed there. If it falls under 60 pictures a second, let the light go over no edge in `shade_on_row`, or show the houses later (`HOUSE_SHOWS` in `rows.wgsl`). Ask the owner before you open anything on their computer.
2. **Some fronts have the pure colours of words.** One World Trade Center is far too blue, and a building at Battery Park is pink. A mapper wrote "blue", and that came as the blue of a screen. `tools/gather/buildings.py` has mended it (`PAINTS`), but the sample in `content/new-york` was gathered before. It goes away with the next pack.
3. **Snow** on roofs, lawns, parked cars and the top sides of branches. Ground that the engine makes itself has it since [D-0263](../decisions/0263-winter-on-made-ground.md): `cover.wgsl` lays it on the ground, and `light.wgsl` on roofs and treetops. New York only lacks its numbers, because they come with the page of what is there, and nobody asks for that page where a recipe tells of the ground. [The core](the-core-and-made-ground.md) says what to do, in item 9 of its next steps. By the rule of the globe New York gets patches from about 10 January to 20 February.
4. **Streets of 1905 have yellow double lines,** because the recipe gives every carriageway the ground `asphalt` at every date. That is for `tools/gather/ground.py`: stone setts before about 1910, and no painted lines before about 1920. It changes the pack.
5. **Doors of old houses.** Their ground floor has a gap from 30 m across.
6. **Which roofs slope is told from the mixed colour of a block.** The cook knows it. It could write the sort of roof into the row of a cluster (`dressOfAll` in `kit/templates/building/dress.ts` leaves the byte of sorts at 0). It changes the pack, so do it together with others.
7. Small things: pale bands in the river in Survey. A flat patch in the colour of water under the pink building at Battery Park. Edges of shadows below 100 m. Shadows of bare twigs that are too wide close by. Many real gables in Queens and Brooklyn are level roofs in the recipe.

What grounds are made of close by, such as grass, gravel and tar, belongs to [the page of New York](new-york.md). Trees, crowds and plants have a page of their own as well.

## How to look at it

`npm run cook -- content/cosmos` once, which takes six minutes, and then a picture at a time. Without a graphics chip one takes four minutes, and the pages are built anew for each. It is drawn twice, and the second picture is the finished one.

```sh
npm run film -- --software --cooked cooked/cosmos --size 1280x720 --from 2600 --to 2600 --into film \
  --link "chosen=block:cosmos/earth&follows=body&stars=30,20&ground=-74.0101,40.7060&date=9760,70080000000000&style=ink"
```

- `ground` is degrees to the east and to the north. `date` is a day counted from 1 January 2000, and nanoseconds of that day in universal time. The one above is an afternoon of September 2026, and `-81550,70080000000000` is the same hour in September 1776.
- `--from` and `--to` are metres along the shorter side of the picture. `style` is `ink`, `survey`, `sunbeam`, `diorama` or `nocturne`.
- Good places: SoHo `-74.0040,40.7227`, the tip of Manhattan `-74.0101,40.7060`, Midtown `-73.9857,40.7484`, Queens `-73.88,40.75`, Staten Island `-74.12,40.62`.
- Look at 12, 6, 3, 1.5 km, 700, 260, 60, 20 and 5 m, by day and at night. What is wrong mostly shows where one form gives way to the next: 6 km (houses rise), 2.4 to 0.8 km (single houses come out of their blocks), 60 m (a wall gets its depth).

`npm run -s verify rest` has the quick checks. After a change of a look run its own test in `tests/kit`, then `npm test -- tests/draw/themes.chip.test.ts tests/draw/from-above.chip.test.ts`. Only one suite that draws should run on a machine at a time.

## What was tried, and what it taught

- **A pixel has to show all that lies in it.** The wall between two roofs is thinner than a pixel at 3 km. Painted by the middle of the pixel alone, walls and shadows broke up into dots. Now a pixel works out how much of it each part covers.
- **Fade a pattern before it gets as small as a pixel,** over at least a doubling of the width. Each look has two numbers for that. A narrower band is seen as a pop.
- **A rule may never move another one's chance.** All that is made up comes from a number of the thing. When a page of buildings got a new byte, `seed_of` in `kit/shaders/faces.wgsl` had to leave it out. Otherwise every house would have got other windows, and the brick in SoHo that leads down to matter would have moved.
- **Arrays that are kept for each pixel are slow on Apple's chips,** and `pack4x8unorm` and its like are worked out wrongly by some. The check `chips` refuses those.
- **`shared`, `from`, `smooth`, `set`, `pass` and `patch` cannot be names in a shader,** and neither can the sorts of wall such as `HOUSE`, because `kit/looks/buildings.ts` makes a constant of each.
- **A change of `cook/ground`, `cook/lives`, the sizes in `kit/templates` or the sample `town.pack` makes the pack of New York useless.** Whatever can be worked out when a page is loaded should be, as `rows.ts` does it.
- **The first drawings were made outside the engine** by small programs in Python, to choose a look. Everything worth keeping is in `kit/`. Do not look for them.

No data of New York lies outside this repository that you need. `tools/gather` fetches it anew from Overture Maps, and [CONTRIBUTING.md](../../CONTRIBUTING.md), "When buildings change", says how.
