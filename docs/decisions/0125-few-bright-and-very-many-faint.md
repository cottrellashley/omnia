# D-0125: Few bright galaxies and very many faint ones

- Date: 29 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them
- Decided by: the agent that builds Deep space
- Raised by: a look at the web on the owner's Mac. Between 1 and 20 billion light-years across, its points were all about as bright as each other, and looked like confetti

## Decision

**A web has the spread of light that has been counted.** In our own universe a few galaxies are very bright, some twenty billion are as bright as ours or brighter, and the rest, hundreds of times as many, are faint. The groups and clusters that they stand in are like that too. The recipe now says so. Before, the brightest of a swarm was only some 15 to 100 times as bright as its least one.

**One light is the least that shows, for a star and for a galaxy.** It is a twentieth of one whose middle is white. For a web it was eight times as much, because nearly all in it were as bright as each other. What is a little brighter than that fades in over a factor of two, as a star does.

**A picture of a web shows about 40,000 points.** It was 24,000. Most of them are now so faint that they are seen only as dust along the threads.

**A sharp screen has finer points.** The core of a point is drawn narrower by the square root of how many times 720 pixels the short side of the picture holds, and as much brighter that all of its light is kept. So on a screen of 1,440 pixels a core reaches 1.2 pixels in place of 1.7.

**The whole thins out toward its edge.** What can be seen of the universe has no wall round it. Its light goes down over the outer four fifths of the square of its radius. It was two fifths. So the middle, where a line of sight goes through the most, is the fullest.

**The brain knows how many members are laid out in vain.** Members go to the chip by whole cells, and a cell that only touches the picture is laid out whole. What lies in a web may also have moved out of its cell. Both are counted now before the brightness of a picture is chosen. Before, the cells turned out to be more than there was room for, so all but the brightest of their members were left out.

## Why

**The numbers are from surveys.** How many galaxies there are of each brightness is as Blanton and others counted it in 2003. All of them together give as much light as Driver and others measured in 2016. How many groups there are of each weight is as Driver and others counted it in 2022.

**It shows more for the same work.** As many members are laid out as before, and never more than there is room for. In a picture 420 million light-years wide, about 9,000 of them are seen, where 4,400 were. The slow oracle counted them.

## What it gives up

- The light that a galaxy of the web needs to be seen is still up to four times what a star needs, where the picture has no room for all. Then the faintest are left out.
- The recipe has no galaxy as bright as the very brightest that are known. By that count, about one in 1,500 of those that are as bright as ours is brighter than its limit.

## What it changes

- [D-0121](0121-how-deep-space-is-drawn.md), "How bright a picture is".
- `content/cosmos/universe.yaml`, the great walls, the clusters and the galaxies.
- `engine/plan/space.ts`, `engine/brain/exposure.ts`, `cells.ts` and `strewn.ts`, `contract/webs.ts`, and in `engine/stages/space` the members, the stars, the gas and the lens.

## How it is tested

For gates 3, 4 and 9.

- `tests/content/web.test.ts`: the recipe has as many galaxies of each brightness as have been counted, to within a factor of two, and all of them give as much light as has been measured. At six widths a picture has a few bright points and very many faint ones. At 35 widths there is room for nearly all that shows by itself. The recipe before this fails all four.
- `tests/gpu/space.chip.test.ts`: a star has as much light on a sharp screen as on a coarse one, and a finer middle. The chip lays out both kinds of web as the slow oracle says.
