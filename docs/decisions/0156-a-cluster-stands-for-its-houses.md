# D-0156: From afar one cluster stands for the houses of a block

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. Every number here is a proposal that no laptop has measured
- Decided by: the agent that mends the cook, with the threads that draw New York and its ground
- Raised by: the owner's wish to zoom from the satellite into all of New York without a break. The engine draws what is 2.7 pixels large or more. So in a picture 6 km wide only the towers of a city stood there, and the ground between them was bare

## Decision

**A recipe can ask for clusters.** The `clusters` of a ground have three numbers. `gaps` says how many metres may lie between two houses that belong together. `up to` says how high a building may be that is in a cluster. `size` says how large each house of a cluster counts as.

**A cluster is one solid.** It has the outline of its houses with the gaps between them filled, a flat roof as high as they are on average, and their colours by how much each of them covers. It is as sure as the least sure of its houses. The streets are wider than the gaps, so a cluster is what stands on one block. What is higher than `up to` stands by itself at every width, and so does a house without a neighbour.

**A cluster is a stay like any other.** It lies on the pages that all stays lie on, with its years, and the machine of the visitor makes its faces in the same way. Nothing in the engine knows what a block of houses is. A page says of its stays only that they stand for others, and how large those count as (`stands for`).

**The houses of all clusters come out at one width,** because each counts as `size` large. **The clusters stay until the houses are out in full, and then they sink.** They begin to sink where the picture lets out what is half as large as a house, and are gone where that is a third (`sunkAt` in `contract/lives.ts`). So the houses grow through their cluster, and no place is ever left empty. Where the page of the houses comes late, the cluster waits until they have risen ([D-0039](0039-what-comes-late-rises-from-the-ground.md)). As it sinks it takes on the colours of its ground.

**Through the years a cluster changes when the houses have.** It is made anew once an eighth of what is built in its square of 500 m is another than before. At the present it is always right. One that takes over from another is no new thing: it does not rise again.

**The numbers for a city of today** are 8 m for the gaps, 30 m for the height and 9 m for the size. The houses begin to come out where the short side of the picture is 2.4 km, they are out in full at 1.2 km, and the clusters are gone at 0.8 km.

## Why

Counted on 13 by 13 km of New York as it stands today, about 126,000 real buildings that are not in this repository, in pictures of 1280 x 720 round Union Square, from nothing:

| Short side of the picture | Stays drawn | Over the line |
|---|---|---|
| 12 km | 32,000 | 1.4 MB |
| 6 km | 35,000 | 1.8 MB |
| 3 km | 25,000 | 1.5 MB |
| 2 km | 30,000 | 1.7 MB |
| 1.4 km | 17,000 | 1.2 MB |
| 700 m | 10,000 | 0.8 MB |
| 100 m | 4,000 | 0.3 MB |

- The number of things in a picture stays about the same, however large the city is.
- Two forms that change over into each other by fading would both be half there on the way. A solid that sinks hides less and less, and is never half there. No shadow and no line of ink has to be drawn twice.
- A cluster is found on a grid of cells a quarter of a gap wide, and its line may stray by two of them, which is 4 m. That is 1 pixel where the houses begin to come out, and 4 where the clusters are gone. Where it may stray by little more than one, the lines of that city have 150,000 corners and not 93,000.
- Another part of the project made all that is built in a town into one flat shape through all its years. That shape can be the wash under the clusters, in pictures wider than these. The two do not need each other.

## What it gives up

- A cluster has one height. A row of low houses with one of 29 m between them looks lower and more even than it is, until the houses come out.
- In a town with many years, a house can be missing from its cluster, or be there too long, until an eighth of its square has changed.
- The 8,403 clusters of that city make its pages of stays 6% larger, 8.3 MB where they were 7.8. On the machine that runs the agents they add about a tenth to the time of the cook.
- Where a picture has more pages than it may have, the smallest things come out later, and their clusters stay for longer (D-0131). A picture that is both dense and very wide still loses its smallest clusters.

## What it changes

`contract/ground.ts` and `contract/lives.ts`. `cook/ground/clusters.ts` is new, with changes in `buildings.ts`, `against.ts` and `cover.ts` beside it, in `cook/lives` and in `cook/work/steps.ts`. `kit/templates/building/dress.ts`, `kit/templates/building/polygon.ts` and `kit/shaders/lives.wgsl`. `tools/gather/gather.py` asks for clusters in the ground of every city that it gathers. `engine/brain/standing.ts`, `engine/brain/lives.ts` and `engine/plan`. [design.md](../design.md), "On a globe", and the [glossary](../glossary.md).

## How it is tested

- `tests/cook/clusters.test.ts`: in random towns, which houses are together is held against every pair of them. Every corner of a house lies in its cluster, and nothing in it lies further from a house than half a gap. Through random years no house is shown twice, and at the last date none is missing. A town with a row, a tower and a lonely house goes through the whole cook and its proof.
- `tests/brain/sinking.test.ts`: in 300 pictures of a made-up town, no house is there in part without its cluster at full height, and no cluster is asked for once it has sunk.
- `tests/kit/lives.chip.test.ts`: the chip lets a stay sink as far as its page says.
