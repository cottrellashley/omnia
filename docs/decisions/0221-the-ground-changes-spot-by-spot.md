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

**Its numbers lie where those of any picture lie, and mean something else.** The colour is the one from before. In the place of a river stands when its shore came to where it is, and in the place of a road stands when its colours came. How the ground leans, and where its rivers and roads are, only the usual look tells.

**The shore of a spot has a date of its own.** The sea came to New York some 7,000 years before the town did. With one date for both, the two ran into each other along every coast, and a grey rim of today's towns lay round the harbours of 1700. Where the sea comes over flat land, the line of its shore is as bold as that of a shore that stands.

**The nearer a date is to the end, the finer it is told, and the beginning is told finely as well.** A date is a number from 16 to 247. Where the whole time runs from 10,000 BC to 2020, two numbers lie 54 years apart at first, 102 in 3000 BC, 68 in AD 1, 8 in 1900 and 2 in 2000. A spot goes over while 8 numbers go by.

**One tile of the ground before does for all the finer ones under it.** A tile goes by the finest of those over it, and by one of its own level only where no coarser one tells of it. Where the ground of a tile never changed, there is no page, and neither it nor any tile in it asks for one.

**A page of the ground before may take 9.6 KB, and one of the usual look 21.6 KB.** One page of the ground before serves four tiles of the usual look or more, so a quarter of it counts for each. Both together stay under the 24 KB for a tile ([D-0184](0184-a-tile-is-weighed-with-those-beside-it.md)).

**Old water counts as deep.** The usual look says how deep water is where water lies today ([D-0076](0076-the-ground-follows-the-date.md)). Of a lake that is gone it says nothing. So no sea that falls lays such a lake dry. It freezes where snow lies on the land of today.

**A tile that has an older look of its own at first keeps the colours of that.** Only its shores go by spot then ([D-0186](0186-the-ground-from-above-by-date.md)). So the woods round New York in 1625 are as sharp in 9000 BC, and the land that the sea took lies before them. A look that tells by itself how deep its water is needs no other sheet for that. Its shores follow from the height of the sea, at its own sharpness ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)). That holds until the next look begins to come in, if it comes in slowly. A tile that shows its usual look first and then another one, before each spot has changed, shows the tile over it until then. `check` refuses a dated sheet that begins before the last spot has changed, two sheets that tell of one tile how it was before, and one that no usual look follows.

## Why

- Fields and towns spread over a land from place to place, and a lake dries from its shore on. A picture that goes over into the next as a whole shows a continent that fades. Here a person sees fields come up along the rivers first, and the woods give way round them.
- It is cheap. A row of dated pictures costs as much as the picture of today for each date. One sheet of this kind costs a quarter as much over the line, and it tells every date.
- A whole globe has no room on the chip for two pictures ([D-0186](0186-the-ground-from-above-by-date.md), "What it gives up"). The tiles of the ground before were counted on the cooked block, over 130 views of the Earth from 60,000 km to 3,000 km across. Today at most 175 tiles are needed at once. With the ground before told as finely as today it would be 262, and the chip has room for 256. Told one level coarser it is 219.
- Each pixel answers from the date alone. So the ground is the same by whichever way a person came to a date, and time runs back as well as on.

## What it gives up

- The shore of a spot changes once, and so do its colours. Land that was a field and is a wood again, or a lake that came and went, needs a dated sheet.
- The past is half as sharp as today, in its colours alone. The hills keep their full sharpness.
- The page is folded with a loss, as every picture is. That can move a date by up to 8 numbers, so a spot changes a little early or late.
- Until the last spot has changed, a pixel of the ground is read from two pictures, and near the change of a level from four.
- The past has the seasons of today. A wood that stood where a field lies now turns to straw in the same months as that field.

## What it changes

[D-0186](0186-the-ground-from-above-by-date.md): a change of a whole globe no longer has to be short. `docs/design.md`: "One surface, from orbit to a street". `docs/glossary.md`. In the code: `contract/pictures.ts`, `contract/outside.ts`, `contract/directory.ts`, `cook/map/lots.ts`, `cook/map/keys.ts`, `cook/map/pictures.ts`, `cook/map/folded.ts`, `cook/directory/weights.ts`, `engine/brain/cuts.ts`, `engine/brain/held.ts`, `engine/plan/plan.ts`, and `balls.ts`, `balls.wgsl` and `from-above.wgsl` in `engine/stages/surface`.

## How it is tested

- `tests/contract/pictures.test.ts`: the numbers run on with the dates, and a spot that changes is half changed on its own date.
- `tests/contract/bad/parts.yaml`: four recipes that go wrong, and what each is told.
- `tests/cook/lots.test.ts`, `tests/cook/keys.test.ts` and `tests/cook/pictures.test.ts`: when a tile goes over spot by spot, which tile of the ground before it goes by, and that no page is made where nothing changed.
- `tests/brain/dated.test.ts`: both pictures are asked for together, and neither of them ever shows alone.
- `tests/draw/by-spot.chip.test.ts`: on the software chip each spot shows as it was until its own date, from afar and from close by. No pixel jumps where the time begins or ends. An old lake stays full while the sea stands low. A pond dries long before the ground round it turns green, and finer tiles with an older look lose their bay to the sea.
- `tests/content/earth-before.test.ts`: the Earth itself, held to what is known. People could walk to Britain, the Sahara was green, the Aral Sea was full, and Iowa was farmed long after France.
- It belongs to gates 8 and 14.
