# D-0221: The ground comes to its usual look spot by spot

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that brings the Earth of the past into the engine
- Raised by: the whole Earth from above. From the first farmers on it showed the picture of today on every date, so the fields of Iowa lay there in 3000 BC, and the Sahara was as dry as it is now

## Decision

**A sheet of a picture may tell how the ground was before.** It says of each spot how that looked, and when it came to its usual look. One such sheet tells all the dates between its two at once.

    sheets:
      - { face: 0, level: 3, x: 0, y: 0, across: 8, up: 8, folded: today.folded, … }
      - { face: 0, level: 3, x: 0, y: 0, across: 8, up: 8, folded: before.folded, …,
          before: { start: -8000, end: 2020 } }

**Its numbers lie where those of any picture lie, and mean something else.** The colour is the one from before. In the place of a river stands how much the shore of that time counts, and in the place of a road stands when the spot changed. How the ground leans, and where its rivers and roads are, only the usual look tells.

**The nearer a date is to the end, the finer it is told.** A date is a number from 16 to 247. Where the whole time is 10,000 years, two numbers lie 100 years apart in 3000 BC, 50 in AD 1, and 6 in 1900. A spot goes over while 8 numbers go by.

**One tile of the ground before does for all the finer ones under it.** A tile goes by the finest of those over it, and by one of its own level only where no coarser one tells of it. Where the ground of a tile never changed, there is no page, and neither it nor any tile in it asks for one.

**The usual look comes first in the list of a tile, or this does not count.** A tile that has a dated look before its usual one ([D-0186](0186-the-ground-from-above-by-date.md)) goes by that look alone. `check` refuses a dated sheet that begins before the last spot has changed, two sheets that tell of one tile how it was before, and one that no usual look follows.

## Why

- Fields and towns spread over a land from place to place, and a lake dries from its shore on. A picture that goes over into the next as a whole shows a continent that fades. Here a person sees fields come up along the rivers first, and the woods give way round them.
- It is cheap. A row of dated pictures costs as much as the picture of today for each date. One sheet of this kind costs a quarter as much over the line, and it tells every date.
- A whole globe has no room on the chip for two pictures ([D-0186](0186-the-ground-from-above-by-date.md), "What it gives up"). The tiles of the ground before were counted on the cooked block, over 130 views of the Earth from 60,000 km to 3,000 km across. Today at most 175 tiles are needed at once. With the ground before told as finely as today it would be 262, and the chip has room for 256. Told one level coarser it is 219.
- Each pixel answers from the date alone. So the ground is the same by whichever way a person came to a date, and time runs back as well as on.

## What it gives up

- Each spot changes once. Land that was a field and is a wood again, or a lake that came and went, needs a dated sheet.
- The past is half as sharp as today, in its colours alone. The hills keep their full sharpness.
- The page is folded with a loss, as every picture is. That can move a date by up to 8 numbers, so a spot changes a little early or late.
- Until the last spot has changed, a pixel of the ground is read from two pictures, and near the change of a level from four.

## What it changes

[D-0186](0186-the-ground-from-above-by-date.md): a change of a whole globe no longer has to be short. `docs/design.md`: "One surface, from orbit to a street". `docs/glossary.md`. In the code: `contract/pictures.ts`, `contract/outside.ts`, `contract/directory.ts`, `cook/map/lots.ts`, `cook/map/keys.ts`, `cook/map/pictures.ts`, `cook/map/folded.ts`, `cook/directory/weights.ts`, `engine/brain/cuts.ts`, `engine/brain/held.ts`, `engine/plan/plan.ts`, and `balls.ts`, `balls.wgsl` and `from-above.wgsl` in `engine/stages/surface`.

## How it is tested

- `tests/contract/pictures.test.ts`: the numbers run on with the dates, and a spot that changes is half changed on its own date.
- `tests/contract/bad/parts.yaml`: four recipes that go wrong, and what each is told.
- `tests/cook/lots.test.ts`, `tests/cook/keys.test.ts` and `tests/cook/pictures.test.ts`: when a tile goes over spot by spot, which tile of the ground before it goes by, and that no page is made where nothing changed.
- `tests/brain/dated.test.ts`: both pictures are asked for together, and neither of them ever shows alone.
- `tests/draw/by-spot.chip.test.ts`: on the software chip each spot shows as it was until its own date, from afar and from close by. No pixel jumps where the time begins or ends.
- It belongs to gates 8 and 14.
