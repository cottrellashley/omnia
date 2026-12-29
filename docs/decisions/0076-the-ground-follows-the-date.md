# D-0076: The ground from above follows its date

- Date: 28 December 2026
- Status: accepted for how it is told and drawn. How white a wood is under snow, how fast ice freezes and how bright lamps are is ours, looked at on the software chip, and may change
- Decided by: the agent that draws the Earth from space
- Raised by: the owner's words that every scale is to go through all of its time. The picture of the Earth ([D-0074](0074-the-real-earth-from-above.md)) showed one summer day for ever: no snow in January, no lamps by night, no ice age, and a sea of one blue

## Decision

**A tile of a picture may have a third part, `times`.** It says for every second pixel each way how the ground differs from the picture, in four numbers of a byte. [`contract/ground-by-date.ts`](../../contract/ground-by-date.ts) lays them out.

| Number | What it tells |
|---|---|
| `snow` | How low the lamp has to stand for snow to lie on land, or ice on water. At one end always. At the other never, and how much colder it has to get there ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)) |
| `leaves` | In which half of the year the land is green, and how much of that it loses in the other half. On water how much of its floor is seen ([D-0077](0077-the-sea-tells-how-deep-and-how-clear-it-is.md)) |
| `deep` | Under the sea how deep that is, down to 160 m. On land how much light its lamps give, told as the fourth root of the light, so that a village stands out of the dark once its tile was folded |
| `ice` | How much of the most ice has to lie on the world before some of it lies here. On a deep sea, before its ice stays all year |

**One picture so serves every date.** Nothing is drawn beforehand for a month or an age, and nothing is loaded when the date moves. Snow comes down a mountain as evenly as the date goes.

**A season is told by the way to the lamp alone.** The brain says how high it stands over the equator now, and where that was a quarter of a round before. Every time in between follows from the two. Leaves follow the lamp a twelfth of a round later, snow a ninth, and ice on water five parts in 24. So a moon has the seasons of its planet, and no number of the Earth stands in the engine.

**At speed the seasons even out.** Where the rounds pass too fast to be followed ([D-0190](0190-one-hour-and-one-day-at-speed.md)), a place is as white as the share of the year in which snow lies there. That share follows from how high the lamp can stand. So no white flickers over a continent.

**What changes over many years stands in the recipe of the map,** as short lists by date: how many of the lamps are lit (`lamps`), how much of the most ice lies there (`ice`), and how high the sea stands (`sea`). Without a list all lamps are lit, there is no old ice, and the sea stands as it does in the picture.

**The shader changes the ground before it draws it.** So the natural Earth and that in ink show the same snow.

- Snow lies thinner where it is steep, and woods stand out of it and stay dark. Its edge is broken up.
- Withered land turns to straw. Its colour mixes with a pale yellow of the same light.
- Ice on water has floes at its edge, with dark water between them.
- The floor of a shallow sea shines through. Water takes the red out of it first. In ink the wash is paler over the whole shelf of a sea. Close to the ground that goes, and only the shore makes it paler, as it does where the ground is drawn by itself.
- Lamps shine where the Sun is down. The fewer are lit at a date, the larger the towns that they are in. The faintest numbers tell of none, because a tile comes back a little uneven once it was folded.
- Old ice hides the land, its shores, rivers and roads. How it looks, and how it meets the ice on the sea, stands in [D-0078](0078-the-real-earth-goes-through-the-ice-ages.md).
- Where the sea has fallen below its floor there is land, which goes on from the land beside it.
- Close to a shore each side reads its own pixels, so no rim of shallows runs round a coast.

**`times` lies in a file of its own beside the sheet,** and `npm run fold` folds it. A recipe without it stays right, and its ground does not change.

## Why

- A picture for each month would weigh twelve times as much, and would jump or blur from one to the next. Four numbers weigh about 2.5 KB a tile, a fifth of what a tile takes without them.
- Snow lies about as long before one day of the winter as after it, so one number for a place is enough. In the climate record of 2011 to 2024 that day comes some 40 days after the shortest one, over all land of the north where snow comes and goes. For ice on the sea it is some 76 days.
- The numbers are the same for every body with a season, so Mars can have its caps by the same means.

## What it gives up

- A tile takes 408 KiB on the chip and not 340. All 256 take 102 MiB, 17 more than before.
- One year is like the next. A hard winter or a dry summer is not told, and no snowfall of one day.
- A place has one season of snow and one of leaves in a year. Land with two rains is told by the stronger one.
- Ice that went another way than it came is not told: every ice age has the shape of the last one at the same amount of ice.
- The lists by date stand in what the parent holds of a thing, so they have to stay short. Many numbers in even steps take little room, and so all ice ages of the last 3.3 million years are told ([D-0078](0078-the-real-earth-goes-through-the-ice-ages.md)).
- The land that comes up when the sea falls has a made-up colour, mixed with that of the land beside it.
- Heavy tiles lose more of their faintest detail, so that all three parts fit into 24 KB. Over a dense city the lamps of single streets run together.
- While one old look of a place goes over into the next, both share the line, and hardly any room is left for this part. So where nothing in it is sharp it is written without its last three folds, and adds some 200 bytes to a page. An old look is given such numbers: snow and lamps as today, with no edge at the shore. It counts as water of which nothing is told. It never freezes, and lamps shine over it only where a road crosses it. The first look of a place has numbers of its own, because nothing goes over into it.
- The chip reads one more texture for each pixel of ground, and works a pattern out where the edge of snow or ice runs. On a software chip the difference drowned in the noise of the machine, which was about a fifth. It is not measured on a real chip.

## What it changes

`contract/ground-by-date.ts`, `contract/pictures.ts`, `contract/amounts.ts`, `cook/map`, `cook/command/fold.ts`, `engine/brain/dated.ts`, `engine/plan/plan.ts`, `engine/load`, `engine/run/held.ts`, `engine/stages/surface`, `kit/shaders/by-date.wgsl`, [design.md](../design.md), [CONTRIBUTING.md](../../CONTRIBUTING.md) and [sources.md](../sources.md).

## How it is tested

- `tests/contract/pictures.test.ts` and `tests/cook`: the third part comes back as it was written, beside a drawn sheet and beside a folded one. A page without it stays as it was.
- `tests/brain/ground-by-date.test.ts`: the season against a sine that anybody can work out, for a planet and for its moon, at rest and at speed, and the lists by date.
- `tests/kit/by-date.chip.test.ts`: what the shader makes of the numbers. `tests/draw/by-date.chip.test.ts`: a globe is white in the winter of its own half, lamps shine by night alone, and in an ice age old ice hides the land and a shallow sea is dry.
