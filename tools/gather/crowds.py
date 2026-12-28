"""What stands and moves in a town in great numbers: trees, each at its own place, and what a line lays out by rule."""

import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

from plane import Grid, chance
from raw import polygons, words

# How high the crowns are from and up to, and how far from its top such a crown has no other. All in metres.
CROWNS = ((3, 6, 2), (6, 10, 3), (10, 16, 4), (16, 60, 5))
# A tree of the map that stands nearer than this to a crown of the grid is that crown.
SAME_TREE = 3.2
# A tree that seems to stand on a carriageway, but no further from its kerb than this, grows beside it.
BY_THE_KERB = 2.0


class Town:
    """What the crowds of a town have to find room between: its roofs, its open water and its carriageways."""

    def __init__(self, raw, buildings, layers):
        self.raw, self.buildings = raw, buildings
        held = {layer["name"]: layer["shapes"] for layer in layers}
        piers = shapely.union_all(covered(held.get("piers", [])))
        self.wet = shapely.difference(shapely.union_all(covered(held.get("water", []) + held.get("pools", []))), piers)
        # The decks that are wide enough for cars. The others carry paths.
        decks = [shape for shape in held.get("bridges", []) if shape.get("width", 0) > 6]
        self.roads = shapely.union_all(covered(held.get("carriageways", []) + decks))
        shapely.prepare([self.wet, self.roads])

    def roofs(self, grid):
        """The cells of a grid that lie under a roof."""
        buildings = sorted(self.buildings, key=lambda one: -shapely.Polygon(one["outline"]).area)
        return drawn(grid, ((one["outline"], one.get("yards", [])) for one in buildings))

    def waters(self, grid):
        """The cells of a grid that lie on open water."""
        pieces = sorted(polygons([self.wet])[0], key=lambda piece: -piece.area)
        return drawn(grid, ((piece.exterior.coords, [hole.coords for hole in piece.interiors]) for piece in pieces))


def covered(shapes):
    """What the shapes of a layer cover, as polygons."""
    patches = [shapely.Polygon(shape["outline"]) for shape in shapes if "outline" in shape]
    ways = [shape for shape in shapes if "along" in shape]
    lines = [shapely.LineString(shape["along"]) for shape in ways]
    ways = shapely.buffer(lines, [shape["width"] / 2 for shape in ways], cap_style="flat")
    return shapely.make_valid(np.array([*patches, *ways], dtype=object))


def drawn(grid, patches):
    """The cells of a grid that lie in some patches, each told by its outline and by the holes in it."""
    down, over = grid.values.shape
    image = Image.new("L", (over, down))
    draw = ImageDraw.Draw(image)
    for outline, holes in patches:
        for ring, fill in [(outline, 1), *((hole, 0) for hole in holes)]:
            xy = np.asarray(ring, float)
            at = np.stack([xy[:, 0] - grid.west, grid.north - xy[:, 1]], 1) / grid.step - 0.5
            draw.polygon(at.ravel().tolist(), fill=fill)
    return np.asarray(image) > 0


def trees(town):
    """Every crown that the grid of crown heights shows, and the trees of the map that are not among them."""
    raw = town.raw
    shapes, held = raw.table("land", "class")
    known = shapely.get_coordinates(shapes[(words(held["class"]) == "tree") & (shapely.get_dimensions(shapes) == 0)])
    places, high = known, 5 + 4 * chance(marks(known), 1)
    bare = None
    if (raw.folder / "chm.npz").exists():
        grid = raw.grid("chm")
        roofs, waters = town.roofs(grid), town.waters(grid)
        bare = Grid(roofs | waters, grid.step, grid.west, grid.north)
        shown, its_height = tops(grid, ndimage.binary_dilation(roofs) | waters)
        # The tops of the grid lie at whole steps. Trees do not.
        who = marks(shown)
        shown = shown + 0.8 * grid.step * (np.stack([chance(who, 2), chance(who, 3)], 1) - 0.5)
        is_new = nearest(shown, known) > SAME_TREE
        places, high = np.concatenate([shown, known[is_new]]), np.concatenate([its_height, high[is_new]])
    places, stays = beside(town.roads, places)
    stays &= np.hypot(*places.T) < raw.reach
    if bare is not None:
        stays &= bare.at(*places.T, smooth=False) == 0
    places, high = places[stays], high[stays]
    wide, high = widths(places, high)
    order = by_neighbourhood(places)
    stand = np.round(np.column_stack([places, high, wide])[order], 1).tolist()
    return {"name": "trees", "look": "broadleaf", "material": "wood", "groups": [{"stand": stand}]}


def tops(grid, bare):
    """The places of the tops of all crowns in a grid, and their heights. Nothing grows on its bare cells."""
    high = np.where(bare, 0, grid.values).astype(np.float32)
    even = ndimage.gaussian_filter(high, 0.8 / grid.step)
    # The top is higher than all that lies within a reach, and the reach grows with its height.
    row, column = np.nonzero((high >= CROWNS[0][0]) & (even == ndimage.maximum_filter(even, 3)))
    height = high[row, column]
    # On a level crown many cells are the highest. Chance picks one of them.
    even[row, column] += 0.001 * (1 + chance(row * high.shape[1] + column, 4)).astype(np.float32)
    own = even[row, column]
    is_top = np.zeros(len(row), bool)
    for least, most, reach in CROWNS:
        cells = int(reach / grid.step)
        among = np.flatnonzero((height >= least) & (height < most))
        for down, over in np.argwhere(np.hypot(*np.mgrid[-cells : cells + 1, -cells : cells + 1]) <= cells) - cells:
            r = np.clip(row[among] + down, 0, high.shape[0] - 1)
            c = np.clip(column[among] + over, 0, high.shape[1] - 1)
            among = among[even[r, c] <= own[among]]
        is_top[among] = True
    row, column = row[is_top] + 0.5, column[is_top] + 0.5
    places = np.stack([grid.west + column * grid.step, grid.north - row * grid.step], 1)
    return places, height[is_top].astype(float)


def widths(places, high):
    """How wide each crown is, and how high its tree. A crown grows no further than to the stem of its neighbour."""
    half = np.clip(0.3 * high + 0.75, 1.4, 7) * (0.85 + 0.3 * chance(marks(places), 5))
    if len(places) > 1:
        gap = cKDTree(places).query(places, k=2)[0][:, 1]
        half = np.minimum(half, np.maximum(0.92 * gap, 1.5))
    return 2 * half, np.maximum(high, 1.5 * half)


def beside(roads, places):
    """Moves what stands just inside a carriageway to its kerb. Answers with the places, and with whether each is clear."""
    places = places.copy()
    inside = np.flatnonzero(shapely.contains_xy(roads, places))
    if not len(inside):
        return places, np.ones(len(places), bool)
    kerbs = pieces_of(shapely.boundary(roads))
    points = shapely.points(places[inside])
    near = kerbs[shapely.STRtree(kerbs).query_nearest(points, all_matches=False)[1]]
    kerb = shapely.get_coordinates(shapely.line_interpolate_point(near, shapely.line_locate_point(near, points)))
    away = kerb - places[inside]
    far = np.hypot(*away.T)
    places[inside] = kerb + 0.5 * away / np.maximum(far, 1e-6)[:, None]
    clear = np.ones(len(places), bool)
    clear[inside] = (far < BY_THE_KERB) & ~shapely.contains_xy(roads, places[inside])
    return places, clear


def pieces_of(lines):
    """The straight pieces that some lines consist of."""
    xy, whose = shapely.get_coordinates(shapely.get_parts(lines), return_index=True)
    starts = np.flatnonzero(whose[:-1] == whose[1:])
    return shapely.linestrings(np.stack([xy[starts], xy[starts + 1]], 1))


def nearest(places, others):
    """How far it is from each of the others to the nearest of some places."""
    return cKDTree(places).query(others)[0] if len(places) and len(others) else np.full(len(others), np.inf)


def by_neighbourhood(places, side=250):
    """An order in which what stands close together comes close together: by squares of the ground, from its north."""
    east, north = places.T
    return np.lexsort((east, -north, east // side, -(north // side)))


def marks(places):
    """A whole number for each place, so that what chance gives it does not hang on what else there is."""
    steps = np.round(np.asarray(places, float).reshape(-1, 2) * 10).astype(np.int64) + 2**20
    return steps[:, 0] * 2**21 + steps[:, 1]
