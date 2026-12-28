# D-0120: Swarms and clouds are laid out by rule

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract
- Decided by: the agent that builds Deep space
- Raised by: change 17. A recipe could not hold a swarm or a cloud, so nothing could stand between a system and the top of the ruler. A review of the first draft of this note then showed that a galaxy with true numbers came out nearly empty

## Decision

**A recipe says what a swarm or a cloud is like, and never where each star is.** It gives a seed, a count and a shape. Where each member lies follows from these and from the date alone. So every visit shows the same, and nothing about a member goes over the line.

**The rule is written once,** in `contract/laws.ts`, `members.ts`, `crowds.ts`, `webs.ts` and `seeds.ts`. The cook, the brain and the tests all use that. The chip has it a second time in its own language, and a test holds the two against each other.

### Where the members lie

All lengths are in metres round the middle of the thing, along its axes. Where the reach of the thing changes with the date, they go with it. They are given as they are at the last of its sizes.

| Shape | What it is for | Where the members lie |
|---|---|---|
| `ball` | A cluster, the bulge of a galaxy, a halo of comets | Evenly in the ball, up to a sharp edge. With a `half`, it is fullest in the middle and thins out to nothing at its edge |
| `disc` | A galaxy, a belt, a ring | Evenly over its face, up to a sharp edge. With a `half`, it is fullest in the middle and thins out to nothing at its edge. Half lies no further than `thick` above or below its plane |
| `web` | The galaxies of our part of the universe | In sheets and threads round empty places that lie `voids` apart |

These are the shares, for a radius of 1:

- **A ball.** Without a half, the share within r is r³. With one, it is 1 - (1 - v²)², where v is r (1 + a) / (r + a), and a follows from the half.
- **A disc, outward.** Without a half, the share within r is r². With one, it is W(s) = s ((1 + c)² / (s + c) - c), where s is r², and c follows from the half. A hole with its edge at i cuts the middle out, and the rest is shared anew: (W(s) - W(i²)) / (1 - W(i²)).
- **A disc, across.** The share goes as z / √(z² + h²), and is cut off at 10 h. So that half of all lies within `thick`, h is 1.744 times as much.
- **Round the middle** it is even everywhere.

### The web

The middles of the empty places are strewn by the seed, one in each cube of a grid whose sides are `voids`. A place counts as nearer to some of them than it is, by up to 0.7 of the square of a side, so that some are larger than others. The grid is bent by 0.22 of a side.

Whatever starts somewhere goes away from the middle that is nearest to it. Of 100 members, 30 go into the sheet where two middles are equally far, 42 into the thread where three are, and 20 into the knot where four are. The other 8 stay in the empty places. None goes further than 0.9 of a side. Each stays behind by up to 0.55 of its way, and few by that much, so a thread is dense in its middle and thins out from there.

### How great each one is

**A swarm says what its members are like by the two ends, and how many are about as great as the greatest.** A member that n others are greater than has

most × (1 + n / greatest) ^ p

in its radius and in its light, where p is such that the last one has the least. So the first few have nearly the same. After them, each halving holds so many times more than the one before, and always as many times more. `greatest` is 1 where a recipe does not say.

**Without `greatest` a true galaxy would be empty.** It has 10¹¹ stars, and the brightest gives a hundred million times as much as the faintest. If only one were the greatest, that one star would have the brightest place alone, and nearly all of the light would come from a handful. True galaxies have thousands of stars that are about as bright as any can be.

The colours are shared out evenly by 1 / kelvin, whatever the size.

### How a swarm is cut up

This is how the engine finds the stars of one place without counting through all the others.

- **By distance, into 32 bands,** each with as many members, wherever a swarm does not go round as one piece. All in a band go round together.
- **By greatness, into levels.** The first holds the greatest 512 of each band, and every other level eight times as many as the one before it.
- **By place, into cells of 512 members.** A cell lies over eight cells of the next level. It is halved three times, always across its longest side.

The numbers of each member are thrown from the seed of its cell, in 32 bits, so the chip comes to the same ones. Each has a strip of the ranks of its level to itself, and its rank is a whole number.

### Going round

There are three ways: as one piece, at one speed as in a galaxy, and as planets do. On day 0 of the calendar all lie where the seed puts them. The period of a band is that of the distance within which half of the band lies, in whole nanoseconds. It is worked out with products and square roots alone, so every machine comes to the same.

**The arms of a disc are light that goes round, and no crowd of stars that stays together.** What an arm has reached shines, and dims once the arm has gone by. The arms go round as one piece, with a period of their own. Each is wound up by its `pitch`. At the `zero` of its turn, one of them crosses longitude 0 at the distance that half of all lies within. Toward the middle the arms fade out, from half of that distance down to a ninth of it. Between two arms the `strength` is what is missing, and further out a fainter arm lies there.

### What a cloud gives and takes

**A cloud is gas or dust, and never stands for stars.** The light of stars that are too faint to be told apart comes from their own swarm. The engine knows how much of it each picture leaves over, and lays that out as a glow.

- **Its `light`** is all that it gives out by itself: as a glowing body of some kelvin, or in a few pure colours, as a thin gas that hot stars shine on.
- **Its `dims`** is the share of the light from behind that is lost on the way through it from above to below, at the distance from its axis that half of it lies within. It takes more further in, and less further out. In a disc with arms, that is the mean of all round.
- **Its `rags`** says how torn it is.
- **Its shape** is a ball or a disc. There is no web of gas yet.

Where all the light of a thing is told as one lamp ([D-0028](0028-a-thing-between-two-others.md)), a pure colour counts for as many kelvin as the body has that is brightest at its wave. That is 2.8978 × 10⁻³ divided by the wave in metres, by the law of Wien.

### Coming and going

`there` gives the share of the members, or of the gas, that is there from a date on. Between two dates it goes evenly from the one to the other. Each member comes at a date of its own.

### What cannot be

A swarm or a cloud that lies wholly inside the ball of its thing would never show, and a ring does not begin inside it. No member is larger than what all of them fill. None goes round faster than light, which is the one law of nature with a number of its own here. All of this is refused.

### Left open on purpose

- **On the ground.** The threads for the ground and for a town full of lives add a fourth shape beside the three, with the plate that carries it. Until then, a swarm on the ground is refused.
- **From rows of data.** A list of true stars is laid beside the rule, and does not change it.
- **From a file of a simulation.** A cloud then names its bricks in place of its shape.
- What else no swarm and no cloud can say stands in [contract-gaps.md](../contract-gaps.md).

## Why

**By rule, because a rule has no end.** A galaxy has some 10¹¹ stars. At 8 bytes each they would be 800 GB. By rule they weigh about 200 bytes, and there is always a nearer star to fly past, however far in a person goes.

**Shares that can be turned round.** Each of these shapes gives a share for a distance, and the distance for a share, with sums, products and square roots alone. So the engine can make the stars of one small place without counting through all the others. A disc that falls off as e to the minus r has no such answer.

**Light that goes round, because stars do not.** The stars of a galaxy go round once in 100 million years near its middle and once in 500 million at its edge. Arms made of the same stars would be wound up into a blur after a few rounds. The arms of true galaxies are a wave as well.

**The two ends and the greatest, because that is what sources give.** They say how bright the brightest and the faintest star is, how many there are, and how many of them are giants. How many times more there are with each halving follows from the four.

**One period for a band.** The cook, the brain and the chip have to turn a star by the same angle after a billion years. A period that each works out by itself would differ in its last digit, and after a thousand rounds a star would stand elsewhere.

## What it gives up

- Every member goes round in a circle, level with the disc. None bobs through the plane, and no orbit is an ellipse.
- Two neighbours in one band never pass each other. At the edge between two bands they do.
- No member can be chosen, and none has a name. A star that matters is a thing with a recipe, and stands among the others.
- A disc is fuller round its half than a true galaxy. With a half at 0.3 of the radius, it holds a third there of what its middle does, where e to the minus r would leave a fifth. At three times the half the two are alike again.
- A cloud has one light and one colour. The red and the blue gas of a galaxy are two clouds.

## What it changes

- `contract/amounts.ts`, `crowds.ts`, `laws.ts`, `members.ts`, `seeds.ts`, `spreads.ts`, `swarms.ts`, `webs.ts` and `clouds.ts` are new. `contract/parts.ts` takes both kinds. `contract/fit/space.ts` holds them to things in space. `contract/outside.ts` hands on the rule of each.
- `cook/outside` gives a parent the rules of what is strewn round a child, counts them for how far the child reaches, and adds up their light. `cook/cover/promises.ts` counts them for what there is to see.
- [design.md](../design.md), "The ten kinds of asset", [glossary.md](../glossary.md) and [contract-gaps.md](../contract-gaps.md).

## How it is tested

For gates 1, 3 and 5.

- `tests/contract/bad/swarms.yaml` and `bad/clouds.yaml` hold every refusal with its message. `tests/contract/swarms.test.ts` says what a sound recipe reads as.
- `tests/contract/laws.test.ts`: half of the members lie within the `half` and within `thick`, equal steps hold equally much, and how full a place is comes to the same as counting.
- `tests/contract/crowds.test.ts`: the first has the most, the last the least, and the sum of all is the sum of each.
- `tests/contract/members.test.ts`: every member of a small swarm once, each in its cell and with the rank of its level. A swarm of 2 × 10¹² down to its smallest cells, where every star still has a place of its own. The periods against the distances of the members themselves.
- `tests/contract/webs.test.ts`: the empty places are empty, and the threads and knots are full.
- `tests/cook/light.test.ts` and `outsides.test.ts`: the light of a swarm counted star by star, and how far a thing with stars round it reaches.
