# The scripts of the research, as they were run

These are records and not tools. They hold paths of the machine that they ran on, some read lines out of each other, and nothing here is checked by the one command. What was worth keeping as a tool is in `tools/past` and `tools/gather`. A name that ends in `.txt` is TypeScript that is kept out of the checks.

| Folder | What it did |
|---|---|
| `known` | The sheets of the Earth from above since 10,000 BC, and the maps of what lay where for 800,000 years |
| `then` | The pictures of New York from above before today |
| `towns` | The table of the Earth's old towns, with the reach of each by year. `true_places.py` puts each where it stood and adds the old towns of `famous.csv`. `names.py` then gives the towns their other names. `bare.py` says which well-known towns are still missing. All three run by themselves |
| `city` | The past of New York: facts, known years, lost landmarks, estates, piers, and the recipe with years |
| `houses` | A list of sorts of houses, plans of towns and landmarks by region and age |
| `land` | Trials of fields by rule: the rules of the Earth in an older form, and pictures of them |
| `trials` | How far a rule can be trusted: Hameln, London, Vienna and 18 towns, with the results |
| `codec` | Buildings in four to eight bytes |
| `nature` | A river, a set of plates and trees, tried with laws |
| `datasets` | How the table of data sets was made |
| `find` | Small helpers to look through public archives, and to read a part of a large file from afar |

To run one again, read its head, put the data where it looks for it, and expect to mend a path or two. Python 3 with numpy, scipy, opencv, shapely, pyshp, h5py and pyproj was used.
