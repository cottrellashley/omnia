# D-0044: What a view shows where two of its rules meet

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to the sixth rule of [D-0017](0017-places-up-and-tiles.md), to the third rule and the table of [D-0040](0040-what-is-in-front-and-what-stands-in.md), and to the way in, the drag and the date in [D-0041](0041-the-middle-of-the-picture.md). [D-0047](0047-a-drag-and-the-place-under-the-eye.md) replaces its rule on the date of a ride. A ride has no date any more. [D-0048](0048-how-a-ball-changes-with-time.md) gives the eye time to go to something on the ground as that ground comes. [D-0049](0049-what-lies-on-a-plate-goes-with-it.md) gives plates tiles of their own in every sort of layer
- Decided by: the agent that searches for faults
- Raised by: a second set of oracles, written from the pages alone. Where the two sets differed, or where a picture jumped, a rule was missing or two rules could not both hold

## Decision

**The way in leads to what stands in.** While something stands in for the chosen thing, the picture is on its way to the middle and to the up of that one. The side that the eye looks from is still counted along the axes of the chosen thing.

**What lies round a thing is never behind it on the way in.** At least as much of its own way is done as of the way in to the thing. That holds for the middle and for the top. So once a thing is in the middle with its up at the top, nothing further out moves the picture.

**A missing pair is written down before the date moves.** A view may give no pair for the ground. Where the ground is in front, or the date brings it there, the pair that follows from that of the stars is held from then on.

**The date converts pairs only for a thing in space.** Something on the ground is seen from straight above its own place, so the eye cannot stay as it stands there.

| At an instant | What becomes of the pairs |
|---|---|
| A thing in space is chosen, and another frame or the ground of another body comes in front | The pair of that one is set from the eye as it stands, as D-0040 and D-0041 say |
| The same, but the ground is in front before or after, and something on that ground stands in | Nothing. Both pairs wait for the way back |
| A thing on the ground is chosen | Nothing, on any date |

What is left over never changes with the date. So of the three cases in which it counts anew (D-0041), the third is one for a zoom alone. Another date and back then gives the same picture, whatever starts, ends or changes in between.

**What sets the ground pair of a pin that rides a plate also sets the date of the ride.** The place lay at that pair on the date on which it was set.

**At a join, the pair comes from the picture that the view is on its way to.** What is left over goes on counting beside it, and would count twice in the pair.

**A drag never changes over which way round the top still has to turn.** Up takes the shorter way round to that of what lies round a thing. While the eye goes round, the shorter way can become the other one. The top then goes on as it was, and the view holds the difference as left over. A drag sets the pair of the frame in front, and the others wait.

**The tiles of a view are those that its picture shows,** after a click and among the stars as well. In a layer that moves, each plate has tiles of its own, cut as the globe lies when that plate has turned by 0. So for a plate the eye is turned back by as much as the plate has turned.

**The nearest origin lies the fewest steps back.** Of several that lie as far back, the first is the one on the side that gave the largest share, step by step from the chosen thing.

**What lies at the middle of a ball and is no ball itself has no lean and no turn of its own.** The ground of that ball is what lies under it. A recipe that gives it a frame is refused.

**These were left open:**

- On the ground, the middle goes straight to the chosen thing's own place, whatever that lies in. The way to a house does not lead through the middle of its town.
- At a width of exactly 45 radii the stars are in front.
- Where both ways round are as long, the top turns to the right on the way out, and back on the way in. Over the ground, the eye goes eastward.
- Where what a thing became is gone too, the view stays where that was.
- That the eye stays as it stands when the date brings the ground in front holds where a body itself is chosen.

**Three slips are refused:** a span whose "to" starts before its "from", a word that stands twice in a link unless it is a layer or a mark, and the date of a ride in a link that names no plate.

## Why

Each of these was seen with the oracles as they were. Where no tiny world is named, it is in the world of `tests/oracles/moves.test.ts`, which is worked out by hand.

| What was missing | What it did |
|---|---|
| The way in to what stands in | With a town chosen before its planet had ground, the oracle stopped. In the first tiny world, with the moon chosen a day before its birth, the picture turned by 44 degrees at the join of what the moon came from |
| Nothing round a thing is behind it | A globe kept a wrong up all the way in, and turned by 60 degrees as its ground came in front. Another thing lay 0.29 widths beside the middle at the width at which it should have been there |
| The missing pair | A planet that goes round in four days showed a place 90 degrees further west after a day, though nobody had turned it |
| The date and the ground | A meteor that had come down lay 49 widths beside the middle once the date was back before its fall |
| The date of a ride | A place that a plate had carried 20 degrees lay 40 degrees on, after a zoom out over the join and in again |
| The join from the way | Over a pole, the picture turned by 32 degrees at the join |
| The drag | A drag of 2 degrees turned the top by 57 |
| The tiles of the picture | In the first tiny world, 15 of 86 tiles that a picture showed after a click were not in the list, and 20 were in it for nothing. Of the 83 tiles of a plate 300 million years ago, 56 were not |
| The slip in a span | One from 2000 to 1999 was read as midnight on 1 January 2000, with no doubt at all |

**The turns of the top are added, and not set one inside the other.** For an eye that keeps still, the angle between two ups is always the same. So a sum of such angles changes only by the widths, and smoothly. The other form was tried: each up then turns from wherever those further out have come to. Where two ways in overlap, the angle that is still to go changes during the zoom. When it passes 180 degrees, the shorter way becomes the other one. In one case a thing was tipped by 170 degrees against what lies round it, and that by 20 degrees against what lies round it in turn. The top jumped by 40 degrees at one width.

## What it gives up

- **A choice that lies very far away moves the picture.** The lengths that are left over are ordinary numbers, of about 16 digits. From about 10^12 widths on, a click moves the picture by more than a tenth of a pixel. Nothing that lies so far to the side is in the picture, so it can only be chosen from a list. A journey is the way there.
- **With something on the ground chosen, the picture can jump where the date brings the ground in front or takes it away,** because nothing is converted there. A town that is chosen before its planet has ground comes to the middle at that instant. Where the ball changes its size, the eye can go from straight above the town to the side that the stars' pair names. While something in space stands in for the town, a change of that one's ground can show another side too.
- **One way back does not lead to the same side.** The chosen thing is in space, and came from something on the ground. The date goes from before that to beyond the end of the thing's own ball, and back.
- Straight above a pole of the chosen thing, the top can lie another way after a date there and back over something with another up.
- Where the eye passes close by the up of what lies round a thing, the top turns fast, as it does at any pole.
- A drag can leave something over, and the view and its link then hold it for up to four doublings.
- Something at the middle of a ball, such as a core, needs a ball of its own before it can lean or turn by itself.

## What it changes

`contract/fit/ground.ts`, `contract/time/given.ts` and `contract/link.ts`, and comments in `contract/view.ts`. `docs/design.md`: "How a person moves", "The view" and "Three frames". `docs/changes/0009-the-brain.md` and `0013-system-and-first-crossings.md`. The oracles in `tests/oracles`.

## How it is tested

- `tests/oracles/moves.test.ts` holds a case by hand for each rule. In both tiny worlds every thing is chosen on dates between any two instants, with each sort of pin, and half the time with something left over. The picture is the same on both sides of the join. A date at either end of time and back gives the same picture again.
- `tests/oracles/about.test.ts` holds the nearest origin.
- `tests/oracles/tiles.test.ts` looks at pictures point by point: after a click, on the way, among the stars, and for each plate. Every tile that is seen is in the list. Where the picture lies whole on the globe, no other is.
- `tests/contract` holds each slip with its words.
- The brain of change 0009 is held against all of these, for gates 1, 2 and 6.
