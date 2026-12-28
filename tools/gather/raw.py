"""
The raw files of a place: tables of shapes in the form of Overture Maps, and grids of numbers.

A city can have millions of shapes, so nobody holds them all. The tables lie open on the disk, and whoever works on a
square of the place reads only the rows that it needs.
"""

import numpy as np
import pyarrow
import pyarrow.compute as compute
import pyarrow.parquet as parquet
import shapely

from plane import Grid, Plane

# A patch wider than half a square is cut at the edges of the squares. All else belongs whole to the square of its middle.
WIDE = 0.5
# So far does a piece of a patch reach over the edge of its square, in metres, so that no seam opens there.
LAP = 0.4
# So many rows are looked at in one go.
SOME = 50_000


class Raw:
    """What was fetched for a place, laid onto the plane that touches the ground in the middle of its box."""

    def __init__(self, folder, place, across, scratch, side):
        self.folder, self.scratch = folder, scratch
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
        self.summer, self.kit = place["summer"], place["kit"]
        self.side = side
        self.count = int(np.ceil(across / side))
        self.tables, self.boxes, self.homes, self.grids = {}, {}, {}, {}

    def open(self, *names):
        """Lays the tables open, and finds where each of their shapes lies."""
        for name in names:
            path = self.scratch / f"{name}.arrow"
            boxes = []
            with parquet.ParquetFile(self.folder / f"{name}.parquet") as source:
                with pyarrow.ipc.new_file(str(path), source.schema_arrow) as target:
                    for batch in source.iter_batches(SOME):
                        target.write_batch(batch)
                        boxes.append(self._boxes_of(batch))
            self.tables[name] = pyarrow.ipc.open_file(pyarrow.memory_map(str(path))).read_all()
            self.boxes[name] = np.concatenate(boxes or [np.zeros((0, 4), np.float32)])
            self.homes[name] = self._homes_of(self.boxes[name])
        if {"building", "building_part"} <= self.tables.keys():
            # The parts of a building are worked on together with it.
            ids = self.tables["building"].column("id").combine_chunks()
            owner = compute.index_in(self.tables["building_part"].column("building_id"), value_set=ids)
            owner = owner.fill_null(-1).to_numpy()
            # The last one stands for a part whose building nobody has drawn.
            its = np.append(self.homes["building"], -1)[owner]
            self.homes["building_part"] = np.where(its >= 0, its, self.homes["building_part"])

    def _boxes_of(self, batch):
        """How far each shape reaches on the plane: to the west, the south, the east and the north."""
        if "bbox" in batch.schema.names:
            held = batch.column("bbox")
            sides = [held.field(side).to_numpy(zero_copy_only=False) for side in ("xmin", "ymin", "xmax", "ymax")]
            west, south, east, north = (side.astype(np.float64) for side in sides)
        else:
            shapes = shapely.from_wkb(batch.column("geometry").to_numpy(zero_copy_only=False))
            west, south, east, north = shapely.bounds(shapes).T
        ends = ((west, south), (east, south), (west, north), (east, north))
        flat = np.stack([self.plane.of(np.stack(end, 1)) for end in ends])
        # A line of latitude is bent on the plane, so a wide shape reaches a little further than its corners.
        wide = flat[..., 0].max(0) - flat[..., 0].min(0)
        bend = (wide**2 * abs(np.tan(np.radians(self.lat))) / (8 * self.plane.round))[:, None]
        return np.concatenate([flat.min(0) - bend, flat.max(0) + bend], 1).astype(np.float32)

    def _homes_of(self, boxes):
        """The number of the square that each shape belongs to, or -1 for one that does not come near the ground."""
        west, south, east, north = boxes.T
        is_near = np.hypot(np.clip(0, west, east), np.clip(0, south, north)) <= self.reach
        middle = np.stack([west + east, south + north]) / 2
        # A shape that reaches in from beyond the rim belongs to the square where the rim comes nearest to its middle.
        middle = middle * np.minimum(1, (self.reach - 1) / np.maximum(np.hypot(*middle), 1))
        column, row = np.floor(middle / self.side + self.count / 2).astype(int)
        return np.where(is_near, row * self.count + column, -1)

    def squares(self):
        """Every square that the round ground reaches into, from the south-west on."""
        for number in range(self.count * self.count):
            square = Square(self, number)
            if square.lies_on(self.circle()):
                yield square

    def circle(self):
        """The line round the ground."""
        return shapely.Point(0, 0).buffer(self.reach, quad_segs=180)

    def grid(self, name):
        if name not in self.grids:
            values = np.load(self.folder / f"{name}.npz")["a"]
            self.grids[name] = Grid(values, round(self.width / values.shape[1]), self.west, self.north)
        return self.grids[name]

    def near(self, name, box, *columns):
        """All shapes that reach into a box, each of them whole."""
        return self.shapes(name, np.flatnonzero(self.reaches(name, box)), *columns)

    def table(self, name, *columns):
        """All shapes that come near the ground, what the table says of them, and the square that each belongs to."""
        rows = np.flatnonzero(self.homes[name] >= 0)
        shapes, held = self.shapes(name, rows, *columns)
        held["home"] = self.homes[name][rows]
        is_near = shapely.intersects(shapes, self.circle())
        return shapes[is_near], {name: column[is_near] for name, column in held.items()}

    def reaches(self, name, box):
        """Whether each shape of a table reaches into a box."""
        west, south, east, north = self.boxes[name].T
        return (west <= box[2]) & (east >= box[0]) & (south <= box[3]) & (north >= box[1])

    def column(self, name, column):
        """What a table says in one column of each shape that belongs to a square."""
        return self.tables[name].column(column).take(np.flatnonzero(self.homes[name] >= 0)).to_pylist()

    def shapes(self, name, rows, *columns):
        """The shapes of some rows on the plane, and what the table says of them."""
        table = self.tables[name].select([*columns, "geometry"]).take(rows)
        shapes = self.plane.flatten(shapely.from_wkb(table.column("geometry").to_numpy(zero_copy_only=False)))
        return shapes, {name: np.array([*table.column(name).to_pylist(), None], object)[:-1] for name in columns}


class Square:
    """A square of a place, with all that was fetched for it."""

    def __init__(self, raw, number):
        self.raw, self.number = raw, number
        row, column = divmod(number, raw.count)
        self.name = f"{row + 1:03d}-{column + 1:03d}"
        west, south = ((at - raw.count / 2) * raw.side for at in (column, row))
        self.box = (west, south, west + raw.side, south + raw.side)

    def lies_on(self, circle):
        return bool(shapely.intersects(shapely.box(*self.box), circle))

    def own(self, name, *columns):
        """The shapes that belong to the square, each of them whole."""
        rows = np.flatnonzero(self.raw.homes[name] == self.number)
        return self._on_the_ground(*self.raw.shapes(name, rows, *columns), rows)

    def patches(self, name, *columns):
        """What covers the square. A wide shape is cut at its edges, and any other belongs whole to one square."""
        west, south, east, north = self.raw.boxes[name].T
        is_wide = np.maximum(east - west, north - south) > WIDE * self.raw.side
        is_here = np.where(is_wide, self.raw.reaches(name, self.box), self.raw.homes[name] == self.number)
        rows = np.flatnonzero(is_here)
        shapes, held = self.raw.shapes(name, rows, *columns)
        shapes[is_wide[rows]] = cut(shapes[is_wide[rows]], self.box)
        return self._on_the_ground(shapes, held, rows)

    def _on_the_ground(self, shapes, held, rows):
        near = np.flatnonzero(shapely.intersects(shapes, self.raw.circle()))
        return shapes[near], {name: column[near] for name, column in held.items()} | {"row": rows[near]}


def cut(shapes, box):
    """What of some shapes lies in a box, and a little over its edges."""
    west, south, east, north = box
    return shapely.intersection(
        shapely.make_valid(shapes), shapely.box(west - LAP, south - LAP, east + LAP, north + LAP)
    )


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
