# Going on with plants, and with all that stands or goes by the many

Written on 29 December 2026, for an agent that has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

It covers trees and all other plants, cars, carts, boats, street lamps and people, and the ways in from these to what they are made of. [Change 0018](../changes/0018-lives.md) is the page of the whole piece.

## What the owner wants

The owner zoomed into a tree of New York, on into one leaf and down to its chlorophyll, and said: "The animation for zooming into leaves is SO AWESOME." The same is wanted "accross many combinations as possible": go back to any age, stop at any place, find the plants of that place there, and go in on them as on that leaf. The words are in [requirements.md](../requirements.md), R61 and R64.

## What works

| Piece | Decision note |
|---|---|
| Crowds: a recipe says where trees stand, and along which lines cars, boats and people go. The chip finds for each picture who is in it | [D-0135](../decisions/0135-what-is-there-by-the-many.md), [D-0136](../decisions/0136-whoever-goes-along-a-line.md) |
| Close by, every leaf is drawn by itself, and people, cars and ships are round. What lies in the middle of the picture is found without the chip | [D-0137](../decisions/0137-what-is-there-by-the-many-close-by.md) |
| The crowds of New York from 1624 to today: clothes, horses, carts, coaches, streetcars, sails and steam | [D-0139](../decisions/0139-the-crowds-of-earlier-dates.md) |
| The ways into a leaf, cloth, skin, hair, leather, rubber and glass fibre | [D-0138](../decisions/0138-the-way-into-what-grows.md) |
| 21 plants of all ages and climates, from the first stalks 430 million years ago to a cactus of today, and the table that says which of them stands where and when | [D-0255](../decisions/0255-the-plants-of-every-place-and-age.md) |

No laptop has timed any of it. The software chip draws a wood close by in 1 to 5 seconds, and that says nothing about a real one.

The plants stand on the ground of every place, at any date, and a turn of the wheel leads from a wood of any age into one leaf and down to its atoms. That was looked at on the page itself, for the Amazon of today and for a wood of 280 million years ago. The ground under them is made by rule and is a piece of its own: [typical-ground.md](typical-ground.md) tells of its rules, and [the-core-and-made-ground.md](the-core-and-made-ground.md) of how it is made.

## Where things are

| You want | Look at |
|---|---|
| How each plant grows, and what it looks like | `GROWTHS` and `PLANTS` in `kit/looks/plants.ts` |
| Where each leaf and each stalk lies | For the brain `sprays.ts`, `leaves.ts` and `outlines.ts` in `kit/templates/crowd`. For the chip `sprays.wgsl`, `leaves.wgsl` and `outlines.wgsl` in `kit/shaders`. **Both say the same, so change both** |
| How crowns are painted, and how a tree is drawn from afar and close by | `crowns.ts`, `trees.wgsl` and `leaves.wgsl` in `engine/stages/ground` |
| All sorts of crowds, with their names | `kit/looks/crowds.ts` |
| The shapes of people, cars, carts and ships | `people.ts`, `clothes.ts`, `cars.ts`, `carts.ts`, `ships.ts` and others in `kit/templates/crowd` |
| Which plant lives when, where and in which climate | `things` in `content/cosmos/typical.yaml`, with its sources in `plants.yaml`. The rule is `standingOn` in `kit/typical.ts` |
| What each part is made of | `parts` in `typical.yaml` and in the ground of a town. What no ground names counts as a leaf, by `engine/brain/under.ts` |
| Where the crowds of a real town come from | `tools/gather`: `crowds.py` for today, `ages.py`, `by_date.py` and `afloat.py` for earlier dates. [CONTRIBUTING.md](../../CONTRIBUTING.md) says how to run them |
| The programs that wrote the ways in | `tools/matter`, and [the page of these seven](../../tools/matter/shared/README.md) |

## To add a plant

1. Choose a growth in `kit/looks/plants.ts`, or write a new one. That is some 20 numbers: how many stalks, how steep, how long, how the leaves sit.
2. Add a look to `PLANTS`, and the same name to `CROWDS` in `kit/looks/crowds.ts`. 51 of 64 sorts are taken. All 40 pictures of crowns are taken too, so a new growth raises `CROWNS.many` in `kit/shaders/pieces.ts`, and with it the room on the chip.
3. Look at it, as below. Then run `npx vitest run tests/kit/crowd tests/kit/met.chip.test.ts tests/draw/crowns.chip.test.ts`. They find a crown that does not fill its picture or reaches out of it, and a rule that says two things on its two sides.
4. Give it its years, its climate, its size and its source in `typical.yaml` and `plants.yaml`. Where it grows in some parts of the world alone, name them under `only in`, as the globe lies today. Then run `npx vitest run tests/content/typical-ground.test.ts` and `npm run check -- content/cosmos`.

## What to do next, in this order

1. **Ways in for a needle, a frond, a blade of grass and moss.** All of them lead into the leaf of a plane tree now. Each needs three or four steps of its own: the whole of it, a cut across it, its cells. Then it joins the leaf at `block:matter/leaf/cell` or at one of its green grains, because from there on all plants are alike. Write it with a program in `tools/matter`, as the leaf is, and name the material under `parts` in `typical.yaml`.
2. **Bark.** A stem leads into plain wood. Bark differs more than leaves do: plates of a pine, scars in rows on a scale tree, ribs of a horsetail, rings of a palm. One material with a pattern for each would do.
3. **Leaves behind leaves.** From about 2 m wide down, the gaps in the crown of a broad tree show the picture of the crown behind, and its pixels are seen as squares. The plan: in `fn leaf` of `engine/stages/ground/trees.wgsl`, cut that picture into whole leaves once one of its pixels is wider than 3 to 6 pixels of the screen, and do the same in `metInClumps`.
4. **More looks for little work.** A larch that turns gold and sheds its needles (the table has larches, and they look like firs), a birch, a gum tree, a cypress, a baobab, and a cactus with a crown of arms as in East Africa. Before trees there was Prototaxites, a trunk without leaves up to 8 m high.
5. **Night and speed.** As many people and cars are out by night as by day. While time races, a street is empty, and the design promises the threads of light that cars draw.
6. **Cars and coats of 1935 to 1960.** They look like those of today.
7. **The outline of a town by date,** made in the cook and drawn by nobody. [Change 0018](../changes/0018-lives.md) says under which commit it is parked.

## Faults that are known

| What one sees | Where |
|---|---|
| The shadow of a tree lies far from its foot where the land has no cover of its own. The globe shows there, and it lies lower than the land | `engine/stages/ground/tree-shade.wgsl` |
| The shadow of a person is missing close to the feet, from 3 m wide down | `engine/stages/ground/file-shade.wgsl` |
| Arms stand a little off the shoulders, seen from very near | `kit/templates/crowd/people.ts` |
| Cars go through each other at crossings, and so do barges and ferries where their lines cross | [D-0136](../decisions/0136-whoever-goes-along-a-line.md) says why |
| A bus among cabs turns like a cab, because a sort has one length | The same |
| The streets of 1905 have the double yellow lines of today | The look `asphalt` in `kit/looks/grounds.wgsl` |

## How to look at it, and how to check it

- **`npm run look -- cooked/cosmos docs/handoff/plants-and-crowds/places.json.txt looked`** draws the ten places of the table below on the ground that is made by rule. That takes the software chip some five minutes, and `npm run cook -- content/cosmos` has to cook that world before, which takes some six. To see another place or date, write it into a copy of [that file](plants-and-crowds/places.json.txt).
- [look-at-a-crowd.test.ts.txt](plants-and-crowds/look-at-a-crowd.test.ts.txt) draws any plant, car or person on the empty ground of a tiny town, from any width. Its first lines say how.
- [what-grows-where.ts.txt](plants-and-crowds/what-grows-where.ts.txt) says which ground and which plants a place had on a date, wherever its land lay then.
- [zoom-in-anywhere.ts.txt](plants-and-crowds/zoom-in-anywhere.ts.txt) turns the wheel on the page as a visitor does, at any of these places, from the tops of the trees down to the atoms, and keeps a picture of each step. Its first lines say how.
- `npm run way -- leaf` draws a way in from step to step, without a world round it.
- `node tools/verify/quick.ts` runs all checks that are no tests in a quarter of a minute. Run it before each push.
- The tests of this piece: `tests/kit/crowd`, `tests/kit/met.chip.test.ts`, `tests/cook/crowds.test.ts`, `crowds-by-date`, `low-plants` and `planted` beside it, `tests/brain/under.test.ts`, `tests/content/typical-ground.test.ts`, and in `tests/draw` those named `trees`, `crowns`, `plants`, `who`, `traffic`, `middle` and `lamplight`.
- Tests that draw need all of a small machine. Run one or two files at a time, with `--testTimeout 160000`. One that runs out of time takes the next one in its file with it.

## Ten places to look at

A place is told as it lay on the globe on that date, first in degrees to the east and then to the north.

| Place | Date | Width | You should find |
|---|---|---|---|
| -111.8, 32.2 | Today, in June | 60 m | Arizona: high cacti with arms, among bushes and tufts of grass |
| -62, -5 | The same | 40 m | The Amazon: a closed roof of crowns, with palms and tree ferns below |
| 34.8, -2.4 | The same | 60 m | East Africa: umbrella trees on grass, and bushes |
| 65, 50 | Today, in May | 12 m | The steppe: tufts of grass on dry ground |
| 100, 73 | Today, in July | 5 m | The tundra: cotton grass and moss round shallow water |
| -82, 47 | 50 million years ago | 90 m | Broad trees, firs and palms side by side |
| -28, -46 | 150 million years ago | 90 m | A wood of araucarias |
| -38, 15 | 210 million years ago | 14 m | Cycads and seed ferns |
| 51, -56 | 280 million years ago | 90 m | A wood of glossopteris, with leaves like tongues |
| 12, 48 | 310 million years ago | 90 m | Scale trees, giant horsetails and ferns |

## Data that a machine needs to make New York's crowds again

- **The crowds themselves** lie in the recipe of the whole city. [The page about the pack of New York](new-york-pack.md) says where that is. Change them there with a small script. To lay all of them out anew takes the raw maps too.
- **The facts for the dates before today** are in [new-york-crowds.json.txt](plants-and-crowds/new-york-crowds.json.txt): how many people lived in each borough by year, the lines of streetcars, omnibuses and ferries with their years, and the woods. `ages.py` reads that file as it is. Some lines are from memory, and say so.

## What was decided, and what did not work

- **No models of plants.** A rule of 20 numbers draws a crown on the chip, and nothing has to be loaded for it.
- **All crowns at the start** took too long, and New York needs twelve of forty. So the others are painted once one of them comes near ([D-0255](../decisions/0255-the-plants-of-every-place-and-age.md)).
- **Low plants on the pages of trees** put thousands of them into each picture. They lie on squares of 32 m now, and trees on squares of 128 m.
- **A crowd of one page for each street** made the lists too long once every date was in. Lines are cut into longer pieces where few go along them.
- **A drawing in place of a measured molecule** was given up. Where a protein was measured, the way in has every atom of it.
- **Grass lit like a leaf** was half black, because one blade shades the next, and thin blades take far more light than that. Now a blade counts as looking mostly up.
- **Stripes on narrow leaves.** A pixel covers far more across the leaf of a palm than along it. Whoever lays a pattern on a leaf measures the pixel on that leaf, in both directions, or the pattern turns into stripes.
- **What the cook makes of a town is held by a key.** A change in `cook/ground`, `cook/lives` or the sizes in `kit/templates` may ask for a new pack of New York. `tests/content/packs.test.ts` says when.
- `pack4x8unorm` and `pack2x16unorm` are refused in shaders, because chips round them each in its own way.
