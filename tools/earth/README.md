# The maps of the Earth from above

These scripts made the picture of the real Earth in `content/cosmos/earth.yaml`: the colour of the land, its shores and slopes, and all that changes with the date, which is snow, leaves, frozen seas, old ice, the depth of the sea and the lamps of the night. They were written for this one job, and they are kept so that nobody has to begin again. They are terse, and no check looks at them.

**To change a sheet you need none of the raw maps.** The folded files in `content/cosmos/earth` can be laid out as pictures again, changed with any tool, and folded once more:

```
npm run unfold -- content/cosmos 6 7
```

That writes `6-3-colour.png`, `6-3-ground.png` and `6-3-times.png` and their like beside the folded files of levels 6 and 7. Git leaves them out. Change them, then have the recipe name those that you changed, and fold them. `earth/6-3` is its colour and ground together, and `earth/6-3-times` what changes with the date:

```
python tools/earth/name_drawn.py content/cosmos/earth.yaml earth/6-3 earth/6-3-times
npm run fold -- content/cosmos
npx biome check --write content/cosmos/earth.yaml
```

Folding is not without loss. A sheet that is laid out and folded again and again gets a little softer each time, so change it once and well.

## What the numbers of a sheet mean

| Picture | Red, green, blue | The fourth number |
|---|---|---|
| `colour`, 256 pixels a tile | The colour in the greenest quarter of the year, without light or haze | How far the shore is: `(v - 128) / 8` pixels, land above 128 |
| `ground`, 128 pixels a tile | Red and green: how the ground leans to the right and up, 128 where it is flat. Blue: how far the middle of the nearest river is, in steps of a 32nd of a pixel, 255 where none is near | The same of the nearest road |
| `times`, 128 pixels a tile | Red: snow on land and ice on water. Green: leaves on land, and on water whether its floor is seen or its mud. Blue: lamps on land (above 128), and the depth of the sea | How much ice the world must have before old ice covers the place |

[D-0076](../../docs/decisions/0076-the-ground-follows-the-date.md), [D-0077](../../docs/decisions/0077-the-sea-tells-how-deep-and-how-clear-it-is.md) and [D-0078](../../docs/decisions/0078-the-real-earth-goes-through-the-ice-ages.md) say how each is worked out, and `kit/shaders/by-date.wgsl` reads them.

## How to run them

Python 3.12 or later, with `numpy`, `opencv-python-headless`, `scipy`, `scikit-image`, `pillow`, `rasterio`, `pyshp`, `shapely`, `pyarrow`, `netCDF4` and `blosc2`. Everything raw and everything between lies in one folder, some 40 GB when all of it is there. Name it first:

```
export EARTH_WORK=/path/to/a/folder
```

Most take the numbers of the six faces: 0 is +x, 1 is +y, 2 is -x, 3 is -y with New York on it, 4 the north and 5 the south. Each says at its top what it takes. Files that were made by hand once, such as `newyork/recipe`, are told in the list.

**Raw maps never go into the repository.** [docs/sources.md](../../docs/sources.md) has the address and the terms of each, and `content/cosmos/earth.yaml` the credits that the page has to show.

## The order of the steps

| Step | Scripts | What comes of it |
|---|---|---|
| 1. Fetch | `fetch_natural_earth.py`, `fetch_terrain.py`, `fetch_sentinel.py`, `fetch_world.py 2025.Q3` and `2025.Q1` (with `quarterly_index.py` first), `fetch_climate.py`, `built_fetch.py` | `maps/`, `climate/raw/` |
| 2. The six faces at 2.4 km a pixel | `heights.py`, `masks.py`, `globe.py`, `colour.py`, `rivers.py`, `lights.py`, `planes.py` | `maps/made/planes-N.npz`: colour, depth, lakes, ice, distance from the shore |
| 3. Colour by season | `quarter_faces.py`, then `greenest.py` | `maps/made/green-N.npz`: the greenest colour, and how far the land withers |
| 4. Snow and sea ice of a usual year | `climate.py`, `snow_offset.py`, `snow_ice.py` | `climate/year.npz`: days of snow and ice, and warmth |
| 5. Lamps | `lamps_world.py`, `lamps_roads.py`, `lamps_near.py`, `lamps_globe.py` | `times/lit/` |
| 6. The sheets of levels 0 to 4 | `sheets.py`, then `times.py` | Drawn pictures of whole faces |
| 7. New York, levels 5 to 12 | `finer.py`, `finer_green.py`, `green_pyramid.py`, `finer_sheets.py`; `city.py`, `city_paint.py`, `city_sheets.py`, `ponds.py`; `finer_times.py`. They begin from `newyork/recipe`, the first sheets of New York, as `git show 0e34e1cd:content/cosmos/earth.yaml` and its folder have them | Drawn pictures |
| 8. The depth of the sea | `sea_basins.py`, `sea_stays.py`, `sea_mud.py`, `sea_planes.py`, then `set_sea.py` | `times/sea/planes-N.npz`, and the third number of `times` |
| 9. Old ice | `oldice_curves.py`, `oldice_sheets.py`, `oldice_north.py`, `oldice_masks.py`, `oldice_patagonia.py`, `oldice_faces.py`, `oldice_join.py`, `oldice_dates.py`; `oldice_check.py` and `oldice_draw.py` to look at it | `times/ice-N.npy`: at which share of the most ice each place is free, and the share by date |
| 10. Frozen seas and colder winters | `fringe.py`, `colder.py`, `ice_sea.py`, `planes_ice.py`, `valleys.py` | `times/white-N.npz`, `times/valleys-N.npz` |
| 11. Into the sheets | `white.py` (one white for Greenland), `set_ice2.py`, `set_first.py` (New York before 1650), `ice_lists.py` (the lists `ice` and `sea` of the recipe), `name_drawn.py` | Drawn pictures, and a recipe that names them |
| 12. New York's rivers from far away | `shores.py today 5 6 7 8 9`, `shores.py 1840 6 7 8 9` and so on for each year, `keep_open.py 7-3 8-3 9-3 new-york_7-1845` and so on for the Harlem River, `write_waters.py colours .`, `write_waters.py times . <sheet> ...`, `name_drawn.py` | Shores that stay open at every level |
| 13. Fold and weigh | `npm run fold -- content/cosmos`, `weigh.py .` | The files that are in the repository |

`weigh.py` tells before a cook whether the sheets keep the limit of 720 KB for a view, which takes the cook three minutes. `where.py` finds a place in a sheet, and `at_places.py` says what the sheets tell of some places.

Three small files came from other work on this project and are needed as `given/` in the folder: the outlines of the northern ice at 18 dates (Batchelor and others, as T. Hotham made them ready), the level of the sea over 3.6 million years, and the edge of the sea ice at the coldest time (Amrhein and others). `docs/sources.md` has the address of each.
