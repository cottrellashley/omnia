"""Writes `content/cosmos/climate.json`: how warm and how wet the lands of the Earth were, from 540 million years ago to now.

Two sources go into it.

* Today: the means of ERA5 from 1990 to 2019, as WeatherBench 2 holds them, on a grid of 1.5 degrees.
* The past: the climates of the land that Pohl and others worked out with a model (2022), every 20 million years.

The model is far too cold away from the equator, today as well: it gives New York a warmest month of 13 degrees, and that
month has 23. So each map of the past is mended by what the model gets wrong today at the same latitude, the same on both
halves of the globe. For the warmth that is a difference, and for the rain a share.

The model tells nothing of the sea. A cell of sea takes the climate of the nearest land, because the shores of the model
are not quite those of the maps.

    python climate.py FOLDER_OF_THE_MODEL FOLDER_OF_ERA5 content/cosmos/climate.json

`README.md` beside this says where the files come from.
"""

import json
import sys
from pathlib import Path

import blosc2
import netCDF4
import numpy as np

ROWS, COLUMNS = 36, 72
FIELDS = ("coldest", "warmest", "rain")
AGES = range(540, 0, -20)
DAYS = 365.25
# The mend is smoothed over so many degrees of latitude.
SMOOTH = 10


def middles():
    """The latitudes from the north to the south, and the longitudes from 180 degrees west to the east."""
    return 90 - (np.arange(ROWS) + 0.5) * 180 / ROWS, -180 + (np.arange(COLUMNS) + 0.5) * 360 / COLUMNS


def on_ball(longitude, latitude):
    a, b = np.radians(longitude), np.radians(latitude)
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], axis=-1)


def on_cells(values, longitudes, latitudes):
    """The mean of the known values in each cell, and of the nearest known one where a cell has none. Longitude first."""
    lon, lat = np.meshgrid(longitudes, latitudes, indexing="ij")
    known = np.isfinite(values)
    row = np.clip(((90 - lat) / 180 * ROWS).astype(int), 0, ROWS - 1)
    column = ((lon + 180) % 360 / 360 * COLUMNS).astype(int) % COLUMNS
    sums, counts = np.zeros((ROWS, COLUMNS)), np.zeros((ROWS, COLUMNS))
    np.add.at(sums, (row[known], column[known]), values[known])
    np.add.at(counts, (row[known], column[known]), 1)
    places, held = on_ball(lon[known], lat[known]), values[known]
    cell_lat, cell_lon = np.meshgrid(*middles(), indexing="ij")
    nearest = held[np.argmax(on_ball(cell_lon, cell_lat).reshape(-1, 3) @ places.T, axis=1)].reshape(ROWS, COLUMNS)
    return np.where(counts > 0, sums / np.maximum(counts, 1), nearest), counts > 0


def of_months(warmth, rain_a_day):
    """The three numbers, from the means of the twelve months."""
    return {
        "coldest": warmth.min(axis=-1),
        "warmest": warmth.max(axis=-1),
        "rain": rain_a_day.mean(axis=-1) * DAYS,
    }


def of_model(folder, age):
    with netCDF4.Dataset(folder / f"{age}Ma_Pohletal2022_DIB_PhaneroContinentalClimate.nc") as held:
        warmth, rain = (np.ma.filled(held[name][:].astype(float), np.nan) for name in ("tssub1", "precip"))
        fields = of_months(warmth, rain)
        return {name: on_cells(values, np.asarray(held["lon"][:]), np.asarray(held["lat"][:])) for name, values in fields.items()}


def of_today(folder):
    def read(name, shape, sort="<f4"):
        return np.frombuffer(blosc2.decompress((folder / name).read_bytes()), sort).reshape(shape)

    # A piece holds 30 days, at four hours of the day. The last days of December are left out.
    def months(name):
        return np.stack([read(f"{name}.{at}", (4, 30, 240, 121)).mean(axis=(0, 1)) for at in range(12)], axis=-1)

    latitudes, longitudes = read("lat", 121, "<f8"), np.arange(240) * 1.5
    land = read("land", (240, 121)) > 0.5
    fields = of_months(months("2m_temperature") - 273.15, months("total_precipitation_6hr") * 4 * 1000)
    return {
        name: on_cells(np.where(land, values, np.nan), longitudes, latitudes) for name, values in fields.items()
    }


def mend(today, model):
    """By latitude: what to add to the warmth of the model, and what to multiply its rain by."""
    mends = {}
    latitudes = middles()[0]
    weight = np.exp(-(((latitudes[:, None] - latitudes[None]) / SMOOTH) ** 2))
    weight = weight + weight[:, ::-1]
    # An ice sheet of today is high and cold. Its latitude had none in most ages, so it says nothing of the others.
    bare = today["warmest"][0] > 0
    for name in FIELDS:
        both = today[name][1] & model[name][1] & bare
        real, made = (np.where(both, held[name][0], 0).sum(axis=1) for held in (today, model))
        many = both.sum(axis=1)
        if name == "rain":
            mends[name] = (weight @ real) / (weight @ made)
        else:
            mends[name] = (weight @ (real - made)) / (weight @ many)
    return mends


def main(model_folder, today_folder, out):
    today, model = of_today(Path(today_folder)), of_model(Path(model_folder), 0)
    mends = mend(today, model)
    maps = []
    for age in AGES:
        fields = {name: values for name, (values, _) in of_model(Path(model_folder), age).items()}
        for name in FIELDS:
            by = mends[name][:, None]
            fields[name] = fields[name] * by if name == "rain" else fields[name] + by
        fields["coldest"] = np.minimum(fields["coldest"], fields["warmest"])
        maps.append({"date": -age * 1_000_000, **{name: rounded(fields[name], name) for name in FIELDS}})
    maps.append({"date": 1950, **{name: rounded(today[name][0], name) for name in FIELDS}})
    recipes = [
        *SOURCES,
        {
            "climate": "block:cosmos/earth",
            "maps": maps,
            "evidence": [{"source": "block:cosmos/pohl-2022", "sure": "worked out"},
                         {"source": "block:cosmos/era5-means", "sure": "worked out", "facts": ["maps"]}],
        },
    ]
    text = ",\n".join(json.dumps(recipe, separators=(",", ":"), ensure_ascii=False) for recipe in recipes)
    Path(out).write_text(f"[\n{text}\n]\n", encoding="utf-8")
    for name in FIELDS:
        print(name, [round(float(by), 2) for by in mends[name]])


def rounded(values, name):
    return [[int(round(value / 10) * 10 if name == "rain" else round(value)) for value in row] for row in values.tolist()]


SOURCES = [
    {
        "source": "block:cosmos/pohl-2022",
        "title": "Phanerozoic continental climate and Köppen–Geiger climate classes",
        "by": "A. Pohl, T. Wong Hearing, A. Franc, P. Sepulchre and C. R. Scotese",
        "link": "https://zenodo.org/records/6620748",
        "licence": "CC BY 4.0",
        "credit": "Climates of the past from the model of Pohl and others (2022), mended by latitude and made coarser. CC BY 4.0.",
    },
    {
        "source": "block:cosmos/era5-means",
        "title": "ERA5, the means from 1990 to 2019 as WeatherBench 2 holds them",
        "by": "Copernicus Climate Change Service, and S. Rasp and others for WeatherBench 2",
        "link": "https://weatherbench2.readthedocs.io",
        "licence": "Licence to Use Copernicus Products",
        "credit": "Climate of today: contains modified Copernicus Climate Change Service information (ERA5, 1990 to 2019).",
    },
]

if __name__ == "__main__":
    main(*sys.argv[1:])
