# The programs of seven materials, and what they share

The recipes of the leaf, cloth, skin, hair, leather, rubber and glass fibre in `content/matter` are written by programs, one folder for each. [D-0138](../../../docs/decisions/0138-the-way-into-what-grows.md) says what each step shows and what was measured.

```sh
export PROTEINS=/path/to/a/folder
python3 tools/matter/leaf/make.py /tmp/leaf.yaml
cp /tmp/leaf.yaml content/matter/leaf.yaml
npx biome check --write content/matter
```

On 29 December 2026 each of the seven came out of its program as it stands in `content/matter`, to the last line. The slowest took 23 seconds. They ran with Python 3.13, `numpy` 2.5.5, `scipy` 1.18.1, `rdkit` 2026.9.3 and `shapely` 2.2.0. Another version of `rdkit` may lay the atoms of hydrogen a little otherwise.

**The leaf, skin and leather start from proteins that somebody has measured.** `PROTEINS` names the folder with their files. The [Protein Data Bank](https://www.rcsb.org) gives them to all under CC0, and they are not kept here.

| File | What it is | Who reads it |
|---|---|---|
| `1rwt.cif.gz` | The light harvester of spinach | The leaf |
| `3jcu.cif.gz` | The trap that it feeds | The leaf |
| `3tnu.cif.gz` | Two chains of keratin | Skin |
| `1cag.cif.gz` | Three chains of collagen | Leather |

Each lies at an address like `https://files.rcsb.org/download/1rwt.cif.gz`. Where that is closed to you, a public folder at Amazon has the same files, sorted by the two letters in the middle of the name: `https://pdbsnapshots.s3.us-west-2.amazonaws.com/20240101/pub/pdb/data/structures/divided/mmCIF/rw/1rwt.cif.gz`.

## What lies where

- In the folder of a material, `make.py` puts the steps in their order, and `words.py` holds the comments and the sources. Each of the other files makes one or two steps.
- `sample.py` writes a sample as a recipe: its pieces, their forms, and where each copy lies. `told.py` writes the comments, the sources, and which source holds which fact.
- `measured.py` reads the atoms of a protein. `proteins.py` lays its chains, `clouds.py` draws atoms as clouds of electrons, and `links.py` colours them.
- `cellulose.py` works out the crystal in the walls of plants, and `stone.py` breaks a grain of stone.

To begin a way with a protein at its end, copy `leather`, which is the shortest. For one without, copy `cloth`.
