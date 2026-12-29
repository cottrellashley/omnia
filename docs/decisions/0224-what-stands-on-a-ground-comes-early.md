# D-0224: What stands on a ground is asked for a second ahead

- Date: 29 December 2026
- Status: accepted. Its numbers come from a model of the line, and no measure laptop took part
- Decided by: the agent that keeps the way fast
- Raised by: a model of the way in to New York over the home line of the limits. From 12 to 2 km nearly every picture lacked houses

## Decision

**With the pages of the pictures that come next, the loader asks for those of the picture that lies 1.2 seconds ahead.** This is for what stands on a ground: houses, trees and all else that has a stay. The tiles of maps keep to the order of [D-0066](0066-the-order-of-loading.md).

So [D-0131](0131-who-is-drawn-and-when.md) asks in this order:

1. The picture of now, the one of 150 ms on, and the one of 1.2 s on.
2. The picture of 300 ms on, one that is twice as wide, and the pages of the directory for one that is half as wide.
3. What lies beside the date, as before.

A view at rest has no such picture, so nothing changes for it.

## Why

**All the houses of a city come out within half a second.** At one power of ten a second a zoom goes from 12 to 4 km in that time. The first picture with houses needs 192 pages of them at once, which are 1.5 MB. A line of 30 Mbit/s brings that in 0.4 s if it does nothing else, and it has the last tiles of the picture from above to bring as well. They were asked for 150 ms ahead.

**A tile that is late has a coarser one to stand in for it. A house has nothing.** So the houses go first.

The real brain and the real loader went the way in to New York at one power of ten a second, over a modelled line.

| | 30 Mbit/s, 60 ms, before | Now | 100 Mbit/s, 20 ms and an uneven host, before | Now |
|---|---|---|---|---|
| Pictures that lack a page of houses | 13% | 5% | 34% | 8% |
| Pages of houses that a picture lacks from 15 to 1 km | 50 | 11 | 27 | 0.2 |
| Ground that is drawn at least half a level too coarse | 1% | 2% | 75% | 2% |
| Files that came on the way | 1,333 | 1,298 | 264 | 1,420 |

Most of the gain in the last two columns comes from [D-0216](0216-a-host-that-answers-unevenly.md).

**Other distances were tried**, on the same line of 30 Mbit/s from 1,000 km to 300 m. The pages of houses that a picture lacked from 15 to 1 km were 51 without this rule, 30 with 0.75 s, 13 with 0.9 s, and 12 with 1.2 and with 1.5 s. Two pictures, of 0.6 and 1.05 s, came to 8, but took the brain twice as much more time. The same picture asked for in the second part of the order brought little, because over such a line that part is seldom reached.

## What it gives up

- **The brain takes longer over the first part of the order.** On a machine in the cloud it was up to 1.3 ms more from 1,000 to 2 km, and 2.8 ms more at 200 m. That is with all pages held, where it takes the longest. The tiles of that far picture are not looked for, which saves a part of it.
- From 100 to 10 km up to 9% of the ground is half a level too coarse over the slow line, and it was 3%.
- Whoever turns round on the way in has loaded houses for nothing. That is at most the 192 pages of one picture.
- From 12 to 8 km the first houses still come late over the slow line.

## What it changes

[D-0131](0131-who-is-drawn-and-when.md), "Asked for ahead". In the code: `engine/brain/lives-ahead.ts`, and `ahead.ts`, which looks for the tiles of a picture only once somebody asks for them.

## How it is tested

- `tests/brain/lives.test.ts`: on the way in over a made-up town, the first part of the order holds what the pictures of now, of 150 ms and of 1.2 s on need, those of now first.
- `tests/brain/speed.test.ts` holds the brain to its time.
- It belongs to gates 7 and 16.
