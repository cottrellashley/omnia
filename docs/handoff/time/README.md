# The programs behind the old Earth

They wrote the recipes of [the old Earth](../time-and-the-old-earth.md), and they are kept as they were run. They name folders of the machine that ran them: one for what they write, and one for what was fetched. Change those first. Take `.txt` off the end of a name to run one that is no Python. The Python wants numpy, scipy, shapely, contourpy, scikit-image, Pillow, h5py and pygplates.

## The drifting lands, their seas and their ice: `old-earth`

They write `content/cosmos/drift.json`, `content/cosmos/old-seas.json` and `content/cosmos/happenings.yaml`. Run them in this order.

| Program | What it does |
|---|---|
| `load.py`, `cluster.py`, `prev.py`, `groups.py`, `dates.py`, `turns.py` | Join the hundreds of plates of the model into 48 pieces that move as one, and choose the fewest dates that tell the way of each |
| `shapes.py`, `s1.py` to `s4.py`, `land.py` | The outlines of the lands on each piece, by the age of their crust. Each reaches 100 km under its neighbour, so that no slit opens |
| `gaps.py`, `pools.py` | Land that no crust of today tells, because it was folded into mountains or went down |
| `write.py` | Writes `content/cosmos/drift.json` |
| `seas.py` | How high each spot of today's ground lay every 5 million years |
| `seas2.py`, `seas3.py`, `write_seas.py` | Coasts out of those heights, and `content/cosmos/old-seas.json` |
| `happenings.py` | Writes the great moments with their sources |

What they read:

- the plates of Cao and others (2024), https://zenodo.org/records/13628813, as one file of turns. The branch `claude/project-thread-vlc1v1` of context-space has it with the data of its Earth, by the name of "plates"
- the PaleoDEMs of Scotese and Wright (2018), https://zenodo.org/records/5460860
- the plates of those maps by Kocsis and Scotese (2023), https://zenodo.org/records/7994000

The ice of the last 3.6 million years follows the outlines of Batchelor and others (2019), https://zenodo.org/records/24136563, and the height of the sea by Berends and others (2020), https://zenodo.org/records/3793592. All of these are CC BY 4.0.

## New York's place before the town: `new-york-before`

| Program | What it does |
|---|---|
| `ny-floor.py`, then `base.py` | Fetches the survey of the land and the sea floor by NOAA, which is in the public domain, and writes heights in cells of 20 m |
| `raster_1624.py` | What covers each cell on 2 July 1624, out of the dated recipe of New York |
| `near.py` | Writes `content/new-york/before/land.json`: woods, marshes and shores from 11,400 BC to 1624 |
| `ice.py` | Writes `content/new-york/before/ice.json`: the edge of the ice, its rivers, and the lake that it left |
| `ice_matter.py` | Wrote the first `content/matter/ice.yaml`. The recipe has moved on since |
| `lib.py`, `plan.py` | What the others share, and flat maps of such a recipe for each date |
| `small-world.sh.txt`, `small2.sh.txt`, `cook-into.ts.txt`, `at.sh.txt` | Cook such a ground alone on a plain Earth, in 20 seconds, and draw it |

## The Solar System: `solar-system`

`write-today.ts.txt` writes the planets and moons as they stand today, out of the numbers in `bodies.ts.txt`. `birth.ts.txt` writes the small worlds and the great impact. `theia.ts.txt` fits the way of Theia, so that it meets the Earth on the day of the impact. If the way of the Earth changes, run it again. Run the current script with Node from the repository root. Its output replaces Theia's orbit keys and zero. Its four directions go in the launch phase of the [Earth recipe](../../../content/cosmos/solar-system.yaml). The archived writers predate the [three paths for hot material](../../decisions/0291-impact-and-transfer.md). Keep that phase, Theia's frame and compression and the new orbit if rebuilding the rest.

## Looking at it: `looking`

| Program | What it does |
|---|---|
| `light-before.ts.txt` | Cooks the block without the town of New York, in 2.5 minutes |
| `shoot.ts.txt`, `look-seas.sh.txt`, `seas-at.sh.txt`, `sheet.py`, `day.ts.txt` | Draw views of a cooked block, side by side on one sheet, at an hour at which the Sun stands over the place |
| `film.ts.txt`, `jumps.py`, `pair.py`, `all.sh.txt`, `things.ts.txt` | Film time as it runs by the flow, name the jumps, and set the pictures round one side by side |
| `run-ages.sh.txt` with `zz-ages.test.ts.txt`, `run-by-flow.ts.txt` | Whether the loader keeps up while time runs, and what each second asks of the line |
| `serve.ts.txt`, `visit.ts.txt` | Serve the built page, and press its buttons in the pinned Chrome |
| `try-looks.ts.txt` | Draws looks on a ball: by day, from aside, from near and from close by |

`climate` holds three more: `weigh.ts.txt` weighs the page of the climate, `at.py` reads it at a place, and `sheet.py` draws its maps.
