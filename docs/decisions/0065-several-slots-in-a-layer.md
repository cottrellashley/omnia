# D-0065: A layer of a texture can hold several slots

- Date: 28 December 2026
- Status: accepted. The 384 slots for ground are proposed
- Decided by: the agent that measures the engine
- Raised by: a count of the tiles that a picture needs, before the room of change 0009 and the loader of change 0010 are built

## Decision

**A pool of pictures can lay several slots side by side in each layer of its texture.** Whoever makes the pool says how many, by `across`. The slots of a layer are counted row by row. Without it a slot is a layer, as before. A pool that would need more than 256 layers is refused in plain words.

**The room for ground has 384 slots**, two across and two down in each layer. At 256 x 256 pixels and 4 bytes a pixel that is 96 MiB, which is what the page of limits gives the main data on the way from a globe to a town.

## Why

The core of WebGPU promises a texture 256 layers, and the engine asks for no more than the core ([D-0018](0018-the-chip-layer.md)). That is not enough for ground. These are the slots for 400 random pictures of 1280 x 720 at the fixed tilt, at the moment when a level has just come and its tiles are the most.

| What is held | In the middle | For 95% | At most |
|---|---|---|---|
| The tiles of one level | 117 | 135 | 144 |
| The same, with all the coarser tiles over them | 182 | 210 | 223 |

So one picture just fits, and nothing is left for the next level, for a second key in time or for the way back. In a simulation of the loader on a line of 30 Mbit/s a zoom in needed 160 to 256 tiles at once. With 384 the place that one has just jumped from is still held.

Most chips offer 2,048 layers. An engine that asked for them would not start where they are missing.

## What it gives up

- A shader has to work out where in a layer its slot lies. That is one sum.
- Two slots that lie side by side in a layer are no neighbours on the ground. So a tile needs a border of its own, and a shader never reads beyond it.
- The last layer can have slots that nobody uses. They count as held.

## What it changes

`docs/design.md`: "The fixed room". In the code: `makeTexturePool` in `engine/gpu/pools.ts`.

## How it is tested

- `tests/gpu/pools.chip.test.ts`, on the software chip: 300 slots, nine to a layer, each hold what was written to them. A pool of 257 slots with one to a layer is refused.
- `tests/oracles/tiles.test.ts`: a picture and all the coarser tiles over it fit into 256 slots, and those of two dates do not.
- It belongs to gate 8.
