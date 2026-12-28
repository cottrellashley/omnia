"""The raw files of a place: tables of shapes in the form of Overture Maps, and grids of numbers."""

import numpy as np
import pyarrow.parquet as parquet
import shapely

from plane import Grid, Plane


class Raw:
    """What was fetched for a place, laid onto the plane that touches the ground in the middle of its box."""

    def __init__(self, folder, place, across):
        self.folder = folder
        west, east, south, north = (place[side] for side in "wesn")
        around = Plane(place["lon"], place["lat"])
        middle = ((west + east) / 2, (south + north) / 2)
        self.lon, self.lat = around.back(*middle)
        self.plane = Plane(self.lon, self.lat)
        self.width = east - west
        self.west, self.north = west - middle[0], north - middle[1]
        self.across = across
        # A little less than the whole, so that no place falls outside of the ground when it is rounded.
        self.reach = across / 2 - 0.5
        if min(self.width, north - south) < across:
            raise SystemExit(f"The box is {self.width} m by {north - south} m, so no ground of {across} m fits in it.")

    def table(self, name, *columns):
        """The shapes of a table that come near the ground, and its columns beside them."""
        table = parquet.read_table(self.folder / f"{name}.parquet", columns=[*columns, "geometry"])
        shapes = self.plane.flatten(shapely.from_wkb(table.column("geometry").to_numpy(zero_copy_only=False)))
        near = np.flatnonzero(shapely.intersects(shapes, self.circle()))
        table = table.take(near)
        return shapes[near], {name: np.array([*table.column(name).to_pylist(), None], object)[:-1] for name in columns}

    def circle(self):
        """The line round the ground."""
        return shapely.Point(0, 0).buffer(self.reach, quad_segs=180)

    def grid(self, name):
        values = np.load(self.folder / f"{name}.npz")["a"]
        return Grid(values, round(self.width / values.shape[1]), self.west, self.north)


def outlines(buildings):
    """The outlines of buildings as they stand in a recipe, for whatever has to find room between them."""
    if not buildings:
        return np.array([], dtype=object)
    lengths = [len(building["outline"]) + 1 for building in buildings]
    xy = np.concatenate([np.array([*building["outline"], building["outline"][0]]) for building in buildings])
    return shapely.polygons(shapely.linearrings(xy, indices=np.repeat(np.arange(len(lengths)), lengths)))


def polygons(shapes):
    """The single polygons that some shapes consist of, and the number of the shape that each belongs to."""
    parts, whose = shapely.get_parts(shapely.make_valid(shapes), return_index=True)
    parts, inner = shapely.get_parts(parts, return_index=True)
    is_flat = shapely.get_type_id(parts) == shapely.GeometryType.POLYGON
    return parts[is_flat], whose[inner][is_flat]


def corners(ring, digits):
    """The corners of a closed line, each once."""
    return np.round(shapely.get_coordinates(ring)[:-1], digits).tolist()


def numbers(column):
    """A column of numbers, in which NaN stands for those that nobody has given."""
    return np.array([np.nan if value is None else value for value in column], float)


def words(column):
    return np.array([value or "" for value in column], str)
