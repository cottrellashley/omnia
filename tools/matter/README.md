# The scripts that make our materials

Seven recipes in `content/matter` are written by a program, and not by hand. Change the script and run it again, and never change the recipe itself. [D-0138](../../docs/decisions/0138-the-way-into-what-grows.md) says what each step shows and what was measured.

| Run this | It writes | It reads |
|---|---|---|
| `python tools/matter/leaf.py content/matter/leaf.yaml 1rwt.cif.gz 3jcu.cif.gz` | The leaf | The light harvester of spinach, and the trap that it feeds |
| `python tools/matter/cloth.py content/matter/cloth.yaml` | Cloth | |
| `python tools/matter/skin.py content/matter/skin.yaml 3tnu.cif.gz` | Skin | Two chains of keratin |
| `python tools/matter/hair.py content/matter/hair.yaml` | Hair | |
| `python tools/matter/leather.py content/matter/leather.yaml 1cag.cif.gz` | Leather | Three chains of collagen |
| `python tools/matter/rubber.py content/matter/rubber.yaml` | Rubber | |
| `python tools/matter/glass_fibre.py content/matter/glass-fibre.yaml` | Glass fibre | |

Then run `npx biome check --write content/matter`, which lays the lines as the repository wants them. After that each file is the one that is here, to the last line.

They were run with Python 3.13, `numpy` 2.5.5, `scipy` 1.18.1, `rdkit` 2026.9.3 and `shapely` 2.2.0. Rubber took 23 seconds, and the leaf 12. Another version of `rdkit` may lay the atoms of hydrogen a little otherwise.

The measured proteins come from the [Protein Data Bank](https://www.rcsb.org), which is free to all under CC0. A file is found by its name: `https://files.rcsb.org/download/1rwt.cif.gz`. Where that address is closed to you, the same files lie in a public folder at Amazon, under the two letters in the middle of the name: `https://pdbsnapshots.s3.us-west-2.amazonaws.com/20240101/pub/pdb/data/structures/divided/mmCIF/rw/1rwt.cif.gz`. They are not kept in the repository.

## What lies where

- `sample.py` writes a sample as a recipe: its pieces, their forms, and where each copy lies. `told.py` writes the comments, the sources, and which source holds which fact.
- `measured.py` reads the atoms of a measured protein. `proteins.py` lays its chains, `clouds.py` draws atoms as clouds of electrons, and `cellulose.py` works out the crystal in the walls of plants.
- For each material, the file with its name holds the order of the steps. The one that ends in `_told.py` holds the words and the sources. The others make one or two steps each.

## To make another way in

1. Find out what was measured at each width, and write the sources down first. Go on only as far as somebody has measured, or can work it out from what was. `leather.py` is the shortest example with a protein, and `cloth.py` the shortest without one.
2. Let each step lie in the middle of the one before. `next` names the next sample, and `at` says where it lies in this one, in metres.
3. A new way may join one that is there. Its last step names a sample of another material as its `next`, as hair does with the keratin of skin. A needle, a frond, a blade of grass and moss can join the leaf at its cell or at its green grain.
4. Give a form that needs no copies a look of its own in `kit/looks/matter`, and tell the rest by pieces. One form with a good look is worth more than a thousand small balls, and costs less.
5. Look at every step before you go on. [look-at-a-material.ts.txt](../../docs/handoff/plants-and-crowds/look-at-a-material.ts.txt) draws a material at any width.
6. Add it to `tests/worlds/matter` and to `tests/cook/content-of-matter.test.ts`. That test finds a width with no picture, and a page that is too large.
