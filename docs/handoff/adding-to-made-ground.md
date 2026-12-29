# Adding fields, towns and anything else to made ground

Made ground is what the visitor's own machine lays wherever no recipe tells of a place. [The core and the made ground](the-core-and-made-ground.md) says where it stands, and [D-0253](../decisions/0253-ground-that-is-made-where-it-is-seen.md) how it works. This page is for whoever puts more on it: fields, streets, houses, hedges. The makers are in `kit/templates/typical/`.

## How a page comes about

1. **What is there** (`here.ts`), one for each cell of 39 km, which is a tile of level 8. It is made from the rules, the climate, the known ground, and the maps of the globe at a date. It is a short text: which surfaces a part of the cell has, which kinds of ground with which share in its four corners, and which plants and stones suit.
2. **The pages of the ground** (`page.ts`): heights, covers, crowds. The name of each holds the page of the rules, the plate, the tile and that text, and nothing else. So a page can be made from those alone. No date is in it.

No page waits for another. Each calls the same functions of a place.

## The functions of a place

`groundThere` in `there.ts` gives them:

```ts
const there = groundThere(ground, apart); // how fine one looks, in metres. 0 is the finest
there.goTo(placeIn(tile, across, up)); // shares of the tile, from its left and from its bottom
there.height(); // metres over the globe. It is 0 at the shore, and never less
there.kind(); // the kind of ground there, by its place in there.kinds, or -1
there.inside[at]; // how many metres the place lies inside of that kind. Less than 0 is outside
```

So steep is two calls of `height()`, and wet is a kind on the surface `sea`. `there.fromShore(at)` says how many metres away the line between land and water is, for the kind of ground at that place in `there.kinds`.

## Tiles and their frame

On the Earth a tile of level 10 is 9.8 km wide, one of level 13 is 1.2 km, of level 15 305 m, of level 18 38 m, and of level 20 9.5 m. Toward the corners of a face of the globe it is down to 0.7 of that.

`placedIn(tile, [across, up], radius)` in `placed.ts` gives the place of a stay, and a flat sheet that touches the globe there. `sheet.offsetOf(placeIn(…).way)` gives metres to the right and ahead on that sheet. Every shape is told in those.

## What a page may hold

512 stays, 8,192 faces and 65,536 bytes of shapes. What goes beyond that is left out from the end. So give first what matters most.

| What | Its shape | Its five own bytes |
|---|---|---|
| A house | `bytesOf(solid, sight)` in `kit/templates/building/packed.ts` | `dressOf` in `kit/templates/building/dress.ts`, or `dressOfAll` for a solid that stands for several |
| A field, a yard, a square | `bytesOfCover(rounded({ line }, doubled), doubled)` in `kit/templates/cover/packed.ts` | The look, and then the order in two bytes |
| A lane, a street | The same with a `width`. The line is the one through its middle | The same |
| A hedge, a row of trees | `bytesOfTrees` in `kit/templates/crowd/packed.ts`, one place for up to some 60 of them | The look of the crowd |

**Covers are told anew at every level,** because each finer level lies over the coarser one. So give fields and streets as functions of a tile on any level from 10 to 20. A square of the net is 1/64 of a tile. Leave out what is narrower than 0.6 of a square, and cut long lines at the edge of the tile with one square to spare. A side that a tile cuts is a "cut", and no line of ink is drawn along it.

**The layers.** Each level has 16 places for covers over one another (`LAYERS_FROM` in `contract/made.ts`): four for the kinds of ground, four for the strips along a shore, four for fields and four for towns. A globe may have 64 covers, and a kind four of them.

**On the way in the highest layer is first.** While a finer level comes in, each of its layers has a part of that way for itself (`partOfWay` in `kit/templates/cover/packed.ts`), and the lowest is last. So nothing shines through what lies over it. What people made and what lies along a shore come out in the first third of the way (`MADE_BY_PEOPLE` and `ALONG_SHORES` there), and the kinds of ground under it share out the rest, on every tile of a globe where anybody ever lives.

**What hides the ground from afar.** Trees come out from some 1.4 to 2 km wide on, and houses not before 4 km. Until then only the look of the ground can tell of them. The look of the floor of a wood shows its crowns while a pixel is wide, and they fade away as the eye comes closer (`crowns_over` in `kit/looks/wilds/forest-floor.wgsl`). A town whose houses are not out yet needs the same in the colours of its roofs.

**Shores and ice** come out of the maps in `surfaces.ts`, and out of the picture of the globe in `pictured.ts`. That one goes by the rules of the globe's own shaders. Whoever changes how `from-above.wgsl` or `dated.wgsl` read a picture has to change it there as well, or the ground stops looking like the globe above it. `tests/kit/made/pictured.test.ts` compares the numbers of both.

**Houses get pages of their own,** on tiles of level 15. Then 512 of them fill a dense town. A house counts as large as 0.8 times the way to the next one, and never as larger than it is. It begins to come out in a picture 267 times as wide as that. One solid that stands for a row or a block goes on tiles of level 13.

## Where a town is

It is best told by a short list in what is there. For each town that reaches into the cell that list has its middle, how far it reaches, how many live there, and a number by chance. All else follows from those. It stands in the name of each page that reads it, so keep it to a few numbers, and give it only to those pages. Heights read neither fields nor towns, so their names hold neither. Two cells beside each other have to say the same of a town that lies between them.
