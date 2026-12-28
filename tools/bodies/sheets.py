"""
Lays an even map of a whole globe out in sheets: the six faces of a cube, at every level up to the finest, in the two
files a sheet that the contract tells of, where it speaks of pictures.

An even map goes from 180 degrees west to 180 degrees east, and its first row lies at the north pole.
"""

import hashlib

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

# As the contract has them, for tiles, grids and pictures.
TILE = 256
GUTTER = 4
LEVEL = 128
ALL_LAND = 255
NONE_NEAR = 255
FACES = [
    # middle, right, up
    ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
    ((0, 1, 0), (-1, 0, 0), (0, 0, 1)),
    ((-1, 0, 0), (0, -1, 0), (0, 0, 1)),
    ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
    ((0, 0, 1), (0, 1, 0), (-1, 0, 0)),
    ((0, 0, -1), (0, 1, 0), (1, 0, 0)),
]


def directions(face, across, round_it):
    """The way from the middle of the globe to each pixel of a face with so many pixels, and so many more round it."""
    middle, right, up = (np.array(way, np.float64) for way in FACES[face])
    at = (np.arange(across + 2 * round_it) + 0.5 - round_it) / across
    share = np.tan((at - 0.5) * np.pi / 2)
    # The rows run from the top down.
    ways = middle + share[None, :, None] * right + share[::-1, None, None] * up
    return ways / np.linalg.norm(ways, axis=2, keepdims=True)


def even_places(ways, shape):
    """Where a way meets an even map, in its rows and columns."""
    rows, columns = shape
    north = np.arcsin(np.clip(ways[..., 2], -1, 1))
    east = np.arctan2(ways[..., 1], ways[..., 0])
    return (0.5 - north / np.pi) * rows - 0.5, (east / (2 * np.pi) + 0.5) * columns - 0.5


def read_at(even, ways):
    """What an even map holds on each of the ways."""
    # A few columns from the other side stand at each end, so that nothing breaks where the map closes.
    more = 4
    wide = np.concatenate([even[:, -more:], even, even[:, :more]], axis=1)
    row, column = even_places(ways, even.shape[:2])
    places = np.stack([np.clip(row, 0, even.shape[0] - 1), column + more])
    if even.ndim == 2:
        return map_coordinates(wide, places, order=1, mode="nearest")
    return np.stack([map_coordinates(wide[..., part], places, order=1, mode="nearest") for part in range(3)], axis=-1)


def halved(grid):
    """Half as many pixels each way: each is the mean of four."""
    return (grid[0::2, 0::2] + grid[1::2, 0::2] + grid[0::2, 1::2] + grid[1::2, 1::2]) / 4


def on_screen(light):
    """From an amount of light to the number that a screen takes for it, as the standard sRGB has it."""
    light = np.clip(light, 0, 1)
    return np.where(light <= 0.0031308, 12.92 * light, 1.055 * light ** (1 / 2.4) - 0.055)


def number_of_slope(slope):
    root = np.sqrt(np.minimum(1, np.abs(slope)))
    return LEVEL + np.round(127 * np.where(slope < 0, -root, root))


def slopes_on(face, heights, radius, across, round_it):
    """How many metres the ground rises for each metre to the right on a face, and for each metre up."""
    ways = directions(face, across, round_it + 1)
    high = read_at(heights, ways)
    places = ways * radius
    right = np.linalg.norm(places[1:-1, 2:] - places[1:-1, :-2], axis=2)
    up = np.linalg.norm(places[:-2, 1:-1] - places[2:, 1:-1], axis=2)
    return np.stack([(high[1:-1, 2:] - high[1:-1, :-2]) / right, (high[:-2, 1:-1] - high[2:, 1:-1]) / up], axis=-1)


def written(path, numbers):
    """Writes a file of a sheet, and gives its hash."""
    Image.fromarray(numbers.astype(np.uint8), "RGBA").save(path, compress_level=6)
    return hashlib.sha256(path.read_bytes()).hexdigest()[:32]


def trimmed(grid, off):
    return grid[off : len(grid) - off, off : grid.shape[1] - off]


def lay_out(folder, colour, heights, radius, finest):
    """
    Writes all sheets of a globe into a folder, one for each face and level, and gives what a recipe says of them.
    `colour` is an even map of the light that the ground throws back, and `heights` one in metres, or nothing.
    """
    folder.mkdir(parents=True, exist_ok=True)
    sheets = []
    for face in range(6):
        across = TILE << finest
        shown = read_at(colour, directions(face, across, GUTTER << finest)).astype(np.float32)
        lean = None
        if heights is not None:
            lean = slopes_on(face, heights, radius, across // 2, (GUTTER << finest) // 2).astype(np.float32)
        for level in range(finest, -1, -1):
            tiles = 1 << level
            # What lies round a face is as wide on every level in pixels, so all that is over goes.
            over = (GUTTER << level) - GUTTER
            own = np.full((tiles * TILE + 2 * GUTTER,) * 2 + (4,), ALL_LAND, np.uint8)
            own[..., :3] = np.round(255 * on_screen(trimmed(shown, over)))
            ground = np.full((tiles * TILE // 2 + GUTTER,) * 2 + (4,), NONE_NEAR, np.uint8)
            ground[..., :2] = LEVEL if lean is None else number_of_slope(trimmed(lean, over // 2))
            sheet = {"face": face, "level": level, "x": 0, "y": 0, "across": tiles, "up": tiles}
            for what, numbers in (("colour", own), ("ground", ground)):
                path = folder / f"{level}-{face}-{what}.png"
                sheet[what] = f"{folder.name}/{path.name}"
                sheet[f"{what} hash"] = written(path, numbers)
            sheets.append(sheet)
            shown = halved(shown)
            lean = None if lean is None else halved(lean)
    return sorted(sheets, key=lambda sheet: (sheet["level"], sheet["face"]))


def as_yaml(sheets):
    """The sheets as a recipe lists them, in the style that the check of the repository asks for."""
    lines = []
    for sheet in sheets:
        lines += ["    - {", *(f"        {word}: {value}," for word, value in sheet.items()), "      }"]
    return "\n".join(lines)
