"""Writes `content/cosmos/climate.json`: how warm and how wet the lands of the Earth were, from 540 million years ago to now.

Three sources go into it.

* Today: the means of ERA5 from 1990 to 2019, as WeatherBench 2 holds them, on a grid of 1.5 degrees.
* The past: the climates of the land that Pohl and others worked out with a model (2022), every 20 million years.
* The plates on which the lands of that model lie: PALEOMAP, by Scotese.

The model is far too cold away from the equator, today as well: it gives New York a warmest month of 13 degrees, and that
month has 23. So each map of the past is mended by what the model gets wrong today at the same latitude, the same on both
halves of the globe. For the warmth that is a difference, and for the rain a share.

After that each climate is carried to where its land lies today. So a climate stays with its land, whichever way that has
come, and a cell is told as every place on a plate is told in Omnia: by the ground of today.

The model tells nothing of the sea. A cell where no land was takes the climate of the land that lies nearest today.

    python climate.py FOLDER_OF_THE_MODEL FOLDER_OF_ERA5 FOLDER_OF_THE_PLATES content/cosmos/climate.json

`README.md` beside this says where the files come from.
"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path

import blosc2
import netCDF4
import numpy as np
import pygplates

ROWS, COLUMNS = 36, 72
FIELDS = ("coldest", "warmest", "rain")
AGES = range(540, 0, -20)
DAYS = 365.25
# The mend is smoothed over so many degrees of latitude.
SMOOTH = 10
# The land of today is asked for its past at spots so many degrees apart.
APART = 1


def middles(rows=ROWS, columns=COLUMNS):
    """The latitudes from the north to the south, and the longitudes from 180 degrees west to the east."""
    return 90 - (np.arange(rows) + 0.5) * 180 / rows, -180 + (np.arange(columns) + 0.5) * 360 / columns


def on_ball(longitude, latitude):
    a, b = np.radians(longitude), np.radians(latitude)
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], axis=-1)


def on_cells(values, lon, lat):
    """The mean of the known values in each cell, and of the nearest known one where a cell has none."""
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
    """The climate of the land on the grid of the model, longitude first, and its longitudes and latitudes."""
    with netCDF4.Dataset(folder / f"{age}Ma_Pohletal2022_DIB_PhaneroContinentalClimate.nc") as held:
        warmth, rain = (np.ma.filled(held[name][:].astype(float), np.nan) for name in ("tssub1", "precip"))
        return of_months(warmth, rain), np.asarray(held["lon"][:]), np.asarray(held["lat"][:])


def of_today(folder):
    def read(name, shape, sort="<f4"):
        return np.frombuffer(blosc2.decompress((folder / name).read_bytes()), sort).reshape(shape)

    # A piece holds 30 days, at four hours of the day. The last days of December are left out.
    def months(name):
        return np.stack([read(f"{name}.{at}", (4, 30, 240, 121)).mean(axis=(0, 1)) for at in range(12)], axis=-1)

    lon, lat = np.meshgrid(np.arange(240) * 1.5, read("lat", 121, "<f8"), indexing="ij")
    land = read("land", (240, 121)) > 0.5
    fields = of_months(months("2m_temperature") - 273.15, months("total_precipitation_6hr") * 4 * 1000)
    return {name: on_cells(np.where(land, values, np.nan), lon, lat) for name, values in fields.items()}


def mend(today, folder):
    """By latitude: what to add to the warmth of the model, and what to multiply its rain by."""
    fields, longitudes, latitudes = of_model(folder, 0)
    places = np.meshgrid(longitudes, latitudes, indexing="ij")
    model = {name: on_cells(values, *places) for name, values in fields.items()}
    mends = {}
    rows = middles()[0]
    weight = np.exp(-(((rows[:, None] - rows[None]) / SMOOTH) ** 2))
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


def spots_on_plates(folder):
    """The land and the shelves of today as spots: where each lies, its plate, and since how many million years it is there."""
    lat, lon = np.meshgrid(*middles(round(180 / APART), round(360 / APART)), indexing="ij")
    lon, lat = lon.ravel(), lat.ravel()
    plates = []
    for plate in pygplates.FeatureCollection(str(folder / "PALEOMAP_PlatePolygons.gpml")):
        # Some of the outlines are told as lines that come back to where they began.
        shapes = [pygplates.PolygonOnSphere(shape) for shape in plate.get_all_geometries() if len(shape) > 2]
        if shapes:
            plate.set_geometry(shapes)
            plates.append((sum(shape.get_area() for shape in shapes), plate))
    # Where two of them lie over each other, the smaller one is meant.
    plates = [plate for _, plate in sorted(plates, key=lambda sized: sized[0])]
    still = pygplates.RotationModel([])
    on = pygplates.PlatePartitioner(plates, still, sort_partitioning_plates=None)
    found = [on.partition_point(pygplates.PointOnSphere(b, a)) for a, b in zip(lon, lat)]
    held = np.array([spot is not None for spot in found])
    of = [spot.get_feature() for spot in found if spot is not None]
    plate = np.array([feature.get_reconstruction_plate_id() for feature in of])
    since = np.array([min(feature.get_valid_time()[0], 5000.0) for feature in of])
    return lon[held], lat[held], plate, since


def long_ago(spots, folder, age):
    """Where the spots lay so many million years ago. Those whose crust was not there yet lie nowhere."""
    lon, lat, plate, since = spots
    turns = pygplates.RotationModel(str(folder / "PALEOMAP_PlateModel.rot"))
    old = np.full((len(lon), 3), np.nan)
    for which in np.unique(plate):
        mine = (plate == which) & (since >= age)
        # A finite turn as a matrix, from where three ways go to.
        turn = turns.get_rotation(float(age), int(which), 0.0)
        axes = [(turn * pygplates.PointOnSphere(*way)).to_xyz() for way in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
        old[mine] = on_ball(lon[mine], lat[mine]) @ np.array(axes)
    return np.degrees(np.arctan2(old[:, 1], old[:, 0])), np.degrees(np.arcsin(np.clip(old[:, 2], -1, 1)))


def read_at(values, longitudes, latitudes, lon, lat):
    """What a grid of the model says at some places: evenly between those of its four cells round a place that are land."""
    across, up = (longitudes[1] - longitudes[0]), (latitudes[1] - latitudes[0])
    x, y = (lon - longitudes[0]) % 360 / across, np.clip((lat - latitudes[0]) / up, 0, len(latitudes) - 1.001)
    known = np.isfinite(x)
    x, y = np.where(known, x, 0), np.where(known, y, 0)
    left, low = np.floor(x).astype(int), np.floor(y).astype(int)
    total, weights = np.zeros(len(lon)), np.zeros(len(lon))
    for right in (0, 1):
        for high in (0, 1):
            here = values[(left + right) % len(longitudes), low + high]
            weight = np.abs(1 - right - (x - left)) * np.abs(1 - high - (y - low)) * np.isfinite(here)
            total += weight * np.nan_to_num(here)
            weights += weight
    return np.where(known & (weights >= 0.5), total / np.maximum(weights, 1e-9), np.nan)


def on_ground_of_today(folder, plates, mends, spots, age):
    fields, longitudes, latitudes = of_model(folder, age)
    lon, lat = long_ago(spots, plates, age)
    cells = {}
    for name, values in fields.items():
        # The mend goes from the south to the north here, as the model does.
        by = np.interp(latitudes, middles()[0][::-1], mends[name][::-1])
        mended = values * by if name == "rain" else values + by
        cells[name] = on_cells(read_at(mended, longitudes, latitudes, lon, lat), spots[0], spots[1])[0]
    cells["coldest"] = np.minimum(cells["coldest"], cells["warmest"])
    return {"date": -age * 1_000_000, **{name: rounded(cells[name], name) for name in FIELDS}}


def main(model_folder, today_folder, plates_folder, out):
    model, plates = Path(model_folder), Path(plates_folder)
    today = of_today(Path(today_folder))
    mends = mend(today, model)
    spots = spots_on_plates(plates)
    with ProcessPoolExecutor() as many:
        maps = list(many.map(partial(on_ground_of_today, model, plates, mends, spots), AGES))
    maps.append({"date": 1950, **{name: rounded(today[name][0], name) for name in FIELDS}})
    recipes = [
        *SOURCES,
        {
            "climate": "block:cosmos/earth",
            "maps": maps,
            "evidence": [{"source": "block:cosmos/pohl-2022", "sure": "worked out"},
                         {"source": "block:cosmos/kocsis-scotese-2023", "sure": "worked out", "facts": ["maps"]},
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
        "credit": "Climates of the past from the model of Pohl and others (2022), mended by latitude, carried to the land of today and made coarser. CC BY 4.0.",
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
