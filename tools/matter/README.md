# The programs that wrote recipes of matter

Some samples in `content/matter` hold hundreds of forms that nobody could place by hand. These programs place them, and write the recipe. Each folder has the name of the file that it writes.

```
python3 tools/matter/rock/make.py /tmp/rock.yaml
python3 tools/matter/compare.py
```

The first writes the recipe of bare rock again, into a file that you name. Copy it to `content/matter/rock.yaml` once it is right, and run `npx biome check --write content/matter`, which lays it out. The second runs all of them, and says where a recipe says something else than its program does. It says nothing of that kind today. They need Python 3 with `numpy` and `yaml`, and seven of them need more.

The recipe is what counts, and not the program. A small change is made in the recipe by hand. Then `compare.py` names it, until the program says the same.

| Folder | What it writes |
|---|---|
| `ice`, `ice-deep` | An old block of ice, down to its frame of molecules |
| `sea-water`, `sea-deep` | A block of the sea, down to its salt. The program in `simulate.c.txt` found the places of the molecules in `waters.txt`. Under the name `simulate.c` it is built with `cc -O2 -o simulate simulate.c -lm` |
| `sea-before-animals` | A block of the sea before there were animals, down to one thread of cells. It has its helpers from `sea-water` |
| `rock`, `rock-deep` | A block of gneiss, down to an atom of uranium |
| `brick-within` | A brick below its first block, down to its oxygen |
| `leaf`, `cloth`, `skin`, `hair`, `leather`, `rubber`, `glass-fibre` | What grows, and what people wear, drive on and sail in. [shared/README.md](shared/README.md) names the packages and the measured proteins that these seven need |

Within a folder `make.py` puts the recipe together, one file makes one sample, and `lib.py` or `base.py` writes forms and numbers as a recipe wants them. `told.py` and `sources.py` hold the words. Lengths are often in the unit that suits a sample, such as thousandths of a millimetre, until they are written.

To begin a new way, copy the folder that is nearest to it. [into-matter.md](../../docs/handoff/into-matter.md) says what makes a way good, and which ones are still to be made. The other recipes of matter came from programs too, and those are not kept. They are changed by hand.
