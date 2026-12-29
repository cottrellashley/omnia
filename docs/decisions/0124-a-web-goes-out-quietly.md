# D-0124: A web goes out quietly

- Date: 28 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them
- Decided by: the agent that builds Deep space
- Raised by: a film of the whole zoom. On the way in, between 10 and 4 billion light-years, a few strings of galaxies stood out like comets, and a knot of the larger web swelled into a pale blob

## Decision

**What melts away has less say in how bright a picture is.** The crowds of a web stand for galaxies that are too far off to be seen one by one, and melt away as those come near. As much of its light as is left, so much does a swarm count when the brightness of a picture is found. Before, the picture grew brighter to make up for what had melted, so the last few crowds became the brightest of all.

**While a web melts, it is drawn no brighter than it would be by itself.** The picture grows up to 500 times brighter as it goes over from the crowds of one web to those of the next, because those are as many times fainter. The greater web is held back by just as much. So what is seen of it only ever becomes less.

**It melts within one doubling of the width.** Half of its light is left where a crowd has a radius of a 300th of the width. That is 0.996 of it at twice that width, and 0.004 at half of it.

**A crowd that comes near melts by itself.** The chip leaves half of the light of a crowd whose radius is a 130th of the width of the picture where it lies, and less the nearer it is. So none becomes a soft disc before the eye.

**No thread is far brighter than the next.** The light of what lies in a web goes up evenly from 0.15 where the least has come together to 0.65 where the most has. It went from 0.08 to 1, and with the square.

## Why

**The film showed it.** The same views were drawn again at 18 widths between 26 billion and 300 million light-years. The strings now lie along the gas as fine points, and the blob is gone.

**It costs nothing.** The brain takes as long as before: 2.0 ms for the picture in the middle of a zoom from the whole universe to 200 million light-years, on the machine that builds this. No laptop has timed it.

## What it gives up

- Between two webs, at about 11 billion light-years, there are few points for a moment, and the gas alone shows the threads. There is no room on the chip for all crowds of the finer web yet.

## What it changes

- [D-0121](0121-how-deep-space-is-drawn.md), "How bright a picture is" and "What a member looks like", and [D-0122](0122-the-gas-of-a-web.md), "No two threads are as full as each other".
- `engine/brain/exposure.ts` and `strewn.ts`, `engine/stages/space/members.wgsl`, and `contract/webs.ts`.

## How it is tested

- `tests/brain/space.test.ts`, "a web that melts away while the crowds of the next one come". Over 35 widths, the greater web never gets brighter beside what it would be alone, and is gone at the end. By the rule before this, that fails.
- `tests/gpu/space.chip.test.ts`: the chip lays out a web of crowds as the slow oracle says, with those that melt before the eye.
