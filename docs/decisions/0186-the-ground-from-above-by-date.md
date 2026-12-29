# D-0186: The ground from above looks as it did on the date

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that brings New York through time into the engine
- Raised by: a view that is wider than 12 km. It showed the satellite picture of today on every date, so the woods and marshes of 1625 were under the streets of 2026 until the city rose out of them. Also by the drifting continents, which need a picture of today that comes in softly at their end

## Decision

**A sheet of a picture may have a life.** It says from when to when the ground looks like this. A sheet without one shows how the ground usually looks: on every date for which no other sheet does. So a recipe keeps its picture of today as it is, and adds sheets for the past only where the ground differs.

    sheets:
      - { face: 3, level: 10, x: 685, y: 981, across: 19, up: 14, folded: today.folded, … }
      - { face: 3, level: 10, x: 688, y: 985, across: 5, up: 4, folded: in-1650.folded, …,
          life: { end: 1700 }, takes: 60 years }

**A sheet may say how long it takes to come in.** From the start of its life on it comes in place of what showed there before. At the end of that life the usual look comes back as slowly. Without a time, each change is over at once.

**On each tile the sheets follow each other.** `check` refuses two that show on one tile on one date. It refuses a change that begins before the last one is over. A tile may have no sheet on some dates, and then the tile over it shows ([D-0212](0212-the-past-may-be-told-more-coarsely.md)).

**A whole picture may take its time as well.** It then comes in from the start of its map on, over all that lies under it: the body itself, and the layers of every map that began before its own. Such a layer is hidden once the picture is there. A map that began on the same date or later lies over the picture, as every layer did until now. Where several maps have a picture on one date, that of the one that began last shows.

**The chip draws both pictures while one goes over into the other, and mixes what it sees of them.** Colour, light and slope are mixed by the share of the way that is gone. If only one of the two is here, it shows alone, and its place is never empty.

## Why

- A picture says how a wood, a field and a town differ. That is what changes most round a city, and outlines cannot tell it ([D-0172](0172-the-ground-as-seen-from-above.md)).
- The usual look without a life keeps the recipe of today's Earth as it is. The tiles that no dated sheet holds keep their pages and their lines in the directory, to the last bit.
- A sheet weighs what it weighs, whatever its years are. So the same sheet can be shown again at other dates, and moving a date makes no page anew.
- The way from one map to another belongs to the picture that comes, because nobody has to know which maps lie under it.

## What it gives up

- While one picture goes over into another, a shore that has moved shows twice, each time faintly. A coast that has to be seen on its way belongs in a layer that grows ([D-0023](0023-pages-and-grids-of-distances.md)).
- During a change a tile needs two pictures. A whole globe has up to 200 tiles of one level, and the room holds 256. So a change of a whole globe should be short, or come face by face, or spot by spot out of one sheet ([D-0221](0221-the-ground-changes-spot-by-spot.md)).
- Two maps with a picture do not go over into each other. Whoever needs that puts both into one map, as sheets.
- Each date of the past weighs as much as that much ground weighs today: about 11 KB for a tile.

## What it changes

`docs/design.md`: "One surface, from orbit to a street". [D-0172](0172-the-ground-as-seen-from-above.md): what it gave up. In the code: `contract/pictures.ts`, `contract/pictures-by-date.ts`, `contract/outside.ts`, `cook/map/lots.ts`, `cook/map/pictures.ts`, `cook/map/entries.ts`, `cook/map/by-date.ts`, `engine/brain/layers.ts`, `engine/brain/globe.ts`, `engine/brain/held.ts`, `engine/plan/plan.ts`, and the shaders of `engine/stages/surface`.

## How it is tested

- `tests/contract/pictures-by-date.test.ts`: on any date the sheet shows that is alive then, over 500 lists drawn by lot.
- `tests/contract/bad/parts.yaml`: eight recipes with sheets that do not follow each other, and what each is told.
- `tests/cook/lots.test.ts` and `tests/cook/pictures.test.ts`: the keys of a tile, and that no other tile changes.
- `tests/brain/dated.test.ts`: the two pictures that a date lies between, how far the way is gone, and what shows while one of them is missing.
- `tests/draw/dated.chip.test.ts`: on the software chip the light goes from the one to the other, and no pixel jumps where a change begins or ends.
- It belongs to gates 8 and 14.
