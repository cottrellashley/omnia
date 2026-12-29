# D-0066: The order in which tiles are asked for

- Date: 28 December 2026
- Status: accepted. Its numbers come from a simulation, and the rig has to confirm them. [D-0160](0160-the-order-of-loading-in-parts.md) spreads the work of it over three pictures, and says how long it takes. [D-0165](0165-a-zoom-out-that-stays-sharp.md) changes how many bytes may come while the view moves
- Decided by: the agent that measures the engine
- Raised by: a simulation of a zoom, a stop and a jump over a home line, before the loader of change 0010 is built

## Decision

**Tiles are asked for in a fixed order**, which is written as code in `engine/brain/order.ts`. It looks at the pictures as they will be when what is asked for now can be drawn, if the view goes on as it goes now.

1. What makes every place true: the pictures 150 and 300 ms after that moment, two levels coarser than they need.
2. The picture itself, nearest to its middle first. What is out of the picture 150 ms later is left out.
3. What lies round it: a picture twice as wide, one level coarser than it needs, and then pictures 4, 8 and 16 times as wide, two levels coarser.
4. What lies further on: the pictures 150 and 300 ms later. Where they need finer tiles than the picture itself, as on the way in, they come before what lies round it.

**The loader takes from that order while the line has room.**

- It has a third more bytes under way than the line brings in one round trip. On a line of 30 Mbit/s with a round trip of 60 ms that is 285 kB.
- It makes the order anew for every third picture, and less often where nothing was missing ([D-0160](0160-the-order-of-loading-in-parts.md)). It does so at once when the view starts, stops or jumps, and when a page of the directory has come.
- With each tile it asks for the page of the directory that names the quarters of that tile.
- On a flight it takes from two such orders in turn, one page from each: that of the view at which the flight ends, as if the eye were there at rest, and that of the pictures on the way ([D-0091](0091-how-moving-feels.md)).
- It never takes back what it has asked for.
- While the view moves it keeps to the bytes of the [limits](../limits.md). At rest it uses the whole line.

A settled picture is drawn at one level, as before. A live one shows at each place the finest tile that is there.

## Why

The design said that the next tiles are the neighbours, and left their order open. The obvious order is the level of the picture of now, with the middle first. These are both, in a simulation with 30 Mbit/s, a round trip of 60 ms, 24 KB for each tile, 50 ms to unpack and pages of the directory for 16 tiles. It ran on a machine in the cloud, over 18 random places of a globe of the Earth's size, with 40 jumps and 5 stops for each. No laptop and no real line took part.

| What a person does | The level of now | This order |
|---|---|---|
| Zooms in by one power of ten a second: pictures with a place that is not true | None | None |
| The same by two powers of ten a second | 83% | 2% |
| Zooms out by one, 1.5 s after a jump | 99% | 1% |
| The same by two | 99% | 9% |
| Drags the ground by one picture a second, 1.5 s after a jump | 98% | 1% |
| Stops a zoom: the picture is sharp, for 95% | After 0.94 s | After 0.78 s |
| Jumps with nothing held: the picture is true, for 95% | After 1.10 s | After 0.43 s |
| The same: the picture is sharp, for 95% | After 1.10 s | After 1.13 s |

With 12 KB for each tile a stop is sharp after 0.37 s and a jump after 0.75 s, so each byte that the cook saves is seen.

**What each part is for.** Each was left out once, in the same simulation.

- Without the first, 95% of jumps are true after 1.05 s, and 62% of the pictures of a zoom out by one power of ten a second have a place that is not true.
- Without what lies round the picture, 9% of the pictures of that zoom out have an empty place.
- Without what lies further on, 19% of the pictures of a zoom in by two powers of ten a second have a place that is not true.
- On the way in a picture needs a whole level of finer tiles at once. With those asked for last, a zoom in by one power of ten a second over a line of 100 Mbit/s and 40 ms, with 15 KB for each tile, had all of them in time in 78 of 100 pictures. With those asked for right after the picture it is 90. What leaves the picture within 150 ms does not count there, because nobody asks for it.

**What was left out.** A longer rule put the places first that lie furthest behind. It brought almost nothing, so the plain list stands. Going by the mean speed of the last 0.6 s was no better than going by the speed of now. An order that is made anew for every sixth picture was worse.

**What the model of the line is worth.** The same loader ran in the pinned Chrome, over a line slowed to 30 Mbit/s and 60 ms on the same machine. There a level was whole after 154 ms in the middle case and 216 ms for 95%, and in the simulation after 167 and 200.

This is no scheduler that prices worth against cost, which [change 0009](../changes/0009-the-brain.md) rules out. It is a list. [D-0160](0160-the-order-of-loading-in-parts.md) says how long it takes to work out, with the tiles of the pictures that lie ahead.

## What it gives up

- It asks for what may never be seen: up to 5% of the bytes of a zoom, about a quarter of those of a drag, and a third of those of a jump that nothing follows.
- A zoom out by two powers of ten a second is not solved. In 9% of its pictures some place is stretched more than four times.
- The numbers are for one connection that loses nothing. With one packet in 10,000 lost, one answer in twenty 0.3 s late and tiles of many sizes, 95% of jumps were true after 0.6 s and sharp after 1.5 s.
- How the loader finds out what a line can bring is not decided here. [D-0067](0067-how-much-is-under-way.md) does that.

## What it changes

`docs/design.md`: "One surface, from orbit to a street", "The middle of the zoom" and "The parts of the engine". `docs/limits.md`: "The line". The pages of changes 0009 and 0010. In the code: `engine/brain/order.ts`.

## How it is tested

- `tests/brain/order.test.ts`: at rest, on the way in and on the way out, over random places and widths, the tiles come in the order above, none comes twice, and none that is here comes at all.
- The same file rides over an imitated line, `tests/home-line.ts`, with tiles as heavy as the limits allow. A jump is true in time, a zoom in and a zoom out stay true, and a stop is sharp within a second.
- The loader of change 0010 rides over the same line, and is held to the same marks.
- It belongs to gates 7 and 16.
