# D-0120: Swarms and clouds are laid out by rule

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that builds Deep space
- Raised by: change 17. A recipe could not hold a swarm or a cloud, so nothing could stand between a system and the top of the ruler

## Decision

**A recipe says what a swarm or a cloud is like, and never where each star is.** It gives a seed, a count and a shape. Where each member lies follows from these and from the date alone. So every visit shows the same, and nothing about a member goes over the line.

**The two kinds share one way of saying how something is spread.** All lengths are in metres round the middle of the thing, along its axes. Where the reach of the thing changes with the date, they go with it.

| Shape | What it is for | Where the members lie |
|---|---|---|
| `ball` | A cluster, the bulge of a galaxy, a halo of comets | Evenly in the ball, up to a sharp edge. With a `half`, it is fullest in the middle and thins out to nothing at its edge. For a radius of 1, with v for r (1 + a) / (r + a), the share within r is then 1 - (1 - v²)², and a follows from the half |
| `disc` | A galaxy, a belt, a ring | Evenly over its face, up to a sharp edge. With a `half`, it is fullest in the middle and thins out to nothing at its edge. For a radius of 1, with s for r², the share within r is then s ((1 + c)² / (s + c) - c), and c follows from the half. Across the plane, the share goes as z / √(z² + h²), up to ten times h |
| `web` | The galaxies of our part of the universe | In sheets and threads round empty places. The middles of the empty places are strewn by the seed, `voids` apart, and each member lies where two, three or four of them are equally far |

**A swarm says what each of its members is like by the two ends.** The n-th greatest of all has most × (least / most) ^ (ln n / ln count), in its radius and in its light. So there is one greatest, and each halving holds so many times more than the one before. The colours are shared out evenly by 1 / kelvin, whatever the size.

**The members of a swarm may go round.** There are three ways: as one piece, at one speed as in a galaxy, and as planets do. On day 0 of the calendar all of them lie where the seed puts them.

**The arms of a disc are light that goes round, and no crowd of stars that stays together.** What an arm has reached shines, and dims once the arm has gone by. The arms go round as one piece, with a period of their own. They fade out toward the middle.

**A cloud says what it gives and what it takes.** Its `light` is all that it gives out by itself. Its `dims` is the share of the light from behind that is lost through its middle. Its `rags` says how torn it is.

**Both may come and go.** `there` gives the share of the members, or of the gas, that is there from a date on. Between two dates it goes evenly from the one to the other. Each member comes at a date of its own.

Left open on purpose:

- **On the ground.** The threads for the ground and for a town full of lives add a fourth shape beside the three, with the plate that carries it. Until then, a swarm on the ground is refused.
- **From rows of data.** A list of true stars is laid beside the rule, and does not change it.
- **From a file of a simulation.** A cloud then names its bricks in place of its shape.

## Why

**By rule, because a rule has no end.** A galaxy has some 10¹¹ stars. At 8 bytes each they would be 800 GB. By rule they weigh about 200 bytes, and there is always a nearer star to fly past, however far in a person goes.

**Shares that can be turned round.** Each of these shapes gives a share for a distance, and the distance for a share, with sums, products and square roots alone. So the engine can make the stars of one small place without counting through all the others. A disc that falls off as e to the minus r has no such answer.

**Light that goes round, because stars do not.** The stars of a galaxy go round once in 100 million years near its middle and once in 500 million at its edge. Arms made of the same stars would be wound up into a blur after a few rounds. The arms of true galaxies are a wave as well.

**The two ends, because that is what sources give.** They say how bright the brightest and the faintest star is, and how many there are. How many times more there are with each halving follows from the three.

## What it gives up

- Every member goes round in a circle, level with the disc. None bobs through the plane, and no orbit is an ellipse.
- No member can be chosen, and none has a name. A star that matters is a thing with a recipe, and stands among the others.
- A disc is fuller round its half than a true galaxy. With a half at 0.3 of the radius, it holds a third there of what its middle does, where e to the minus r would leave a fifth. At three times the half the two are alike again.
- A cloud has one light and one colour. The golden middle of a galaxy and its blue arms are two clouds.

## What it changes

- `contract/amounts.ts`, `contract/spreads.ts`, `contract/swarms.ts` and `contract/clouds.ts` are new. `contract/parts.ts` takes both kinds. `contract/fit/space.ts` holds them to things in space.
- [design.md](../design.md), "The ten kinds of asset", [glossary.md](../glossary.md) and [contract-gaps.md](../contract-gaps.md).

## How it is tested

`tests/contract/bad/swarms.yaml` and `tests/contract/bad/clouds.yaml` hold every refusal with its message. `tests/contract/swarms.test.ts` says what a sound recipe reads as. The places themselves are tested with the code that works them out, later in change 17: half of the members lie within the `half`, and the counts of each halving are those of this note. Gate 1 and gate 3 are the ones that it serves.
