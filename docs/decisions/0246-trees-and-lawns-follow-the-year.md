# D-0246: Trees and lawns follow the year, by the light of a day

- Date: 29 December 2026
- Status: accepted. The look is the owner's, who chose ink and colour on 28 December 2026. The numbers of light are ours, and may change. No laptop has measured what it takes
- Decided by: the agent that makes New York look real
- Raised by: the ground from above, which follows its date since [D-0076](0076-the-ground-follows-the-date.md). The present of our own block is 1 January, so whoever went there with "Now" saw a brown park become a green one on the way down, between 8 and 4 km across

## Decision

**A town has the season of the place where it stands.** Four numbers say what the year does there on a date: how many leaves a tree has, how far those have turned, how far they are still young, and how far the grass has withered. The brain works them out for each ground of a picture, and the chip draws all that grows there by them.

**They follow from the light of a day alone.** That is how high the lamp climbs and how long it stands over the ground. So it follows from the latitude, and from how far the body leans. All that grows is a twelfth of a round behind it, as the ground from above is. The light of a day is counted beside one on the equator with the lamp right over it:

| What | Begins at | Is over at |
|---|---|---|
| Leaves come out | 0.70 | 0.90 |
| They are grown up | 0.92 | 1.08 |
| They turn | 0.80 | 0.66 |
| They fall | 0.68 | 0.50 |
| Grass withers | 0.95 | 0.50 |

Where the poorest day still gives more than 0.68, trees keep their leaves. So no recipe holds a calendar, and no number of the Earth stands in the engine. On the Earth it comes out like this:

| Latitude | Days with at least half of the leaves | First leaves | All of them | Half have turned | Bare |
|---|---|---|---|---|---|
| Up to 20° | 365 | | | | |
| 30° | 248 | 26 March | 26 April | 15 November | |
| 40.7°, as New York | 201 | 17 April | 11 May | 25 October | 26 November |
| 50° | 170 | 1 May | 22 May | 10 October | 6 November |
| 60° | 142 | 15 May | 2 June | 27 September | 19 October |

In Central Park the colours are usually at their peak early in November ([NBC New York, 24 October 2024](https://www.nbcnewyork.com/news/local/central-park-peak-fall-foliage-early-why/5920957/)). By this rule every tree there has turned by then, and few have lost much.

**Each tree has its own days.** One is early and another late, by up to seven tenths of the time that it takes all of them. In autumn a tree turns yellow, orange, red or brown, by its sort of leaf and by chance. Whatever runs to a point keeps its needles.

**A bare tree has all its wood.** A crown has 14 limbs, 98 more branches, 672 twigs and 2,016 shoots, laid out by one rule. A twig ends where a leaf is, so the leaves grow on it. Close by each piece is drawn by itself, and leaves fall one by one. From further off the wood is painted into the picture of the crown, beside its leaves. It is painted anew for each size of that picture, so that no limb is ever thinner than a pixel and a half. From afar a bare crown is a haze of twigs round a few limbs, and no ink runs round it.

**The wheel comes to what is there.** Where a leaf has fallen the way in leads to the bark behind it, or to the ground.

**A lawn turns to straw in winter,** about half of the way, and comes back in a fresh green. A pitch keeps more of its green, a bush loses its leaves, and a marsh turns.

**At speed** trees stand as they do at their best, and grass is as in the mean of the year. The ground from above evens out in the same way.

## Why

- **Both halves of the way down show one date, so they have to show one season.** In January the lawns of Central Park are as light and as brown as the ground from above beside them: 131, 127 and 94 of 255 in red, green and blue, where that is 143, 122 and 90. That was read from one still, 2.5 km across.
- **The light of a day tells more than the height of the lamp.** Near a pole the lamp stands low in summer, but it stands there all day. By its height alone no tree there would ever be green.
- **Half of the year has no leaves in New York.** So the way into a tree would have led into leaves that are not there.

## What it gives up

- No tree is told what species it is. Its colour in autumn is a guess, as its size is.
- One year is like the next. A warm spring comes no sooner.
- Height does not count. A tree on a mountain is green as early as one in the valley.
- Land with a dry season keeps its leaves all year, though many trees near the equator lose them then. The ground from above does turn brown there, because its numbers come from pictures by satellite.
- Many trees at 30° keep their leaves all year in truth. By this rule all of them are bare for a while.
- The wood of all twelve crowns takes 806 kB on the chip. A bare tree close by is drawn as up to 22,400 small triangles more, and fewer the further off it is. With all its leaves it has 112.
- The picture of a crown has the wood in a channel that held nothing, so it takes no more room.

## What it changes

`engine/brain/year.ts` and `season.ts` are new, and `under.ts` and `meets.ts` ask them. `engine/plan` tells the chip the four numbers for each page of a ground. `kit/shaders/leaves.wgsl`, `crowns.wgsl` and `trees.wgsl` hold the wood and the colours, `kit/looks/grounds.wgsl` the lawns, and `kit/templates/crowd` the same wood for the brain. `engine/stages/ground` draws them. [look.md](../look.md) tells how the year looks.

## How it is tested

- `tests/brain/year.test.ts`: the dates of New York and trees near the equator. On balls that lean by 0 to 75 degrees nothing jumps from one day to the next or from one year to the next, and the other half has the same half a year later.
- `tests/kit/met.chip.test.ts`: the wood of four crowns lies on the chip where the brain has it, to half a thousandth of the crown.
- `tests/draw/middle.chip.test.ts`: what the brain says lies under a pixel of a bare tree is what the chip draws there.
- `tests/draw/trees.chip.test.ts`: leaves go one after the other, a bare crown goes over from its picture into its twigs without a jump, and a fir stays as it is.
