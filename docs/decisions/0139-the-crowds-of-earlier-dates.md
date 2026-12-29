# D-0139: The crowds of earlier dates

- Date: 29 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: the owner asked for all times at every scale. New York can be seen at any date from 1624 on, and the kit had cars, buses and people of today alone. A street of 1850 would have been empty, or full of cabs

## Decision

**The kit has 18 more sorts of crowds**, so that a street or a harbour can have those of its own time:

| Where | What there is |
|---|---|
| In a street | Carts and wagons with their loads, coaches and chaises, people on horses, omnibuses, cars on rails that horses draw, early cars, electric streetcars, and lamps with a flame of gas |
| On foot | People in breeches and gowns, people with tall hats and bonnets, and people in long coats with soft hats |
| On the water | Canoes, sloops, ships with their sails set and the same ones at rest, steamboats and steam ferries with a wheel on each side, and ships that cross an ocean |

`kit/looks/crowds.ts` has their names and their sizes. A recipe gives one of them for the `look` of a crowd, with its years. How much of a crowd is there goes by date ([D-0149](0149-how-much-of-a-crowd-is-there.md)), so horses can give way to cars over thirty years.

**The kit knows kinds of things, and no place.** Which of them went where, and when, is for the recipe of a place to say.

**A crowd can be one of 32 sorts.** There were 16. The list is full now.

**A horse walks as a person does.** Its legs swing in two pairs, one half a round behind the other, by the way that it has gone. So the same moment shows the same step. The chip and the brain have the same table of limbs.

**What horses draw has the coat of its horses as its own paint.** The cart, its load and its driver have fixed colours. There are eight carts, five coaches and seven coats, and these numbers have no common measure, so few are alike.

**Each sort says from how close by its finest shape is drawn.** That was 48 pixels for all. A ship of 42 m has hundreds of thin parts, and at 48 pixels nobody sees one of them. For what has many thin parts it is 80 to 260 pixels.

**A shape is made when its sort is first asked for.** All of them together have 58,000 faces and take 2.8 MB on the chip. They are made when a picture first shows a crowd, a sort at a time, and pictures go on between two of them. The page that says how far something reaches makes only the sorts that it holds.

**There is one more name of a part: `timber`.** It is the wood of a cart, of a hull and of a mast. In New York it leads into the wood that a water tank leads into.

**`tools/gather/ages.py` says who went where in a town, and when.** It cuts the lines of today's crowds into pieces that have streets of one age and about as many people round them. For each piece it works out how many people lived on the hectares beside it at 17 dates, out of the houses that stood there and the count of the whole town. More people make more traffic, by a power of 0.6 for whatever drives and of 0.8 for people on foot. What drove, and from when to when, stands in tables at the top of the file. The facts of a real town stay out of the repository.

**A file that few go in is cut into longer pieces.** A piece was 20 times as long as whoever goes in it, and at least 60 m. Now it also has room for four of them, up to 400 m. In a quiet street a page would else hold as many pieces as people.

## Why

**Shapes by rule, as for today's crowds.** They come with the engine and cost no page a byte. A hull, a mast, a wheel or a horse is a function of a few lengths, so a sloop and a ship share what they have in common.

**Three ages of clothes, and not one for each decade.** At the size that people have in a street, hats, skirts and the length of a coat are what the eye reads. Those changed about 1800 and about 1910.

**A ship at rest is a sort of its own.** Its sails are rolled up, and it leaves no foam. A file without a speed would have shown ships under full sail at a pier.

## What it gives up

- How many people and carts a street had is worked out, and nobody counted them there. A recipe says of such crowds that they are an example.
- The sizes and the shapes are what such things commonly had. No single ship, coach or streetcar is drawn after a plan of a real one.
- Nobody gets on or off. An omnibus and a streetcar never stop.
- The wind always comes from behind a ship and over its right side, whichever way it goes. Nothing smokes.
- What two horses draw turns as one stiff thing with them.
- There is nothing between the early cars and those of today, so the cars of 1930 to 1960 have no look of their own. They would need a longer list.

## What it changes

`kit/templates/crowd` has `carts.ts`, `coaches.ts`, `horses.ts`, `hats.ts`, `clothes.ts`, `ships.ts`, `early-cars.ts` and `kinds.ts`. `models.ts` makes shapes a sort at a time. `kit/shaders/files.wgsl` and `engine/stages/ground/who.ts` have room for 32 sorts, and `met.ts` poses a horse. "What a picture of the ground holds by the many" in [limits.md](../limits.md) says 32.

It builds on [D-0136](0136-whoever-goes-along-a-line.md) and [D-0137](0137-what-is-there-by-the-many-close-by.md).

## How it is tested

- `tools/gather/test_ages.py` lays out a small town that is made up, and holds its crowds against the years of its streets, its piers and its water. The one command does not run it, for the same reason as the other tests of that folder.
- `tests/cook/crowds.test.ts` holds how long the pieces of a file are.
- `tests/kit/crowd/models.test.ts` holds every shape of every sort: its size, that each face is flat and none is an underside, and that a shape from afar has no more faces than one from close by.
- `tests/draw/who.chip.test.ts` has the chip find whoever goes along a line, and the last of the 32 sorts is among them.
- `tests/kit/met.chip.test.ts` asks the chip and the brain for the same limbs, those of a person and those of a horse.
