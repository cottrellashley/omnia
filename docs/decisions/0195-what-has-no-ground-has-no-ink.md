# D-0195: What has no ground has no ink, and ground goes on where its map ends

- Date: 28 December 2026
- Status: assumed until the owner confirms
- Decided by: the agent that draws the planets
- Raised by: going close to the Sun, to Jupiter and to the Moon

## Decision

**A body that has no ground is never drawn in ink and colour.** What is seen of it is light, gas or cloud, and that stays as a camera sees it at every width and in every theme. Each look in the kit says whether it is such a one: the two stars, the four gas giants, and the cloud and the haze that hide a ground. While a body changes from a look with a ground into one without, the ink goes as far as the change has gone.

**Where the map of a body ends, a rule goes on.** A pixel of our maps is 1.3 km wide on the Moon, 4 km on Ganymede and 107 km on Jupiter. Below that each look has a pattern: ever smaller craters on rock and on old ice, the same under dust on Mars, cracks in young ice, rough ground on a moon that is laid down anew all the time, and threads of cloud on a gas giant. A look without a map goes on in the same way.

**A pattern begins at the pixels of the map, and ends at those of the picture.** So it adds nothing where the map shows the ground itself, and nothing flickers. Its craters stand on a ladder of sizes that begins at the body itself, each 2.35 times as fine as the one before. So they stay where they are when a finer map takes over. No more than seven sizes are worked at one place.

## Why

**Ink belongs to ground.** The owner chose it for the way down to the streets of the Earth (R54). A star has no edge that a pen could draw, and its colour jumped to a deep orange on the way in. Jupiter did the same.

**A ground that ends in a blur looks like a fault.** At 200 km of the Moon there was nothing left but soft patches of grey. [look.md](../look.md) already says what to do where nobody knows: a rule fills it in, and what comes out looks like its kind. True craters go on in just that way, from the size of a basin down to that of a grain.

## What it gives up

- Nobody has measured these small craters and cracks, and no word on the page says so yet. They are part of the look, as the light on a wave is. No name, no line and no number ever hangs on one.
- Close to a body the pattern costs a chip more than the map alone. It has not been measured on a laptop. A globe like the Earth has none, so the globe that the owner called smooth costs what it did.
- The places on a body run out of digits at about a hundred-thousandth of its radius. So where a picture shows less than some 100 m of the Moon, nothing finer comes.

## What it changes

- `kit/looks/grains.wgsl` holds the patterns, and `kit/looks/looks.ts` says which look has which one, and which have no ground.
- `engine/shared/theme.ts` keeps the ink away. `engine/stages/surface/balls.wgsl` and `from-above.wgsl` lay the pattern under a map.
- [look.md](../look.md), "The way down". [design.md](../design.md), "The look". [vision.md](../vision.md), "The Solar System".

## How it is tested

- `tests/draw/theme.test.ts`: each look with a ground is drawn from close by, none without is, and a change between the two goes evenly.
- `tests/draw/looks.chip.test.ts`: at 1/3000 of a radius the ground of each kind still shows something, where a plain ball shows nothing.
- `tests/draw/cost.chip.test.ts` holds the globe to the work that it took before.
