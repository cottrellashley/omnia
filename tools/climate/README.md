# The climate of the Earth by date

`climate.py` writes `content/cosmos/climate.json`. It needs Python with `numpy`, `netCDF4` and `blosc2`, and two folders.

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

```
python tools/climate/climate.py /path/to/model /path/to/era5 content/cosmos/climate.json
```
