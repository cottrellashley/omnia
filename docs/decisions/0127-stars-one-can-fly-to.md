# D-0127: Stars that one can fly to

- Date: 29 December 2026
- Status: superseded for individual destinations by [D-0284](0284-when-the-way-in-opens.md). The numbers of the glare are proposals, and the look is the owner's to judge
- Decided by: the agent that builds Deep space
- Raised by: the owner's words that one is to zoom from the observable universe down to any star or planet (R37). The Sun was the only star with a name. All the others came from a rule, so none of them could be picked

## Decision

**The nearest and the brightest stars have recipes.** There are 21 of them under 18 names, all within 140 light-years. Each stands where it stands in the sky of the Earth, and is as bright, as hot and as large as it was measured. They lie among the stars that a rule lays out, and add to them.

**Two stars that go round each other are one thing with two stars in it.** Alpha Centauri, Sirius and Capella are such pairs. The pair has no body of its own, and says with its `reach` how far its stars go. So it opens on the way in, as a town does, and has a pace of its own. Each star goes round the point between them, by how heavy it is. From far off a pair has one mark and one name.

**Marks and names stay for one step further in.** All that lies in a thing has its mark while the picture lies in that thing, and in whatever lies right in it. So the stars have their names round the Sun, and the planets have theirs in the sky over the Earth. Two steps further in the marks go, as gently as the inner thing opens. So the names of stars never lie among those of the planets, nor over a globe. The stars stay as points of light. Whatever somebody has picked or marked keeps its mark, and so does all that lies on the way.

**A glare goes by how much light reaches the eye.** There is none up to a ten millionth of a watt on each square metre, which is what the brightest stars of a night sky give. From a thousand times as much on there is all of it. So the sun of a planet is a burning point, and a star among others is a point as they are.

**A star has the colour of its heat, up close too.** One that is about as hot as the Sun is golden, as before. A cooler one goes over into red, and a hotter one into white with some blue in it. The gas of a star that is half as hot again as the Sun does not boil, so its face is even and has no spots.

**The glare of a flat star is flat.** Altair, Vega, Regulus and Achernar turn once in less than two days, and are flatter than Saturn for it. The glare begins at the true edge of such a star.

## Why

**Proven stars, and few.** These are the stars that people know by name. Each number stands on the page that Wikipedia has on that star, and the pages name their papers. A test holds the recipe against the sky as it is seen from the Earth.

**Without the rule for marks, eighteen names stood over the Earth.** A map does the same: it names the towns of a country, and not those of the next continent.

**The glare had no measure.** Every lamp had as much as the Sun, however far off it was. In the first picture with twenty stars, each of them burned as a sun does.

## What it gives up

- The stars stand where they stand today, at every date. Truly each goes its own way, and a million years ago none of these was near.
- They look as they do today from their birth on. The giants among them were small and white once.
- Proxima goes round Alpha Centauri, and Castor is six stars. The recipe tells them as single stars.
- A fast star is hotter at its poles than at its equator. Here it is even.
- One who wants the name of a star while standing over a globe has to go out again, or search for it.

## What it changes

- [design.md](../design.md), "The look" and "Names". [D-0033](0033-what-is-thin-in-space.md), the row on the glare. [time-and-scale.md](../time-and-scale.md) and [vision.md](../vision.md), what there is to see among the nearest stars.
- `content/cosmos/nearest-stars.yaml` is new. So is `engine/brain/past.ts`, which holds the rule for the marks.
- `engine/brain/light.ts` and `engine/stages/system`: the glare. A plan says of each lamp how much it `glares`.
- `kit/looks/star.wgsl`: the colours. Every look of a ball is told how hot the ball is.

## How it is tested

For gates 3 and 11.

- `tests/content/nearest-stars.test.ts`: where each star stands in the sky of the Earth, how far off it is and how bright it looks, against the lists of astronomers. The two stars of Alpha Centauri stand beside each other as they were seen to in 2019 and 2020.
- `tests/brain/past.test.ts` and `tests/brain/plan.test.ts`: which marks a picture has, against the oracle in `tests/oracles/past.ts`, and that none goes at once.
- `tests/brain/light.test.ts`: how much glare a lamp has.
- `tests/draw/looks.chip.test.ts` and `tests/draw/system.chip.test.ts`: the colours of three stars, and the edge of a flat glare.
