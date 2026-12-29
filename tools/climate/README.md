# The climate of the Earth by date

`climate.py` writes `content/cosmos/climate.json`. It needs Python with `numpy`, `scipy`, `netCDF4`, `blosc2` and `pygplates`, and what is named below. It takes some 30 seconds. The top of the file says how each map is made.

**The model of the past.** All files that end in `.nc` from https://zenodo.org/records/6620748, as they are (Pohl and others, 2022, CC BY 4.0).

**The weather of today.** Pieces of ERA5 as WeatherBench 2 holds them in the public folder `weatherbench2` of Google Cloud Storage. Each is saved under the name on the right.

| From `datasets/era5-hourly-climatology/1990-2019_6h_240x121_equiangular_with_poles_conservative.zarr` | Name |
|---|---|
| `2m_temperature/0.N.0.0`, for N from 0 to 11 | `2m_temperature.N` |
| `total_precipitation_6hr/0.N.0.0`, for N from 0 to 11 | `total_precipitation_6hr.N` |
| `latitude/0` | `lat` |

| From `datasets/era5/1959-2022-6h-240x121_equiangular_with_poles_conservative.zarr` | Name |
|---|---|
| `land_sea_mask/0.0` | `land` |

**The plates of that model.** `PALEOMAP_PlateModel.rot` and `PALEOMAP_PlatePolygons.gpml` from https://zenodo.org/records/7994000 (Kocsis and Scotese, 2023, after Scotese, CC BY 4.0). They carry each climate to where its land lies today.

**The plates of the block.** `content/cosmos/drift.json`, which is here. They say at which latitude a visitor finds each land.

```
python tools/climate/climate.py /path/to/model /path/to/era5 /path/to/plates content/cosmos/drift.json content/cosmos/climate.json
```

## What was found near the poles

The model has snow and tundra near the poles in ages in which woods grew there. `FINDS` in the file holds how warm and how wet it was there at least, 80 degrees from the equator. The numbers between and round these finds are drawn by eye.

| When | Where | What was found |
|---|---|---|
| The end of the Permian, some 255 million years ago, and the Triassic, some 245 | The Transantarctic Mountains, then 80 to 85 and 75 degrees south | Wood of trees that slept through the dark of winter ([Ryberg and Taylor, 2007](https://www.usgs.gov/publications/silicified-wood-permian-and-triassic-antarctica-tree-rings-polar-paleolatitudes)). Trees need a warmest month of 10 degrees or more |
| 92 to 83 million years ago | West Antarctica, then 82 degrees south | A rain forest with roots in its soil ([Klages and others, 2020](https://eprints.soton.ac.uk/440623/)). The year had 12 degrees, the summer 19, and it rained [as much as in Wales](https://www.imperial.ac.uk/news/196516/traces-ancient-rainforest-antarctica-point-warmer/) |
| 55 to 48 million years ago | The shore of Wilkes Land in Antarctica, then 70 degrees south | Woods almost of the tropics, and winters of more than 10 degrees ([Pross and others, 2012](https://eprints.soton.ac.uk/341762/)) |
| 53 to 52 million years ago | Ellesmere Island in Canada, 79 degrees north today | A warmest month of 19 to 20 degrees and a coldest of 0 to 3.5 ([Eberle and others, 2010](https://pure.kfupm.edu.sa/en/publications/seasonal-variability-in-arctic-temperatures-during-early-eocene-t/)) |
| 46 to 41 million years ago | Axel Heiberg Island beside it | A wood whose stumps still stand, about as warm, and more than 1,200 mm of rain a year ([Eberle and Greenwood, 2012](https://www.lmd.ipsl.fr/~fcodron/COURS/papiers/Eberle%20-%20Geological%20Society%20Of%20America%20Bulletin%202012.pdf)) |
| Some 4 million years ago | Ellesmere Island | Larches, birches and small beavers, and a year 19 degrees warmer than today's ([Ballantyne and others, 2010](https://research-portal.uu.nl/en/publications/significantly-warmer-arctic-surface-temperatures-during-the-plioc/)) |
