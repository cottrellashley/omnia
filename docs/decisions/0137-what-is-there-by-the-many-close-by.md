# D-0137: What is there by the many, close by

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: [D-0135](0135-what-is-there-by-the-many.md), which ends at a picture about 60 m high. Closer by, a crown was a picture drawn too large, and a person was a stack of boxes

## Decision

**A crown goes over into its own leaves.** One rule says where each leaf of a crown lies, which way it looks and how light it is. The chip paints the picture of a crown by that rule, for trees that are seen from further off. Close by it draws the same leaves at the same places, each by itself. So nothing moves on the way in, and a crown only gets sharper.

**The leaves come out one after the other**, while a crown grows from 280 to 420 pixels across. The picture of a crown has 256 pixels, so that is where it would begin to blur. A leaf is at first the flat dab that was painted. From 7 to 16 pixels it takes on its own shape and leans its own way, and from 24 pixels on it has ribs. A tree has one of three sorts of leaves: one blade, a blade with lobes, or small leaves in pairs. Fourteen branches lead from the stem into the crown. All of this is for the trees of towns. How other plants grow is in [D-0255](0255-the-plants-of-every-place-and-age.md).

**Only the leaves that show are drawn.** A crown has 26,880 leaves, and the eye sees it from one side alone. As the engine starts, the chip goes through each of the twelve crowns once and lists the leaves that show, up to 8,192 of each. The most so far is 7,580. The lists take 1.5 MB on the chip.

**The chip finds the trees that are so close**, in one short pass before anything is drawn. There is room for 1,024 of them. In a street of Lower Manhattan a picture 25 m high has none, one of 12 m has 11, and one of 5 m has 3.

**Light falls through a crown.** Its shadow has round flecks of light, more of them toward its rim. They come only where the picture that the lamp sees is fine enough to draw them. The stem throws a shadow too.

**What is round is lit as something round.** Each face of a shape says which way the thing looks at each of its corners, and the chip lights it by that. So a body of few faces has no edges within its outline, and the pen draws the outline alone. A face takes 48 bytes for that.

**A person** has a head with hair, a body, arms and legs that taper, and shoes. There are seven looks, eleven colours of coats and eight heights, and the three lists have no common measure. So of 64 people no two are alike. Knees and elbows bend with the way that the person has gone.

**A car** has a round body, wheels, panes and lamps. Among the cars of New York one in six is a cab with its lit sign, and there are vans and buses with their own windows and doors.

**Whoever goes in finds them too.** The line of sight through the middle of the picture ([D-0211](0211-what-lies-under-the-middle.md)) meets a leaf, a branch or a stem, and each part of a car, a boat, a lamp or somebody on foot. The brain works out where they are at the date from the same rows of the same pages as the chip, and by the same rules. It never asks the chip. While time runs, the line passes by whoever is too fast to be looked at. That is whoever crosses more than a 50th of the picture in the shortest time for which anything still shows.

**The kit has ten more names of parts:** leaf, bark, paint, tyre, hull, sail, cloth, skin, hair and leather. The panes of a car and the glass of a lamp are called `pane`, as those of a window are. A ground says once what each of them is made of.

## Why

**One rule for the picture and for the leaves.** Two shapes made apart would have to be held together by hand, and every crown would jump as the one takes over from the other.

**No bytes.** Leaves, people and cars are made by the visitor's machine out of rules. All shapes of all sorts together take 2.8 MB on the chip. They are made a sort at a time, and pictures go on meanwhile ([D-0139](0139-the-crowds-of-earlier-dates.md)).

**The list of leaves is made once.** Which leaves show does not follow from the view, because the eye close to the ground always leans by the same 45 degrees.

**The rules are written twice,** once for the chip and once for the brain. To ask the chip what it has drawn would take a picture or two, and nothing on the way of a picture may wait for that. Tests on the software chip hold the two against each other.

## What it gives up

- There are twelve crowns, and each may be mirrored. So two trees of a street may be the same.
- No leaf moves in the wind, and none turns yellow or falls.
- Nobody stands still, sits down or looks about.
- Closer than about 1.5 m a coat is a plain colour. What a leaf and a coat lead into is in [D-0138](0138-the-way-into-what-grows.md).
- Somebody who walks goes on while a visitor goes in, unless time stands still. Then something else lies in the middle.
- Right at the rim of a crown the brain and the chip may say two things. There are leaves there so thin that they are nearly all ink.

## What it changes

`kit/shaders/leaves.wgsl` has the rule of leaves and branches, `crowns.wgsl` paints them and lists those that show, and `trees.wgsl` says from when on they are drawn by themselves. `engine/stages/ground/leaves.ts` finds the trees that are close with `close.wgsl`, and draws them with `leaves.wgsl`. `kit/templates/crowd` has the round shapes, and their bytes in `models.ts`. There, `met.ts`, `goers.ts` and `leaves.ts` say what a line of sight meets, for `engine/brain/meets.ts`. `kit/looks/parts.ts` has the names of the parts. "What is there by the many" in [design.md](../design.md) and "What a picture of the ground holds by the many" in [limits.md](../limits.md) say it too.

It builds on [D-0135](0135-what-is-there-by-the-many.md) and [D-0136](0136-whoever-goes-along-a-line.md), and changes the bytes of a face of a shape.

## How it is tested

- `tests/draw/crowns.chip.test.ts` reads the lists of leaves back from the chip. No list is full, each holds more than 4,000 leaves, and they lie all over their crown and nowhere past its edge.
- `tests/draw/trees.chip.test.ts` draws a crown 270 and 430 pixels across, at the slant that visitors have, and lays the two over each other in 36 cells. No cell differs by more than 32 of 255 steps, and the whole crown by 13 at most.
- `tests/kit/crowd/models.test.ts` reads the shapes back. No face is an underside, and what is round looks outward at every corner.
- `tests/draw/middle.chip.test.ts` draws a town with its crowds and without them. Where the two pictures differ, somebody is there. At 400 pixels of each picture the brain is asked what lies there: of a stem, a crown, a fir, a cart and somebody on foot. It may be wrong at 2 in 100 of them.
- `tests/kit/met.chip.test.ts` asks the chip and the brain for the same leaves and the same goers. `tests/kit/crowd/met.test.ts` holds what a line meets against a slow search.
- They belong to gate 4.
