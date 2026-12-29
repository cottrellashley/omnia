# D-0160: The order of loading comes in three parts

- Date: 28 December 2026
- Status: accepted. Its times come from a machine in the cloud, and no laptop has measured any
- Decided by: the agent that makes the order of loading faster
- Raised by: a review of the brain. Working out what to ask for next took longer than the brain has for a whole picture

## Decision

**What is asked for, and in which order, stays as [D-0066](0066-the-order-of-loading.md) has it.** Only the way it is worked out changes.

**The order comes in three parts, one for each picture.** The loader makes it anew for every third picture while the view moves, so there are three pictures to spread it over.

1. What makes every place true, and the picture itself with the tiles right over it.
2. What lies close round it, in a picture twice as wide.
3. What lies further round it, and what lies further on.

On the way in, the finer tiles of the next two pictures come first of all that, at the end of the first part and at the beginning of the second ([D-0066](0066-the-order-of-loading.md)).

**Where an order has come to its end and nothing of it was missing, the next one begins 70 ms after it began at the earliest.** That is every ninth picture at 120 a second. An order looks a third of a second ahead, and further for what stands on the ground ([D-0224](0224-what-stands-on-a-ground-comes-early.md)). So what comes into sight meanwhile is still asked for in time. Whenever the view starts, stops or jumps, and whenever a page comes in, a new order begins as before.

Between two parts the order says `pause`. There the loader stops, and goes on after the next picture. At rest it goes through the parts in the same way, one for each turn of the loop. A new order begins with the first part at once, whenever the view starts, stops or jumps.

**A part that takes too long is cut short.** The order takes a `breath` before each look at a picture that lies ahead. While the view moves, the loader stops at a breath once the order has taken 2 ms of this picture, which is the limit of the brain, and goes on after the next one. Such a picture does not count among the three. Otherwise the later parts would never have their turn on a slow machine. A page of the directory that comes meanwhile begins the order anew once that part is over. Which pages are asked for, and in which order, stays the same.

**An order that has come to its end begins once more where pages have come in since it began.** A page can say what else is wanted, as that of a house says what its walls are made of. The order may have passed over that before it was known. So nothing is left out, whichever page comes last.

**A picture that lies ahead is looked at only as far as the order needs it.**

- Each is worked out once for all the maps, and not once for each map.
- It is not planned. A plan also says how strong everything shows and which tile stands in for one that is missing, and the order asks for neither.
- It is looked at as sharply as it will be drawn, also where a globe is seen on edge and drawn coarser than the screen could show. `engine/brain/sharpness.ts` says how sharp for both. So nothing is asked for that no picture draws.
- The tiles of all levels of a picture come out of one search, from the coarsest down.
- Whether a picture would show too many tiles at a level is nearly always known from those of the level over it. So no other search goes down to its own level.
- The search does not go on into a tile where the directory says that everything in it looks alike all over. Such a tile has no pages.
- A tile that was gone through at a level is not gone through again.

**While the date runs, one level in time serves a whole order.** It is the one that the first picture of the order finds for a layer. Before, each of the pictures found its own.

## Why

The brain has 2 ms for one picture ([limits.md](../limits.md)), and its plan is needed first. The numbers are in ms, on a machine in the cloud with nothing else running. That machine is shared, and gave slower times in one hour than in another, so each number is a range. The old way and the new were timed in the same hours. They are for the pictures with ground in a journey through each tiny world, whose maps were made as fine as real ones. All that the order asks about is held, so it is gone through to its end, and that takes the longest.

| | Middle case | For 95% |
|---|---|---|
| A plan and the whole order as it was | 3.2 to 4.5 | 8.3 to 12.5 |
| A plan and the longest part of the order now | 0.9 to 1.1 | 1.9 to 2.2 |

On 29 December a plan told of much more than on the day before: of stars and gas, of rings, and of what stands on the ground. The same journeys then took 1.4 to 1.5 ms in the middle case and 2.3 to 2.5 for 95%. Of that the plan alone took 0.6 and 1.0 to 1.2.

**Most of the way nothing is missing, and then the order takes longest,** because it goes through all that is held. On the way down from 100 m to a wall, on a screen of 120 pictures a second, a plan and its part of the order took 9.4 ms in the middle case on a machine in the cloud with other work, and 7.3 of them were the order. With the longer rest a picture takes 3.2 ms there. No ride has shown yet what that is worth on a laptop.

**Over a town a single part takes longer than a whole picture may.** The heights, the tiles and all that stands there are looked for in each of up to eleven pictures that lie ahead. In a model of the way in to New York, on a machine in the cloud with other work, the engine's own thread took 9.2 ms for a picture from 10 to 1 km in the middle case, 14.2 for 95% and 27 at the longest. With parts that are cut short it takes 6.4, 10.4 and 14.8. On the way back out it was 9.5, 15.9 and 24.4, and is 6.2, 11.4 and 17.2. Not more pictures lacked a page for it: 45 of 121 on the way in, where it was 50, and 11 on the way out, where it was 34. `node tests/models/thread.ts` is that model. No ride has shown yet what it is worth on a laptop.

**The same pages are asked for.** Over every fourth picture of such a journey the old order and the new were gone through to the end, with no tile held. The new one asked for every page that the old one had asked for, and for about 1% more: 5,960 in place of 5,913 in the first world, and 9,197 in place of 9,095 in the second.

**One level in time is nearly always the right one.** Within half a second, and as far as the view gets 16 times as wide, a layer is read at the same level in 97 of 100 cases.

## What it gives up

- **What lies close round the picture is asked for one picture later, and all that lies further off two pictures later.** That is 17 and 33 ms at 60 pictures a second. The rides over the imitated line still keep to all the marks of D-0066.
- **What comes last in a part that is cut short is asked for a few pictures later.** On a machine where all three parts together take 15 ms, that is some 40 ms at 120 pictures a second.
- **After an order that found nothing missing, a page can be asked for 50 ms later than before.** In a model of the way in to New York over a line of 100 Mbit/s with the unevenness of our host, 32 of 100 pictures lacked a piece with the longer rest and without it, and houses were missing in 5 of 100 both times.
- **In about 3 of 100 cases a layer of a picture further on is loaded at another level in time than it will be read at.** The right one is asked for once that picture is near. Until then the tile over it stands in.
- **About 1% more pages are asked for.**
- **`moved` of the loader has to be called at every turn of the loop**, also while nothing is drawn. Otherwise the order stays at its pause. The loop does so.
- **For 95% of the pictures the limit is met in a good hour of that machine, and not in a bad one.** Of the 2.2 ms the plan alone took up to 0.9. With all the other tests running beside it, 95% took up to 2.5 ms. So the test holds the middle case to the limit, and 95% to twice the limit. Whether 95% keep to 2 ms on a measure laptop is not known until the rig has run there.

## What it changes

[D-0066](0066-the-order-of-loading.md): how long the order takes, and how it is taken. `docs/design.md`: "The parts of the engine". The page of [change 0010](../changes/0010-the-loader.md). In the code: `engine/brain/ahead.ts`, `order.ts`, `plan.ts` and `tiles.ts`, and `engine/load/loader.ts`.

## How it is tested

- `tests/brain/speed.test.ts`: over a journey through each tiny world, a plan and the longest part of the order stay near the limit of the brain. The order in one piece took 7 to 10 ms there for 95%, and fails.
- `tests/brain/ahead.test.ts`: the pages of a map come in the order of D-0066, picture by picture, held against whole plans. Of a planet that is seen on edge past a small moon, no tile is asked for that is finer than those of the picture.
- `tests/brain/order.test.ts`: where the two pauses lie, and that at rest nothing is looked at twice. The rides over the imitated line go through the pauses too.
- `tests/load/loader.test.ts`: an order that pauses goes on after the next picture, on the move and at rest. An order that takes long is spread over the pictures, and comes to its end all the same. Where nothing is missing, the order is made half as often, and what is wanted next is asked for within a tenth of a second. What only a page that is held can name is asked for, whichever page came last.
- `tests/run/matter.test.ts`: a link that opens right before a wall is settled soon, with each of its pages as the last one in turn.
- It belongs to gates 7 and 16.
