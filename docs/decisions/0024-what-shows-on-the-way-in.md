# D-0024: What a picture shows on the way in, by its width alone

- Date: 28 December 2026
- Status: accepted. The numbers are proposals. It takes the place of one sentence of [D-0041](0041-the-middle-of-the-picture.md), on when the top of the picture turns, and it says from where [D-0081](0081-what-stands-in-front-and-behind.md) counts. [D-0161](0161-the-layers-share-the-whole-line.md) says how the layers of a picture share the line. [D-0143](0143-how-a-thing-grows.md) says how large a thing is that gives its reach
- Decided by: the agent that built change 0009
- Raised by: change 0009. The design says that a crossing follows from the width alone, and leaves open where each one begins and ends

## Decision

Everything here goes by doublings of the width, and the date enters none of it. The middle of the picture alone goes by the width itself ([D-0223](0223-the-middle-glides-over.md)). A body counts with the largest ground that it ever has, so nothing slides, turns or fades because a body grew.

**What lies in a thing comes out of its mark.** It begins to show where the picture is 45 times as wide as the way between the two. It shows whole at half that width. The line of its orbit comes with it, and fades between a tenth and a twentieth of the radius of the orbit, where it would only cross the picture from edge to edge.

**The crossing into a thing begins at 45 of its sizes, and is over when the picture is 8 times narrower.** For a body that is the join between the stars and the ground. Its disc grows from 32 to 256 pixels in a picture 720 pixels high. For what is no body, the size is how far everything in it reaches.

**The top of the picture turns over eight doublings.** It starts to where the middle starts to slide, at 8 times the distance to what lies round the thing. It is done at a 32nd of that distance. Where 45 radii of the thing's ground are more than that, it is done there, and starts at 256 times that width.

**The middle of the picture rises to the surface of a ball.** From far out it is the middle of the ball. Between 45 radii and half of that it rises to the ground that faces the eye. How near a thing is counts from there.

**What stands in front counts from the middle of the picture,** and not from the chosen thing. A click moves the one and not the other.

- What the picture is about never goes clear, and neither does the body that this lies on. What a click has kept in detail stays for as much as still counts of it ([D-0025](0025-what-a-click-keeps-and-what-a-plan-holds.md)).
- What lies on a ground goes clear with its body. It fades as well where the eye stands less than about 6 degrees over it, before it goes behind the edge of the globe.

**A mark has a sign that is 2% of the width across from its middle,** which is 14 pixels in a picture 720 high. A body is a ball from a disc of 2 pixels on, and its sign goes once the ball is as large as the sign.

**Two globes are drawn from tiles at most,** the two nearest to the middle of the picture. One that lies wholly behind the ground in front is left out, where that ground covers the picture up to its corners. Four lamps light a picture at most, the brightest at its middle.

**A globe that is seen on edge is read at a coarser level.** Near its edge the tiles lie almost on edge to the eye, and a sharp level has thousands of them there. So the level goes down until no layer has more than 140, which is the ground that the chip is timed with ([limits.md](../limits.md)). Where the view has all of its depth it may have 200 ([D-0090](0090-space-is-seen-in-perspective.md)). A picture with more than 1280 x 720 pixels may have as many more. Ground that is seen from above stays below that, and so does a whole globe.

**All tiles of a layer are read at one level in time.** It is the finest whose keys last at least as long as one picture covers, and whose pages the line can bring at this pace. How the layers of a picture share the line is said in [D-0161](0161-the-layers-share-the-whole-line.md). While its grids are on their way, a tile shows what is held of another level ([D-0025](0025-what-a-click-keeps-and-what-a-plan-holds.md)).

## Why

- **The top turned too fast.** It turned between 4 times and 1 times the distance, which are two doublings. Half a turn then goes by at up to 135 degrees for each doubling. A zoom of one power of ten a second makes that 450 degrees in a second. Over eight doublings it is 34 for each, and less than 115 in a second. It is still done before the ground comes in front, so north is at the top before a map can be read.
- **One number for all that opens.** The join lies at 45 radii already. A thing that comes out of a mark at the same count of its own distance is 16 pixels from the middle of that mark then. So it leaves the sign as it shows.
- **The height must not jump.** At the middle of a ball a town lies a whole radius nearer to the eye than the middle of the picture. On its ground it lies beside it. With no rise between the two, the town went clear for a moment on the way in.
- **Counting from the chosen thing changed the picture at a click.** Whatever stood before the new choice went clear at once, and a click may change nothing that is seen.

## What it gives up

- From 256 times the join down to it, the picture may still turn while the middle has already come to rest. Somebody who stops half way sees a planet that leans half as far as it does.
- A third body that the view is close to stays a ball with its coarse look. In the two tiny worlds that never happens.
- With the size of a body at its largest, a body that was once larger opens a little early. In a picture 45 radii wide of the largest, a smaller one is a smaller disc.

## What it changes

`docs/design.md`: "The view". `docs/limits.md` and `limits/limits.json`: the row "The way in to a thing from what lies round it". `engine/brain/widths.ts` holds every number.

## How it is tested

- `tests/brain/edge.test.ts`: a planet behind the ground of its moon is asked for nothing, no globe is left out that any point of the picture shows, and one seen on edge has a bounded number of tiles.
- `tests/brain/stand.test.ts`: the top turns by less than 130 degrees in any power of ten, and is there before the ground comes in front. The eye and everything on the way agree with the precise oracle within a thousandth of the limit.
- `tests/brain/plan.test.ts`: a tiny step of the zoom or of a drag changes what is drawn by as little, so nothing pops.
- `tests/brain/front.test.ts`, against the oracle `front.ts`: how much shows of what stands in front.
- It belongs to gates 1, 3 and 8.
