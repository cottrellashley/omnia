"""The flat plane of one piece of ground: metres toward east and north of its middle, with true lengths from there."""

import numpy as np
import shapely
from scipy import ndimage

# The ball that maps are measured on, a little flat at its poles (WGS 84).
RADIUS = 6378137.0
FLATNESS = 1 / 298.257223563
SQUASH = FLATNESS * (2 - FLATNESS)


def _in_space(lon, lat):
    """A place on the ball, in metres from the middle of the ball."""
    lon, lat = np.radians(lon), np.radians(lat)
    across = RADIUS / np.sqrt(1 - SQUASH * np.sin(lat) ** 2)
    return np.stack(
        [
            across * np.cos(lat) * np.cos(lon),
            across * np.cos(lat) * np.sin(lon),
            across * (1 - SQUASH) * np.sin(lat),
        ],
        -1,
    )


class Plane:
    """The plane that touches the ground in one place. A way from its middle keeps its direction and its length."""

    def __init__(self, lon, lat):
        self.lon, self.lat = lon, lat
        east, north = np.radians(lon), np.radians(lat)
        self.middle = _in_space(lon, lat)
        self.axes = np.array(
            [
                [-np.sin(east), np.cos(east), 0],
                [-np.sin(north) * np.cos(east), -np.sin(north) * np.sin(east), np.cos(north)],
            ]
        )
        self.round = RADIUS * (1 - FLATNESS) / (1 - SQUASH * np.sin(north) ** 2)

    def of(self, places):
        """Longitudes and latitudes, in metres toward east and north."""
        away = _in_space(places[:, 0], places[:, 1]) - self.middle
        # A matrix multiply can round the last row differently and leave a closed ring open.
        flat = np.einsum("ij,kj->ik", away, self.axes)
        straight = np.linalg.norm(away, axis=1)
        along = 2 * self.round * np.arcsin(np.minimum(straight / (2 * self.round), 1))
        return flat * (along / np.maximum(np.linalg.norm(flat, axis=1), 1e-9))[:, None]

    def back(self, east, north):
        """The longitude and the latitude of a place on the plane."""
        a_degree = np.radians(1) * self.round
        lon, lat = self.lon, self.lat
        for _ in range(8):
            x, y = self.of(np.array([[lon, lat]]))[0]
            lon += (east - x) / (a_degree * np.cos(np.radians(lat)))
            lat += (north - y) / a_degree
        return float(lon), float(lat)

    def flatten(self, shapes):
        """Shapes of longitudes and latitudes, laid onto the plane."""
        return shapely.transform(shapes, self.of)


class Grid:
    """Values at even steps, its first row in the north. Each stands in the middle of its cell."""

    def __init__(self, values, step, west, north):
        self.values, self.step, self.west, self.north = values, step, west, north

    def at(self, east, north, smooth=True):
        """The values at some places. Between the middles of four cells they go over evenly."""
        column = (np.asarray(east) - self.west) / self.step - 0.5
        row = (self.north - np.asarray(north)) / self.step - 0.5
        if column.size == 0:
            return np.zeros(column.shape)
        # Only the cells round these places are looked at, because a grid can be as wide as a city.
        down, over = (cells_round(places, size) for places, size in zip((row, column), self.values.shape))
        return ndimage.map_coordinates(
            self.values[down, over].astype(np.float64),
            [row - down.start, column - over.start],
            order=1 if smooth else 0,
            mode="nearest",
        )


def cells_round(places, size):
    """The cells of a row of so many that some places lie between, and one more on each side."""
    first = int(np.clip(places.min() - 1, 0, size - 1))
    return slice(first, int(np.clip(places.max() + 3, first + 1, size)))


def chance(who, sort):
    """A number from 0 to 1 for each of some whole numbers. It looks like chance, and is the same in every run."""
    whole = 0xFFFFFFFFFFFFFFFF
    with np.errstate(over="ignore"):
        x = np.asarray(who).astype(np.uint64) * np.uint64(0x9E3779B97F4A7C15)
        x = x + np.uint64((int(sort) * 0xD1B54A32D192ED03) & whole)
        x ^= x >> np.uint64(31)
        x = x * np.uint64(0xBF58476D1CE4E5B9)
        x ^= x >> np.uint64(27)
        x = x * np.uint64(0x94D049BB133111EB)
        x ^= x >> np.uint64(31)
    return (x >> np.uint64(40)).astype(np.float64) / 2**24
