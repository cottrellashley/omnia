# D-0207: A piece of ground may be told in several recipes

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: all of New York. A round piece of ground that holds the five boroughs is 61 km wide, and some 2.2 million buildings stand in its box. As one recipe that is a file of more than 600 MB, which is longer than any text that the machine can hold

## Decision

**A recipe may add to a piece of ground.** It begins with `more ground` and the id of the thing that the ground belongs to. It holds further `layers`, `buildings`, `bridges` and `crowds`, and says in its `evidence` where they are known from ([D-0209](0209-a-bridge-is-told-by-its-deck.md)). It may bring `styles` of its own, and clear the ground that it builds on ([D-0216](0216-a-landmark-is-built-of-solids.md)). It holds nothing else:

```yaml
more ground: block:good/town
layers:
  - { name: roads, shapes: [{ along: [[0, 9], [30, 9]], width: 4 }] }
buildings:
  - { style: hut, outline: [[0, 0], [9, 0], [0, 9]], height: 4 }
crowds:
  - { name: trees, groups: [{ stand: [[12, 4, 9, 7]] }] }
```

**All else is told once, in the recipe of the ground itself:** how wide it is, its heading, its heights, the styles that its recipes share, the evidence that speaks for the rest, each layer with its look and its material, from the lowest to the highest, and each crowd with its look. A layer whose shapes all come from further recipes leaves its `shapes` out there, and a crowd its `groups`.

**There may be any number of them, in any files.** Their shapes, their buildings and their groups come after those of the ground itself, in the order of the files. Once the recipes have been read, the ground is whole. Nothing after that knows which recipe a building came from.

**What is asked of a ground is asked of all its recipes together.** A layer in which nothing lies is still refused, and so is a crowd in which there is nobody, and a layer that is in two states at a date, whichever recipes tell it.

## Why

One ground is kept, and not several beside each other. Where two of them met, the heights, the cover and the hiding of one building by another would each need a rule for the seam.

A program can write a city square by square, and hold one square at a time. A person who looks for a fault gets a file of a few megabytes, and the message names it.

Nothing had to change behind the reader: not the block, not the cook, and not a page. The same city, told at once or in pieces, gives the same world.

## What it gives up

- Two recipes can now add the same building twice, and nobody notices.
- The order of the files decides which of two shapes of one layer comes first. In a layer that says one thing of all its shapes, that never shows.

## What it changes

`contract/more-ground.ts` is new. `contract/world.ts` reads the further recipes and puts them to their grounds. `contract/ground.ts` lets a layer leave its `shapes` out, and `contract/ground-crowds.ts` a crowd its `groups`. `contract/fit/pieces.ts` refuses either where it stays empty, and a layer that is in two states at a date. `docs/design.md`, "Close-by ground", says so.

## How it is tested

`tests/contract/more-ground.test.ts` tells one ground in one recipe and in four, and gets the same world. It also breaks a ground in four places, and each is told in its own file. `tests/contract/bad/grounds.yaml` holds a wrong recipe for each message. Gate 21.
