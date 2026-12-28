# D-0212: The past may be told more coarsely than today

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that brings New York through time into the engine
- Raised by: the old looks of the ground round New York. The picture of today is told down to pixels of 10 m. Nobody knows the ground of 1720 that finely, and yet the finest picture of today would have shown on that date, streets and all

## Decision

**A tile shows its usual look only on the dates on which the tile over it does.** The usual look is that of a sheet without a life ([D-0186](0186-the-ground-from-above-by-date.md)). Where the coarser tile shows an old look, or is on the way to or from one, the finer tile has nothing to show on those dates, unless a sheet of its own says how it looked then.

**A tile with nothing to show on a date is replaced by the tile over it.** That one is drawn larger, as every tile is whose finer ones are not here yet. So a recipe gives an old look as finely as it is known, and no more finely.

**Something shows everywhere on every date.** `check` asks this of the coarsest level alone. A finer level may be silent for as long as it likes.

**Nothing blends into nothing.** Where a tile falls silent, or speaks again, the change is over at once. The change that a person sees is the one of the tile over it, and it goes on until the end before the finer one speaks again.

## How an old look leaves room for a zoom

While one look goes over into the next, a tile needs both. A steady zoom has room for 24 KB a tile, over the 30 heaviest tiles of a level ([D-0184](0184-a-tile-is-weighed-with-those-beside-it.md)). The picture of today takes about 20 KB there, so no second one fits beside it.

A recipe solves that with a light twin of the picture of today. The last old look goes over into the twin, and the twin gives way to the sharp picture at once. Both show the same ground, so only its finest grain changes. Round New York each old look takes at most 12 KB a tile on average, and so does the twin. Any two of them take 83% to 96% of the room.

## Why

- A past that is drawn as finely as today would be mostly made up. A coarser one is honest, and it weighs less.
- Without this rule every level would need its own old look for as long as the coarsest has one. The four finest levels of the picture round New York hold most of its bytes.
- The tile over a silent one is held anyway, because it stands in while finer tiles are on their way. So a silent tile costs nothing on the chip.

## What it gives up

- On a date of the past the ground can be blurred from close by, where the finest old look is drawn many times larger. The drawn ground of a town rises before that ([D-0204](0204-the-ground-rises-out-of-the-picture.md)).
- On the last date of a change, the sharp picture comes at once.

## What it changes

[D-0186](0186-the-ground-from-above-by-date.md): what `check` refuses. `docs/design.md`: "One surface, from orbit to a street". In the code: `contract/pictures.ts`, `contract/pictures-by-date.ts`, `cook/map/lots.ts`, `cook/map/pictures.ts`, `engine/brain/entries.ts`, `engine/brain/globe.ts`, `engine/brain/held.ts`, `engine/brain/ahead.ts`.

## How it is tested

- `tests/cook/lots.test.ts`: over 300 lots of sheets drawn at random, a finer tile shows its usual look on a date only where the tile over it shows its own, and nothing goes over into nothing.
- `tests/cook/pictures.test.ts`: the pages of a finer tile say from when to when it is silent.
- `tests/contract/pictures-by-date.test.ts`: what shows on a tile that has no usual look.
- `tests/brain/dated.test.ts`: on a date on which a tile is silent, the tile over it is drawn in its place and asked for, and the silent one is not.
- It belongs to gates 8 and 14.
