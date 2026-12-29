# D-0138: The way into what grows, and into what people wear and drive

- Date: 29 December 2026
- Status: accepted. How close the colours come to the real things is judged by eye
- Decided by: the agent that builds change 0018
- Raised by: [D-0137](0137-what-is-there-by-the-many-close-by.md), which ends at a leaf and a coat of plain colour, and [D-0116](0116-a-sample-for-every-material-of-a-town.md), which gave each material of a town a sample. What stands on its streets by the many had none

## Decision

**Each part of what stands on a ground by the many gets a material of its own,** in a file of its own in `content/matter`. A ground names it for all things that have the part.

**A way in follows what was measured, for as long as anybody has measured it.** Then it leads into the core of one atom, which all matter shares.

**The leaf comes first.** It is that of a London plane. More than 80,000 of them stand along New York's streets, [more than of any other tree](https://php1-84.nycgovparks.org/learn/trees-and-plants/top-five-most-common-street-trees-in-nyc). Each step lies in the middle of the one before:

| Step | How wide it is | What was measured |
|---|---|---|
| A piece of the leaf, with its veins | 5 mm | How thick the leaf is |
| A cut through it: its skins, its green cells, a vein | 0.44 mm | How thick each layer is, how large its cells are, and how many pores there are |
| One of its cells, opened | 0.08 mm | How large its green grains are, and how many it has |
| A green grain | 4.5 µm | How many discs a stack has, and how wide it is |
| A stack of discs | 0.43 µm | How thick the discs are, and how far apart they lie |
| The skins of two discs | 0.11 µm | How many traps for light stand there, and the shape of each |
| A light harvester in its skin | 18 nm | Every atom of it |
| One molecule of chlorophyll | 2 nm | Every atom |

**Measured molecules come from the protein data bank,** which is open to all under CC0. Its files say where each atom lies. So the harvester and the molecule are no drawings of ours.

**What nobody sees is not laid.** The ground is always seen from above, and so is a sample. Of a skin that lies below only the rim is there, and a dark core fills the middle of a block of cells.

**One look tells a whole blade.** `veined` draws the net of veins, the cells of the skin and the layers on a cut side, with the numbers of the recipe. So the first step takes one form for all of that.

**A sample of nothing but dots has no outside.** The pass that works out how each form faces the light is left out for it. The software chip then takes 1 second for a molecule, where it took 16.

## Why

- A visitor who goes in on a tree has to come into something, and a leaf has more to show than any stone. Its cells, its grains, its stacks and its molecules are each a step of their own.
- What is measured needs no artist, and nobody can say that it is wrong. What is drawn by eye says so in its recipe.
- One sort of leaf serves all trees, because the way down is told for a material, and the shape of a leaf in a crown is told by the engine.

## What it gives up

- A fir and a honeylocust lead into the leaf of a plane tree.
- No plant has been measured in every step. The layers are those of plane trees, the green grains those of an aspen, and the discs and proteins those of spinach.
- The recipe of the leaf is the largest of all, with 780 KB of text. A program writes it. What a visitor loads for the eight steps is 162 KB, and only as far as somebody goes in.
- No laptop has drawn it, so its speed is not known.

## What it changes

`content/matter/leaf.yaml`, `kit/looks/matter/leaf.wgsl`, `engine/stages/specimen/stage.ts`, and the parts that `content/new-york/ground.json` and `tools/gather/gather.py` name.

## How it is tested

- `tests/cook/content-of-matter.test.ts` holds the leaf to the same rule as granite and water: there is a picture or a labelled diagram at every width, down to the end of the ruler. It also holds every page to the size that a page may have.
- `tests/specimen/wall.chip.test.ts` draws the molecule, which is of dots alone.
- With the hydrogen added, the molecule has 137 atoms: 55 of carbon, 72 of hydrogen, 5 of oxygen, 4 of nitrogen and 1 of magnesium. That is the make-up which the data bank gives for chlorophyll a.
- Every step was looked at, from the whole of it down to where the next one opens.
