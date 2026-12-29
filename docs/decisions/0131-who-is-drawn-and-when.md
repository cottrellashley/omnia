# D-0131: Who is drawn by itself, and which pages that takes

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured. [D-0224](0224-what-stands-on-a-ground-comes-early.md) changes what is asked for ahead
- Decided by: the agent that builds change 0018
- Raised by: change 0018. [D-0130](0130-what-stands-on-the-ground.md) says how all that stands on the ground is cut into pages, and leaves it to the brain which of them a picture needs
- Changed by: [D-0191](0191-houses-come-out-from-the-middle.md). Where a picture would take more than 192 pages, the smallest things are left out sooner toward its edge than in its middle

## Decision

**Large enough.** Something that stands on the ground begins to come out where it is 2.7 pixels large in the picture, and is out in full at twice that. Its size is its height or its width, whichever is larger. How it comes out follows from the zoom alone, and never from the date.

**Long enough.** While time runs, whatever is over in less than half a second of watching is not drawn by itself. Its whole life counts, and not how much of that is left. So nothing goes missing in the middle of its life while the pace stays the same. While time stands still, everything is drawn that is there.

**No more than 192 pages.** Where a picture would take more pages of stays than that, it leaves out the smallest things, until it fits. The pool of the engine holds two such pictures.

**Found by the height of the ground.** The eye leans back over the ground, so what stands high lies further up in the picture than what stands low. Each page of the directory says between which heights the ground lies under all that stands in its tile. The brain begins with the tiles in the middle of the picture, at the height of the ground there. The heights in those lead on to the tiles beside them, until no other height comes up. A page is asked for where any part of what stands in it may reach into the picture, also from beside it.

**Asked for ahead, in this order.**

1. The pictures of now, of 150 ms on and of 1.2 s on ([D-0224](0224-what-stands-on-a-ground-comes-early.md)).
2. The picture of 300 ms on, one that is twice as wide, and the pages of the directory for one that is half as wide.
3. While time stands still, the pages before and after the date, the nearest first. Each lies no further off than it serves. While time runs, the pictures of 1 and 2 seconds on.

## Why

**The size.** It is a first guess, and only a drawn picture can say whether it is right. The counts in D-0130 were made with it. Of the four pictures of a made-up city of a million buildings that were counted there, the worst is 5 km wide and takes 154 pages. That is why 192 are let in.

**The half second.** What comes and goes faster than that is a flicker, and nobody can say what it was. It is also the time for which a happening that has passed keeps its mark. At ten years a second a house of 60 years is there for 6 seconds, and a stall that stands for a day is not drawn.

**The heights.** With the eye at 45 degrees, ground that is 100 metres higher is seen 71 metres further up. In a view of a street, that is another street.

**What came of it,** over the imitated home line of 30 Mbit/s and 60 ms. The date is dragged by hand through the town's busiest century, 100 years in 20 seconds.

| Width of the picture | From nothing until all of it is here | Pages that the drag fetches | Pictures on the way with nothing missing | On the way back |
|---|---|---|---|---|
| 100 m | 0.42 s and 60 requests | 16 | 1,152 of 1,200 | No page, and nothing missing |
| 400 m | 0.45 s and 95 requests | 21 | 1,152 of 1,200 | The same |
| 1,600 m | 0.50 s and 119 requests | 10 | 1,166 of 1,200 | The same |
| 5,000 m | 0.22 s and 29 requests | 2 | 1,190 of 1,200 | The same |

These follow from the imitated line, and not from any machine. A drag the other way, from 1860 to 1760, fetches 2 to 17 pages. Of what the drags fetch, nothing lasts longer than 37 years. While time runs by itself, from a day to ten years a second, no picture had anything missing.

**What it costs.** To choose the pages took 0.1 to 0.5 ms for one picture on a machine in the cloud. That is no measure of a laptop.

## What it gives up

- In a place denser than that city, the smallest things are missing from pictures a few kilometres wide. The cover of the ground lies under them.
- A person is 1.7 metres high and comes out only where the picture is less than 450 metres wide.
- What stands right behind the edge of a very small ball is not seen over that edge.
- While the date is dragged by hand, nobody tells the engine yet how fast. So it draws everything, also what is there for one picture alone. The rule that a drag is a pace is in the design already, and once a drag says its pace this rule holds for it too.
- The heights make the pages of the directory about 4% larger, as they come over the line.

## What it changes

New in `engine/brain`: `standing.ts` finds the pages, `lives.ts` writes them into the plan, and `lives-ahead.ts` puts them in order for the loader. `contract/lives.ts` and `cook/lives`: the heights. `engine/run/held.ts`: a pool of its own for them. [limits.md](../limits.md): "The line", "Fast time, and flashing" and "Pictures". [design.md](../design.md): "Lives long and short".

## How it is tested

- 500 random pictures of a town of 100,000, half of them on hills, are held against a plain search through all 100,000. Whoever the search finds is in the plan once, and nobody else. Many of the dates lie within a nanosecond of somebody's start or end.
- 2,000 more prove that no picture takes more than 12 pages of the directory or 192 of stays.
- Gate 15: the drag above, forwards and backwards. No page of it serves a life of a century or longer, and no page is asked for twice. Any date opens in less than a second, and for each place there is one page for each band.
- With a room for the largest picture and no more, nothing that is drawn ever goes out.
