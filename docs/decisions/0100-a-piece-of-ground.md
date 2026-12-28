# D-0100: A piece of ground is told in metres, and a building by its footprint

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0015, with the agent that owns the contract
- Raised by: the owner, who wants today's Earth to look real, with its buildings, in a way that a whole map of the Earth can be built on. The contract had no form for ground

## Decision

**The kind "ground" can be used.** A piece of ground belongs to a thing that lies on a body, such as a town. A thing has one at most. It is round, and may be up to a tenth of the radius of its body wide. It holds heights, layers of cover, styles and buildings (`contract/ground.ts`, `contract/buildings.ts`).

**Everything on it is told in metres,** to the east and to the north of the place of its thing. The metres lie on a flat sheet that touches the ball there, and each place goes to the ball along the way from the middle of the ball (`contract/plane.ts`). So what is straight stays the shortest way, and nothing is said in degrees.

**Heights** are a grid of any step, in metres above the ball. Between them the ground goes over smoothly, by the curve of Catmull and Rom. The thing stands on its ground, to within a metre, or the check says so.

**The height of a thing counts from the ball too,** and not from the ground under it. The check holds everything that is placed on a piece of ground against that ground as every picture shows it, also over the outer tenth, where it goes over to the ball ([D-0102](0102-heights-in-tiles.md)). Where one lies more than a metre under it or over it, the author is told by how much, and which height to write. A thing with a ground of its own is held against that one alone.

**Cover** is layers of outlines and of ways with a width. Each shape has a life of its own, so nobody has to repeat a whole layer to add one road.

**A building** is a footprint, with its yards, a height, a shape of roof and a style. A style holds what many buildings share: the look and the colour of walls and roof, how steep the roof is, how high a floor is, and how far one window lies from the next. Each building may differ in height, roof, colour and years. The cook makes the walls and the roof out of that.

**What no careful survey would give is refused:** a foot that crosses itself by more than half a metre, a yard that lies more than half outside of its building or is as large as it, a flat roof with a height, walls of nothing, a patch with nothing inside its line, and corners given as a longitude and a latitude. Maps of real places are not clean. So a yard may touch a wall, and two houses may stand a little in each other. Two buildings in one place at one date pass too, because the map of a real city holds some.

**From which side it is seen** is told in one file for the cook and the engine (`contract/tilt.ts`). The eye leans back between two widths. A body may give them as its `tilt`, and otherwise they follow from its radius: from 0.1 of it down to 0.004. Close in it looks down at 45 degrees. [D-0101](0101-how-the-eye-leans-and-which-way-is-up.md) says how it leans. A ground gives its `heading`, which way is up in the picture. Without one, north is up. On a pole, north is the way that the longitude of the place gives it.

**There is one north for a whole piece.** It is that of its middle, as it lies when its plate has turned by 0, and the heading counts from there. The picture keeps to it anywhere over the piece and on every date, so it goes with the plate. `axesOver` asks for the middle of the piece, and never for the place under the eye. The cook prepares a piece as one flat sheet with one heading. Near a pole, and on a plate that has turned, the north of the place under the eye is another way, and a picture that went by it would lack walls.

**Pieces may lie over each other, and are one ground where they do.** Pieces are round, so several that cover a wide ground without a gap always overlap. Where two of one body and one plate share ground at one date, they have to look the same way, to within 5 degrees, and give the same heights. The check names both pieces and says which heading to write, or where their heights differ the most. Two heights may differ by a metre, and by a quarter of what the ground rises among the heights round that place, because two grids of one hill hold it at other places. Two pieces that only lie side by side may look any way they like.

## Why

Open maps know most buildings as a footprint, and many of them with a height. So the form that every place on the Earth can fill comes first, and a whole model stays for the few that deserve one.

A town in degrees would need ten digits for each corner, and nobody could write or read it. D-0017 had left open how a town is told in metres.

The cook leaves out the walls that the heading of a piece never shows. Two pieces with the headings 0 and 45 in one picture lack 15% of the walls in sight, and with 0 and 180 all of them. With 5 degrees between them it is 1 wall in 500.

One file for the angle keeps the cook and the engine from ever disagreeing about which wall is seen.

## What it gives up

- A piece wider than a tenth of the radius has to be cut in two. At the edge of the widest one, a place lies off by 1 part in 1,200, and a length by up to 1 part in 400.
- On a plate that has turned, north is not at the top of a picture whose heading is 0.
- Two pieces on two plates can come to lie over each other as the plates move. Nothing tells of that.
- Heights do not change with the date yet. A hill that is dug away waits for the effects of part 1c.
- A roof has one of six shapes. Anything else is a model.
- Nothing that can be chosen may lie high over a piece of ground, or deep under it. A room at the top of a tower and a tomb under a hill have to wait for a way to say so.

## What it changes

- `contract/`: new files `plane.ts`, `tilt.ts`, `ground.ts`, `buildings.ts` and `fit/pieces.ts`. A body gains `tilt`. The kind `ground` has a reader.
- [contract-gaps.md](../contract-gaps.md) loses the two widths of the tilt and the heading of a region.
- [design.md](../design.md), "One surface, from orbit to a street", says where both are told. [glossary.md](../glossary.md) gains five words.

## How it is tested

`tests/contract/plane.test.ts`, `tests/contract/tilt.test.ts`, `tests/contract/pieces.test.ts`, `tests/contract/footprints.test.ts`, `tests/cook/hidden.test.ts`, and the bad examples in `tests/contract/bad/grounds.yaml`. Gates 3 and 14.
