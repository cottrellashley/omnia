# D-0080: How a place is added up, and how it reaches the chip

- Date: 28 December 2026
- Status: accepted. How two levels are mixed is proposed until change 0012 has drawn it and a laptop has timed it. How the ground reaches the chip is amended by [D-0055](0055-the-ground-is-told-round-the-middle-of-the-picture.md)
- Decided by: the agent that read the two OpenSpace papers
- Raised by: the owner's question whether Omnia uses the method of those papers. [review/openspace.md](../review/openspace.md) holds the papers against the design

## Decision

**How two things lie to each other is added up only as far as the nearest thing that both lie in.** It is never taken from the root of the tree. So the brain holds the middle of the picture as a thing and an offset from the middle of that thing.

**Whole turns go first, in whole numbers.** The time since the zero of an orbit or of a turning is a whole number of nanoseconds, and so is the period. What is left after the last whole turn is worked out in whole numbers. Only that becomes an ordinary number.

**The ground reaches the chip counted from the middle of the picture.** From far off the shader works out the sphere from the middle of the globe, in 32-bit numbers. Close in the engine works out, in 64-bit numbers, where the middle of the picture lies on the tiles, and the shader adds the way from there. [D-0055](0055-the-ground-is-told-round-the-middle-of-the-picture.md) says from when on, and it serves every body, because it counts in widths.

**Two levels of ground are mixed by the width alone.** When a level comes in, its pixels are half the size of the picture's, and it counts for nothing. It counts for everything when they are the same size. In between it counts by the share of the doubling that is gone. Its parent counts for the rest, and is held anyway. What is mixed is the colour and the light that each level gives. Strokes change at bands (D-0008), and identity and depth keep one owner (D-0010).

## Why

**The sum.** The oracles add from the root, with 80 digits. The brain has about 16. The planet and the moon of the first tiny world were placed on 200 random dates over 4.3 billion years, and held against the oracle.

| How it is added up, in 64-bit numbers | The moon is off by at most | In a picture 300,000 km across |
|---|---|---|
| From the root, through a galaxy that lies 3.1 × 10²² m away | 2,270 km | 5.4 pixels |
| Through the planet, with whole turns left in the number | 26 km | 0.06 pixel |
| Through the planet, with whole turns out | under a thousandth of a millimetre | nothing |

At that distance from the root, neighbouring 64-bit numbers lie 4,194 km apart. Closer in, a globe added up from the root is no globe any more.

**The tile.** The points of the tile under the middle of the picture were worked out in three ways, for 400 random tiles of each level at the tilt of 45°. The table gives how far it strays at most, in pixels, where a pixel of the picture is as large as one of the tile. The mark for a pinned point is 0.1.

| Level | Side on the Earth | The sphere, in 32-bit numbers | Flat between four corners | A middle, two slopes and three bends |
|---|---|---|---|---|
| 4 | 625 km | 0.0004 | 5.1 | 0.59 |
| 6 | 156 km | 0.001 | 1.2 | 0.03 |
| 8 | 39 km | 0.006 | 0.32 | 0.002 |
| 10 | 9.8 km | 0.02 | 0.08 | under 0.001 |
| 13 | 1.2 km | 0.19 | 0.01 | under 0.001 |
| 19 | 19 m | 12 | under 0.001 | under 0.001 |

The second paper changes from the one way to the other as well, between its levels 10 and 16, with flat tiles and a mark of one pixel. With our mark, flat tiles would leave only levels 10 to 12 to change at. With the bends any level from 6 to 12 would do, if no map ever ended early. Where one does, its tiles are stretched, and what they stray is stretched with them. So D-0055 goes by how much of the globe the picture shows, and needs no bends.

**The mixing.** A picture is drawn at one level. At one power of ten a second a new level comes 3.3 times a second, and at each of them the whole picture would sharpen at once. D-0008 settles that for strokes, and nothing did for colour and light. The second paper mixes three levels at every pixel, by how far the eye is from it. In a parallel view everything is equally far, so one number does it. A new level also has the time of a doubling to arrive before it counts in full.

## What it gives up

- Each pixel of ground reads two levels. The trial "Reading heights" of the rig reads one, so its number does not speak for this. If a laptop cannot bear it, the levels are mixed only in the last part of a doubling.
- There are two ways to place the ground, and a radius at which one hands over to the other.
- The brain and the oracles add up in different ways. That is the point of an oracle, but a fault in one is not seen in the other by reading.
- A tile that comes late still sharpens its place at once. Neither paper has an answer to that.

## What it changes

`docs/design.md`: "One surface, from orbit to a street", and the last paragraph of "What must always hold". `docs/changes/0012-surface-far.md`. `docs/sources.md`. The page of change 0009 is left as it is, because that change is being built. Its builder has been told.

## How it is tested

- The brain is held against the oracles in the first tiny world, whose galaxy lies 3.1 × 10²² m from the root. A sum from the root fails there.
- Change 0012 holds points of tiles against the oracle on both sides of the radius at which the one way hands over to the other, and at the finest level. It holds the picture on both sides of the width at which a level comes in.
- It belongs to gates 4 and 20: a pinned point drifts 0.1 pixel or less.
