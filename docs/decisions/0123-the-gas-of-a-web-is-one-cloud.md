# D-0123: The gas of a web is one cloud, and its threads are worked out once

- Date: 28 December 2026
- Status: accepted, but for the numbers, which are proposals until a laptop has measured them
- Decided by: the agent that builds Deep space
- Raised by: the pictures of change 17. The wisps of [D-0122](0122-the-gas-of-a-web.md) were soft bands beside the galaxies, and many galaxies lay outside of them. The owner wants a space that looks awesome and not childish

## Decision

**The gas of a web is a cloud, and no longer a swarm of wisps.** Its `spread` is a `web`, as that of the galaxies is. A cloud and a swarm that have the same seed and the same `web` lie along the same threads. Its light is that of something hot, and may have a second colour for the knots: `light: { watts: 2.3e43, kelvin: 40000, knots: 3200 }`. It dims nothing, because it is too thin. The `wisp` of D-0122 is gone from the contract.

**All webs lie in one grid of empty places, which comes again after eight of them each way.** The seed of a web shifts it in that grid, so two webs have other threads. The bends of the grid do not come again with it. So no two parts of a web look alike, though its threads are worked out for eight empty places each way alone.

**The chip works the threads out once.** Two cubes of 128 pixels each way hold, for each place in the grid, the way to the nearest thread, how full that is, and how near a knot and a sheet are. The six nearest empty places are tried, two, three and four at a time. The cubes take 16.8 MB, and are made where a plan has the gas of a web in it, whether that shows yet or not. A world without a web pays nothing for them.

**A line of sight is followed through the web in 20 steps.** Each step looks up the nearest thread, and works out as a whole how much of it the line goes through. So a thread stays sharp however long the step is. No thread is drawn thinner than half a pixel, and its light stays the same when it is widened to that.

**The picture shows the part of a web that lies about as far away as its middle.** The light falls by half of e for every 1.1 empty places before and behind that, and the steps end at 1.8 times as much. So the threads that lie far behind do not come to a haze.

**A web shows its gas while a picture holds between 26 of its empty places and a part of one.** All of it is there from 13 down to 2.2, and none is left at 0.8. Webs of three sizes hand over to each other in this way. While they do, all of them together are no brighter than one.

**While its gas still gathers, a thread is wider.** A `there` below 1 says how much has come together. At the start a thread is four times as thick as in the end.

**A picture of a web works out every pixel of its glow.** Other glows take three pixels in four from the picture before (`engine/stages/space/past.ts`). That finds the place again where the light of a pixel came from. In a web it comes from several threads, one behind another, and in a trial a quarter of the light was then beside its place while the view turned.

**Whatever goes into a thread stops there.** The five nearest empty places are looked at, so that nothing goes on past a thread into an empty place, and the bend of the grid is taken into account. Nine in ten of all galaxies that leave their place now come to lie in a sheet, a thread or a knot. The rest had too far to go.

## Why

**Wisps can not be sharp.** Each was a soft glow with a size of its own, so a thread of them was a band with soft edges. To draw it fine takes many more of them than there is room for.

**The light of a thread is known exactly.** The way to the nearest thread is all that is needed. Between the pixels of the cube it changes evenly, so 16 pixels for an empty place are enough for threads that are a fortieth of one wide.

**It costs less than it did.** The brain no longer counts the wisps of a picture, and all the room for members is left to the galaxies. What the chip pays for each picture is counted in [limits.md](../limits.md), and not measured.

## What it gives up

- A recipe can no longer say how large and how many the wisps of a gas are.
- A person who could see 8 empty places each way might find that the threads there come again, bent otherwise. No picture shows so many of them that this has been seen.
- One thread in fifty is a little off where many empty places meet, because the chip tries six of them.
- The cubes are worked out in 128 pieces, one in each picture of a run, from the first plan with the gas of a web in it on. So they are ready long before a view is wide enough to show any, and no picture has to wait for all of them. How long a piece takes on a laptop is not measured.

## What it changes

- `contract/clouds.ts`: a cloud may lie in a web, and has a colour for its knots. `contract/swarms.ts`: a member is a crowd or one thing.
- `contract/webs.ts`: the grid that comes again, and where to a galaxy goes.
- `engine/brain/gas.ts` says how much of the gas a picture shows. The counting of wisps is gone from `strewn.ts`, `exposure.ts` and `cells.ts`.
- `engine/stages/space`: `threads.wgsl` makes the cubes, `gas.wgsl` draws, and `grid.wgsl` is the grid for both and for the galaxies.
- `content/cosmos/universe.yaml`: seven swarms of wisps are six clouds.
- D-0122: its three paragraphs about wisps no longer hold. What it says of fullness, colours, rims and glows still does.
- [limits.md](../limits.md), "What a picture of deep space holds".

## How it is tested

- `tests/gpu/space.chip.test.ts`, "the gas of a web". The cubes are held against a slow oracle (`tests/oracles/webs.ts`) at 400 places. The gas is brighter where the galaxies of the same seed lie, and not where those of another seed do. It is as bright at 2.5 empty places in a picture as at 12. A picture that follows others is the same, to the last bit, as one that stands alone. A wall hides it.
- `tests/brain/gas.test.ts`: on the way from the whole universe to one galaxy the webs hand over without a jump, some gas is always seen, and all together are never brighter than one. The gas changes the brightness of nothing else.
- `tests/contract/webs.test.ts`: galaxies come into sheets, threads and knots, two webs have other threads, and what lies eight empty places on is bent otherwise.
- By eye: twelve ages from half a million years to today, and ten widths from the whole universe to our neighbours.
