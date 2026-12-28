# D-0137: What is there by the many, close by

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0018
- Raised by: [D-0135](0135-what-is-there-by-the-many.md), which ends at a picture about 60 m high. Closer by, a crown was a picture drawn too large, and a person was a stack of boxes

## Decision

**A crown goes over into its own leaves.** One rule says where each leaf of a crown lies, which way it looks and how light it is. The chip paints the picture of a crown by that rule, for trees that are seen from further off. Close by it draws the same leaves at the same places, each by itself. So nothing moves on the way in, and a crown only gets sharper.

**The leaves come out one after the other**, while a crown grows from 280 to 420 pixels across. The picture of a crown has 256 pixels, so that is where it would begin to blur. A leaf is at first the flat dab that was painted. From 7 to 16 pixels it takes on its own shape and leans its own way, and from 24 pixels on it has ribs. A tree has one of three sorts of leaves: one blade, a blade with lobes, or small leaves in pairs. Fourteen branches lead from the stem into the crown.

**Only the leaves that show are drawn.** A crown has 26,880 leaves, and the eye sees it from one side alone. As the engine starts, the chip goes through each of the twelve crowns once and lists the leaves that show, up to 8,192 of each. The most so far is 7,580. The lists take 1.5 MB on the chip.

**The chip finds the trees that are so close**, in one short pass before anything is drawn. There is room for 1,024 of them. In a street of Lower Manhattan a picture 25 m high has none, one of 12 m has 11, and one of 5 m has 3.

**Light falls through a crown.** Its shadow has round flecks of light, more of them toward its rim. They come only where the picture that the lamp sees is fine enough to draw them. The stem throws a shadow too.

**What is round is lit as something round.** Each face of a shape says which way the thing looks at each of its corners, and the chip lights it by that. So a body of few faces has no edges within its outline, and the pen draws the outline alone. A face takes 48 bytes for that.

**A person** has a head with hair, a body, arms and legs that taper, and shoes. There are seven looks, eleven colours of coats and eight heights, and the three lists have no common measure. So of 64 people no two are alike. Knees and elbows bend with the way that the person has gone.

**A car** has a round body, wheels, panes and lamps. Among the cars of New York one in six is a cab with its lit sign, and there are vans and buses with their own windows and doors.

## Why

**One rule for the picture and for the leaves.** Two shapes made apart would have to be held together by hand, and every crown would jump as the one takes over from the other.

**No bytes.** Leaves, people and cars are made by the visitor's machine out of rules. All shapes of all sorts together take 255 KB on the chip.

**The list of leaves is made once.** Which leaves show does not follow from the view, because the eye close to the ground always leans by the same 45 degrees.

## What it gives up

- There are twelve crowns, and each may be mirrored. So two trees of a street may be the same.
- No leaf moves in the wind, and none turns yellow or falls.
- Nobody stands still, sits down or looks about.
- Closer than about 1.5 m a leaf and a coat are plain colours. Their way down into a material comes next.

## What it changes

`kit/shaders/leaves.wgsl` has the rule of leaves and branches, `crowns.wgsl` paints them and lists those that show, and `trees.wgsl` says from when on they are drawn by themselves. `engine/stages/ground/leaves.ts` finds the trees that are close with `close.wgsl`, and draws them with `leaves.wgsl`. `kit/templates/crowd` has the round shapes, and their bytes in `models.ts`. "What is there by the many" in [design.md](../design.md) and "What a picture of the ground holds by the many" in [limits.md](../limits.md) say it too.

It builds on [D-0135](0135-what-is-there-by-the-many.md) and [D-0136](0136-whoever-goes-along-a-line.md), and changes the bytes of a face of a shape.

## How it is tested

- `tests/draw/crowns.chip.test.ts` reads the lists of leaves back from the chip. No list is full, each holds more than 4,000 leaves, and they lie all over their crown and nowhere past its edge.
- `tests/draw/trees.chip.test.ts` draws a crown 270 and 430 pixels across, at the slant that visitors have, and lays the two over each other in 36 cells. No cell differs by more than 32 of 255 steps, and the whole crown by 13 at most.
- `tests/kit/crowd/models.test.ts` reads the shapes back. No face is an underside, and what is round looks outward at every corner.
