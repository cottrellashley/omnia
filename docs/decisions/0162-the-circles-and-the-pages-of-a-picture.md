# D-0162: What lies outside a circle is not asked for, and what 20 pages of the directory are for

- Date: 28 December 2026
- Status: accepted. The limit of 64 pages is a proposal. It holds for each map of a body, and the room for the pages goes by bytes and no longer by their number ([D-0163](0163-each-map-has-its-own-pages.md))
- Decided by: the agent that makes the order of loading faster
- Raised by: a review of the brain. A picture could need 35 pages of the directory, where the limit said 20

## Decision

**The brain asks for no page about a tile that lies outside the circle of what a plate carries.** The outside of a map has given these circles since [D-0023](0023-pages-and-grids-of-distances.md), and nothing read them. A tile counts as outside only if its grid can tell of no place in the circle, up to 16 pixels beside the tile. The search for tiles passes over it, with all the finer tiles in it. For a layer whose circle lies wholly out of the picture nothing is searched. How sharp a globe is read depends on how many tiles a layer has in the picture, and what lies outside of its circle no longer counts there. Where there is no circle, every tile is asked about, as before.

**The limit of 20 pages of the directory holds for one level of tiles, along one set of axes.** That is what [D-0060](0060-small-pages-of-the-directory.md) counted when it set the limit. The number stays. The words in [limits.md](../limits.md) now say what it counts.

**A whole picture needs 64 pages for its tiles, or fewer.** This is a new limit. It counts both levels that a picture mixes, and all the plates in it. It is half of the 128 pages that the memory of the page has room for.

## Why

**A picture is more than one level along one set of axes.** Two things add to the count, and D-0060 had neither.

- A picture mixes each tile with the one over it ([D-0080](0080-how-a-place-is-added-up.md)), so it reads two levels.
- What each plate carries is cut along axes of its own, turned with the plate. So two plates that meet in a picture share no page of it.

| Pages of the directory for one picture | In the middle | For 95% of pictures | The most |
|---|---|---|---|
| One level, one set of axes, at the fixed tilt | 9 | 14 | 17 |
| Both levels that it mixes, one set of axes, at the fixed tilt | 13 | 20 | 25 |
| All of it, on globes of 10, 12 and 15 plates that have all moved | 6 | 29 | 50 |

The first two rows are from about 2,100 random pictures, and the third from about 6,100. In the third the eye leans only close in, and many of the pictures show a whole globe from afar, so its middle is lower. On the globes of plates, every tile with any ground of a plate has a grid, and one more layer has a grid on every tile. No map asks for more. These are counts and not times, so they hold on any machine.

**The pages of a picture are asked for together.** So their count adds bytes, and no waiting for one after another. At about 2 kB each ([D-0060](0060-small-pages-of-the-directory.md)), 50 pages are 100 kB. The tiles of the same picture are some megabytes.

**What the circles are worth.** They were held against the brain without them, over 391 random pictures of a globe of 15 plates, on a machine in the cloud. No laptop took part.

| | With the circles | Without |
|---|---|---|
| Pages, in the middle and for 95% of pictures | 6 and 28 | 8 and 31 |
| One plan, in the middle and for 95% of pictures | 0.8 and 2.1 ms | 2.2 and 7.7 ms |

So they save few pages and much time: the search for tiles no longer runs through the whole picture for each plate.

**Two ways to need fewer pages were weighed.** A page could speak of 64 tiles, three levels below. In a count on 15 plates, 95% of pictures then need 16 pages and the most is 23, and each page is four times as large. A page could also speak of the four tiles on the level between, so that both levels of a picture stand on one page. Then 95% need 23 and the most is 30. Neither brings a whole picture under 20, and both change what every page of the directory holds.

## What it gives up

- **A picture may need more than three times as many pages as the old words of the limit allowed.** They were untrue since pictures mix two levels and plates have axes of their own.
- **A quick zoom can fill the room.** All that four levels in a row need came to 127 pages in the worst of about 1,500 cases, and there is room for 128. In 95 of 100 cases it was 84 or fewer.
- **On such a globe the order of loading is still too slow.** With all that it wants still to come, its longest part took 3 to 5 ms in the middle case and 7 to 10 ms for 95 of 100 on the same machine. The brain may take 2.
- A circle is larger than what lies in it. So some pages are still asked for that say only that nothing is there.

## What it changes

[limits.md](../limits.md): "The line". `docs/design.md`: "The directory". [D-0060](0060-small-pages-of-the-directory.md): its status. In the code: `engine/brain/circles.ts`, and where `sharpness.ts`, `globe.ts`, `ahead.ts` and `entries.ts` ask it.

## How it is tested

- `tests/brain/circles.test.ts`: over random tiles and circles, no tile is left out whose grid can tell of a place in the circle, and each that lies more than its own width away is. Nothing is left out of a picture that shows a tile near its circle.
- The same file: on a globe of 15 plates, a picture is the same with the circles as without them, and the loader asks for the same tiles in the same order. The few that it asks for besides without the circles, fewer than 2 in 100, are coarse ones that no picture shows. With no page of the directory held, it asks for fewer of them and for no other. A picture stays within the limit of 64.
- `tests/brain/cooked.test.ts`: under any point of a picture the plan shows what the recipe draws there, with the circles that the cook wrote.
- `tests/contract/pages.test.ts`: the limit of 20, however the eye leans and is turned.
- It belongs to gate 23.
