"""
Turns open maps of whole planets and moons into recipes. For each body it writes one file, and beside that a folder with
the sheets of its picture from above.

    python tools/bodies/bodies.py <folder with the raw maps> <folder of the recipes> [body ...]
    npm run fold -- <folder of the recipes>

`SOURCES` names each raw file, with the page that it comes from and what its makers ask for. The files themselves lie at
https://asc-pds-services.s3.us-west-2.amazonaws.com/ under `mosaic/`, and that of Jupiter at its page. It needs numpy,
scipy, rasterio and pillow.

Each map is given the colours that an eye would see: how much of the light the ground throws back, for red, green and blue.
The maps are stretched for study, each in its own way, so each body has a function of its own that turns it back. The light
and shade of hills is taken off where heights are known, because the engine lights those hills itself.
"""

import argparse
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from scipy.ndimage import gaussian_filter, map_coordinates

from sheets import as_yaml, lay_out, on_screen


def as_light(shown):
    """From the number that a screen takes, from 0 to 1, to an amount of light. The way back from `on_screen`."""
    return np.where(shown <= 0.04045, shown / 12.92, ((np.maximum(shown, 0) + 0.055) / 1.055) ** 2.4)


def even_map(path, across):
    """A map of a whole globe with so many columns, from 180 degrees west on, and where it holds anything."""
    with rasterio.open(path) as raw:
        size = (across // 2, across)
        grid = raw.read(out_shape=(raw.count, *size), resampling=Resampling.average, masked=True)
        about = raw.crs.to_dict()
        # Some maps count from their left edge on, and not from their middle.
        middle = about.get("lon_0", 0) + np.degrees((raw.bounds.left + raw.bounds.right) / 2 / about.get("R", 1))
    known = ~np.ma.getmaskarray(grid).any(axis=0)
    even = np.ma.filled(grid, 0).astype(np.float32)
    turned = int(round(middle / 360 * across)) % across
    even, known = np.roll(even, turned, axis=2), np.roll(known, turned, axis=1)
    return (even[0] if len(even) == 1 else np.moveaxis(even, 0, -1)), known


def filled(even, known, wide=6, soft=0):
    """
    Fills in what a map does not hold: from its nearest pixels, and further in from ever wider surroundings. The map goes over
    into that within `soft` pixels.
    """
    share = known.astype(np.float32)
    if soft:
        share *= step(0.55, 0.95, blurred(share, soft))
    left = even * (share if even.ndim == 2 else share[..., None])
    while (share < 0.999).any() and wide < known.shape[1]:
        around = blurred(share, wide)
        near = blurred(left, wide)
        level = near / np.maximum(around, 1e-6)[(..., *([None] * (even.ndim - 2)))]
        take = np.clip(around * 4, 0, 1) * (1 - share)
        left += level * (take if even.ndim == 2 else take[..., None])
        share += take
        wide *= 2
    return left / np.maximum(share, 1e-6)[(..., *([None] * (even.ndim - 2)))]


def blurred(even, wide):
    """An even map, softened over so many pixels. It goes round the globe, and ends at the poles."""
    sizes = (wide, wide, 0)[: even.ndim]
    step = max(1, int(wide // 4))
    if step == 1:
        return gaussian_filter(even, sizes, mode=("nearest", "wrap", "nearest")[: even.ndim], truncate=3)
    # What is softened widely needs few pixels.
    rows, columns = even.shape[0] // step * step, even.shape[1] // step * step
    small = even[:rows, :columns].reshape(rows // step, step, columns // step, step, -1).mean(axis=(1, 3))
    small = gaussian_filter(small, (wide / step, wide / step, 0), mode=("nearest", "wrap", "nearest"), truncate=3)
    at = lambda many, of: np.clip((np.arange(many) + 0.5) / step - 0.5, 0, of - 1)
    row, column = at(even.shape[0], small.shape[0]), at(even.shape[1], small.shape[1])
    r0, c0 = row.astype(int), column.astype(int)
    r1, c1 = np.minimum(r0 + 1, small.shape[0] - 1), np.minimum(c0 + 1, small.shape[1] - 1)
    r, c = (row - r0)[:, None, None], (column - c0)[None, :, None]
    top = small[r0][:, c0] * (1 - c) + small[r0][:, c1] * c
    low = small[r1][:, c0] * (1 - c) + small[r1][:, c1] * c
    return (top * (1 - r) + low * r).reshape(even.shape).astype(np.float32)


def north_of(even):
    """How far north each row lies, in degrees, as a column beside the map."""
    rows = even.shape[0]
    north = 90 - (np.arange(rows) + 0.5) * 180 / rows
    return north.astype(np.float32).reshape(-1, *([1] * (even.ndim - 1)))


def without_slant(even):
    """Near the poles an even map has many more columns than the ground has room for, so each row is softened there."""
    out = even.copy()
    columns = even.shape[1]
    for row, north in enumerate(north_of(even).ravel()):
        wide = min(columns // 2, int(round(1 / max(np.cos(np.radians(north)), 1e-4))))
        if wide < 2:
            continue
        line = np.concatenate([even[row, -wide:], even[row], even[row, :wide]]).astype(np.float64)
        sums = np.concatenate([np.zeros_like(line[:1]), np.cumsum(line, axis=0)])
        first = np.arange(columns) + wide - wide // 2
        out[row] = (sums[first + wide] - sums[first]) / wide
    return out


def step(low, high, value):
    share = np.clip((value - low) / (high - low), 0, 1)
    return share * share * (3 - 2 * share)


def turned_to(even, pairs):
    """The colours of a map, from 0 to 1, by the one matrix that turns three of them into what they are in nature."""
    given, wanted = (as_light(np.array(side, np.float64) / 255) for side in zip(*pairs))
    matrix = np.linalg.solve(given, wanted)
    return np.maximum(as_light_of(even) @ matrix.astype(np.float32), 0)


def as_light_of(even):
    return as_light(even / 255).astype(np.float32)


def shading(heights, radius):
    """How fast the ground rises to the north and to the east, in metres for each metre."""
    rows, columns = heights.shape
    each = np.pi * radius / rows
    north = np.zeros_like(heights)
    north[1:-1] = (heights[:-2] - heights[2:]) / (2 * each)
    wide = 2 * each * np.maximum(np.cos(np.radians(north_of(heights))), 0.01)
    return north, (np.roll(heights, -1, 1) - np.roll(heights, 1, 1)) / wide


def without_hills(even, heights, radius):
    """
    Takes the light and shade of its hills off a map whose Sun stood over the equator, as far as the heights tell of them.
    How strong they are is found band by band, because it grows toward the poles.
    """
    lean, _ = shading(heights, radius)
    slant = np.tan(np.radians(np.clip(north_of(even), -80, 80)))
    lit = np.log(np.clip(1 + slant * lean, 0.25, 4))
    seen = np.log(np.maximum(even, 1))
    one = even.shape[1] / 360
    lit, rest = lit - blurred(lit, one), seen - blurred(seen, one)
    band = max(1, int(4 * one))
    strong = np.array([
        (lit[at : at + band] * rest[at : at + band]).sum() / max((lit[at : at + band] ** 2).sum(), 1e-6)
        for at in range(0, even.shape[0], band)
    ])
    rows = (np.arange(even.shape[0]) + 0.5) / band - 0.5
    strong = np.clip(np.interp(rows, np.arange(len(strong)), strong), 0, 2)
    return even * np.exp(-strong[:, None] * lit)


def without_stripes(even, wide=2.6, long=9):
    """Takes off the stripes from north to south that the ways of a spacecraft have left. Nothing on a body is so straight."""
    one = even.shape[1] / 360
    rest = even - gaussian_filter(even, (0, wide * one), mode="wrap", truncate=3)
    rest = np.clip(rest, -6, 6)
    stripes = gaussian_filter(rest, (long * one, 0.12 * one), mode=("nearest", "wrap"), truncate=2.5)
    return even - stripes * step(62, 45, np.abs(north_of(even)))


def as_high_ground(even, least, share):
    """Bright high ground lies at every latitude. Where a whole row of it is brighter or darker, the light was, not the ground."""
    high = np.where(even[:, ::4] > least, even[:, ::4], np.nan)
    rows = np.nanmedian(high, axis=1)
    rows = gaussian_filter(np.where(np.isfinite(rows), rows, np.nanmedian(rows)), 2 * even.shape[1] / 360, mode="nearest")
    right = np.nanmedian(high)
    return even * (1 + share * (right / rows - 1))[:, None].astype(np.float32)


def moon(raw, across):
    """
    Clementine saw the Moon with the Sun high, but not near the poles. So the light and shade of the hills is taken off its
    pictures by the heights, and where nothing but shadow is left, only what is broad is kept.
    """
    radius = 1.7374e6
    heights, _ = even_map(raw / "Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub", across)
    heights *= 0.5
    even, known = even_map(raw / "Lunar_Clementine_UVVIS_750nm_Global_Mosaic_118m_v2.1.tif", across)
    even = without_stripes(without_hills(filled(even, known & (even > 4)), heights, radius))
    one = across / 360
    north = north_of(even)
    even = as_high_ground(even, 41, 0.9)
    broad = blurred(np.minimum(even, 90), 1.4 * one)
    keeps = 1 - 0.97 * step(56, 74, np.abs(north))
    ring = [broad[(side * north[:, 0] > 66) & (side * north[:, 0] < 72)].mean() for side in (1, -1)]
    pole = np.where(north > 0, *ring)
    level = broad + (pole - broad) * step(70, 80, np.abs(north)) + keeps * (even - broad)
    bright = 0.02 + 0.0048 * np.clip(level, 0, 130)
    # The seas are a little bluer than the high ground.
    old = step(18, 40, blurred(level, 0.3 * one))[..., None]
    tint = np.array([1.0, 0.985, 0.955]) * (1 - old) + np.array([1.03, 0.995, 0.93]) * old
    return (bright[..., None] * tint).astype(np.float32), heights, radius


def mercury(raw, across):
    """MESSENGER's three colours are stretched so far that rocks can be told apart. To an eye the planet is nearly grey."""
    radius = 2.4394e6
    heights, _ = even_map(raw / "Mercury_Messenger_USGS_DEM_Global_665m_v2.tif", across)
    heights *= 0.5
    even, known = even_map(raw / "Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif", across)
    even = filled(even, known)
    grey = without_hills(even.mean(axis=2), heights, radius)
    north = np.abs(north_of(grey))
    one = across / 360
    broad = blurred(grey, 1.2 * one)
    level = broad + (1 - 0.8 * step(66, 82, north)) * (grey - broad)
    hue = blurred(even, 0.5 * one) / np.maximum(blurred(grey, 0.5 * one), 8)[..., None]
    hue = 1 + 0.16 * (np.clip(hue, 0.5, 1.7) - 1)
    bright = 0.066 + 0.22 * as_light(np.clip(level, 0, 255) / 255) ** 0.8
    tint = np.array([1.06, 0.985, 0.88])
    return (bright[..., None] * hue * tint).astype(np.float32), heights, radius


def mars(raw, across):
    """The mosaic of the Viking orbiters is stretched toward violet. Dust, dark rock and frost say how to turn it back."""
    heights, _ = even_map(raw / "Mars_MGS_MOLA_DEM_mosaic_global_463m.tif", across)
    even, known = even_map(raw / "Mars_Viking_ClrMosaic_global_925m.tif", across)
    even = filled(even, known)
    pairs = [
        ((196, 106, 62), (208, 139, 90)),
        ((46, 50, 86), (100, 76, 61)),
        ((236, 214, 224), (232, 226, 218)),
    ]
    return turned_to(even, pairs) * 1.2, heights, 3.3895e6


def jupiter(raw, across):
    """
    The map that Cassini made as it went by in December 2000. Its frame and its writing are cut off. It counts longitude
    westward from 180 on the left, so its middle is 0. Its white is a little blue, so the bright belts say what cream is.
    """
    with rasterio.open(raw / "jupiter_from_cassini.tif") as whole:
        even = np.moveaxis(whole.read((1, 2, 3)), 0, -1)[399:2197, 202:3800].astype(np.float32)
    rows, columns = even.shape[:2]
    # Cassini did not see the poles. What it saw last goes on to them.
    north = 90 - (np.arange(rows) + 0.5) * 180 / rows
    for side in (1, -1):
        edge = np.where(side * north > 81)[0]
        last = np.where(side * north <= 81)[0]
        line = even[last[0] if side > 0 else last[-1]].mean(axis=0)
        share = step(76, 82, side * north)[:, None, None]
        even = even * (1 - share) + line * share
    natural = as_light_of(even)
    level = natural.mean(axis=2, keepdims=True)
    hue = natural / np.maximum(level, 1e-4)
    # Blue is nearly gone from what an eye sees there, and the brown stays as strong as it is.
    blue = np.clip(hue[..., 2:] - hue[..., :1], 0, 1)
    hue = hue + blue * np.array([0.46, 0.02, -0.48], np.float32)
    green = np.clip(hue[..., 1:2] - (hue[..., :1] + hue[..., 2:]) / 2, 0, 1)
    hue = 1 + 0.86 * (hue - green * np.array([-0.5, 1, 0], np.float32) - 1)
    natural = level * hue * np.array([1.08, 0.98, 0.82], np.float32)
    grown = np.stack([at.ravel() for at in np.meshgrid((np.arange(across // 2) + 0.5) * rows / (across // 2) - 0.5, (np.arange(across) + 0.5) * columns / across - 0.5, indexing="ij")])
    wide = np.concatenate([natural[:, -4:], natural, natural[:, :4]], axis=1)
    grown[1] += 4
    out = np.stack([map_coordinates(wide[..., part], grown, order=1, mode="nearest").reshape(across // 2, across) for part in range(3)], axis=-1)
    return (out / 1.65).astype(np.float32), None, 6.9911e7


def ramp(level, stops):
    """A colour for each number of a map, between those that some numbers have. The colours are given as a screen has them."""
    at, colours = zip(*stops)
    light = as_light(np.array(colours, np.float64) / 255)
    return np.stack([np.interp(level, at, light[:, part]) for part in range(3)], axis=-1).astype(np.float32)


def evened(even, wide, share):
    """Takes off a share of what differs only broadly, because the pictures of a mosaic were not all lit alike."""
    broad = blurred(even, wide)
    return even * (np.median(even) / np.maximum(broad, 1)) ** share


def io(raw, across):
    """To an eye the colours of Io are the same as on the map of Galileo, but far paler, says the page of the map."""
    even, known = even_map(raw / "Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif", across)
    natural = as_light_of(filled(even, known))
    level = natural.mean(axis=2, keepdims=True)
    hue = 1 + 0.6 * (natural / np.maximum(level, 1e-4) - 1)
    # What is olive on the map is sulphur, and yellow to an eye.
    hue[..., 1] = np.minimum(hue[..., 1], 0.8 * hue[..., 0] + 0.02)
    bright = 0.5 * (level / np.median(level)) ** 0.72
    tint = np.array([1.13, 1.0, 0.8], np.float32)
    return (np.clip(bright, 0, 1.1) * hue * tint / 1.65).astype(np.float32), None, 1.82146e6


def europa(raw, across):
    """Pale ice, with long cracks that are the browner the darker they are."""
    even, known = even_map(raw / "Europa_Voyager_GalileoSSI_global_mosaic_500m.tif", across)
    one = across / 360
    even = evened(filled(even, known & (even > 8), 3 * one, 1.2 * one), 30 * one, 0.35)
    stops = [(40, (92, 64, 46)), (95, (163, 129, 99)), (135, (206, 187, 161)), (160, (226, 214, 195)), (215, (246, 242, 232))]
    return ramp(even, stops) / 1.65, None, 1.56209e6


def ganymede(raw, across):
    """Dark old ground, brown with dust, and bright young ice in long bands. The colours of the mosaic change from piece to piece."""
    even, known = even_map(raw / "Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif", across)
    one = across / 360
    grey = filled(even.mean(axis=2), known & (even.min(axis=2) > 26), 3 * one, 1.2 * one)
    grey = evened(grey, 35 * one, 0.35)
    stops = [(35, (58, 50, 42)), (80, (114, 101, 86)), (115, (158, 146, 130)), (150, (196, 189, 178)), (230, (246, 244, 240))]
    return ramp(grey, stops) / 1.65, None, 2.632345e6


def callisto(raw, across):
    """The darkest of the four: old ground full of craters, and ice that is bright where something has struck."""
    even, known = even_map(raw / "Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif", across)
    one = across / 360
    even = evened(filled(even, known & (even > 10), 3 * one, 1.2 * one), 25 * one, 0.6)
    stops = [(20, (44, 37, 31)), (45, (84, 73, 62)), (65, (118, 105, 91)), (110, (176, 165, 150)), (220, (242, 238, 230))]
    return ramp(even, stops) / 1.65, None, 2.4093e6


def triton(raw, across):
    """
    Voyager 2 saw the south of Triton, pale with frost of nitrogen and a little pink. Nobody has seen the rest, and there the
    map goes on in one even tone. Triton goes round backward, so in the recipe of its world it stands on its head.
    """
    even, known = even_map(raw / "Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif", across)
    one = across / 360
    # Where nobody has seen it, the tone is that of what lies beside it, and further in that of the whole rim.
    natural = as_light_of(filled(even, known, 6 * one, 3 * one))
    level = natural.mean(axis=2)
    hue = blurred(natural / np.maximum(level, 1e-4)[..., None], 0.6 * one)
    green = np.clip(hue[..., 1] - 1, 0, 1)[..., None]
    hue = 1 + 0.16 * (hue - green * np.array([-0.5, 1, -0.5], np.float32) - 1)
    bright = 0.55 * (level / np.median(level[known])) ** 0.62
    natural = np.clip(bright, 0.05, 1)[..., None] * hue * np.array([1.1, 0.965, 0.9], np.float32)
    return (natural[::-1, ::-1] / 1.65).astype(np.float32), None, 1.35e6


def pluto(raw, across):
    """
    The colours are those that New Horizons saw: a heart of pale ice, brown ground, and a belt of dark red tar. The far
    south lay in the dark, and there the map goes on in one even tone.
    """
    even, known = even_map(raw / "Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", across)
    one = across / 360
    even = filled(even, known & (even > 1), 6 * one, 3 * one)
    stops = [(8, (60, 36, 26)), (45, (104, 68, 50)), (90, (172, 137, 109)), (130, (212, 187, 160)), (165, (235, 220, 200)), (225, (252, 246, 236))]
    return ramp(even, stops) / 1.65, None, 1.1883e6


def toward(even, east, north=0):
    """How far each place of a map lies toward one of them: 1 at that place, and -1 on the other side of the globe."""
    up = np.radians(north_of(even))
    round_to = np.radians((np.arange(even.shape[1]) + 0.5) * 360 / even.shape[1] - 180 - east)
    near = np.cos(up) * np.cos(np.radians(north)) * np.cos(round_to) + np.sin(up) * np.sin(np.radians(north))
    return near.astype(np.float32)


# The maps of the moons of Saturn are evened, so that each shows its craters and cracks equally well everywhere. Which side
# of a moon is the darker one is known from pictures of the whole of it, and is put back here. Each keeps one side toward
# Saturn, so the middle of the side that goes ahead lies at 90 degrees west, and that of the other one at 90 degrees east.


def mimas(raw, across):
    """Grey ice, full of craters. One of them is a third as wide as Mimas is."""
    even, known = even_map(raw / "MI_170630_DLR_basemap.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.5)
    stops = [(20, (88, 86, 83)), (70, (152, 149, 145)), (111, (190, 187, 182)), (165, (226, 224, 220)), (235, (250, 249, 247))]
    return ramp(even, stops) / 1.65, None, 1.982e5


def enceladus(raw, across):
    """The whitest body that is known, for its own jets snow on it. The young cracks round its south pole are a little blue."""
    even, known = even_map(raw / "Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.5)
    stops = [(30, (138, 150, 160)), (90, (200, 209, 216)), (128, (232, 237, 240)), (170, (249, 251, 252)), (235, (255, 255, 255))]
    crack = step(110, 70, even) * step(-50, -62, north_of(even))
    return ramp(even, stops) / 1.65 * (1 - crack[..., None] * np.array([0.34, 0.1, 0.03], np.float32)), None, 2.521e5


def tethys(raw, across):
    """Nearly white ice, with one huge crater and a rift that goes most of the way round. A faint dark belt lies ahead."""
    even, known = even_map(raw / "Tethys_Cassini_mosaic_global_293m.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.5)
    ahead = step(0.1, 0.8, toward(even, -90)) * step(22, 9, np.abs(north_of(even)))
    even = even - 9 * ahead - 8 * step(0.1, 0.9, toward(even, 90))
    stops = [(25, (112, 109, 104)), (80, (181, 178, 171)), (120, (214, 211, 204)), (165, (238, 236, 230)), (240, (253, 252, 249))]
    return ramp(even, stops) / 1.65, None, 5.311e5


def dione(raw, across):
    """The side that goes behind is the darker one, and bright cliffs of ice run over it."""
    even, known = even_map(raw / "Dione_Cassini_Voyager_mosaic_global_154m.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.5)
    behind = step(-0.15, 0.85, toward(even, 90))
    # What is bright on the dark side stays bright.
    even = even - 46 * behind * step(190, 130, even)
    stops = [(20, (80, 77, 72)), (80, (136, 132, 125)), (126, (190, 186, 178)), (170, (226, 223, 216)), (240, (251, 250, 246))]
    return ramp(even, stops) / 1.65, None, 5.614e5


def rhea(raw, across):
    """Much like Dione, with a fainter veil on the side that goes behind."""
    even, known = even_map(raw / "Rhea_Cassini_Voyager_mosaic_global_417m.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.6)
    behind = step(-0.15, 0.85, toward(even, 90))
    even = 109 + 1.35 * (even - 109) - 20 * behind * step(170, 125, even)
    stops = [(20, (86, 82, 76)), (70, (146, 141, 133)), (109, (184, 179, 170)), (150, (216, 212, 203)), (230, (248, 246, 240))]
    return ramp(even, stops) / 1.65, None, 7.635e5


def iapetus(raw, across):
    """One half is as dark as coal and the other is bright ice, because dust falls on the side that goes ahead."""
    even, known = even_map(raw / "Iapetus_Cassini_Voyager_mosaic_global_783m.tif", across)
    even = filled(even, known & (even > 1))
    even = even - 14 * step(0.35, 0.85, toward(even, -90)) + 8 * step(0.1, 0.7, toward(even, 90))
    stops = [(30, (33, 26, 20)), (83, (54, 44, 35)), (98, (92, 79, 66)), (114, (158, 147, 133)), (132, (194, 185, 171)), (165, (221, 213, 200)), (235, (242, 238, 229))]
    return ramp(even, stops) / 1.65, None, 7.343e5


def charon(raw, across):
    """Grey ice, and a north that is red with tar, which has come over from Pluto. Its far south lay in the dark."""
    even, known = even_map(raw / "Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", across)
    one = across / 360
    # What is black but has pictures all round it lies in shadow. Only the far south was never seen.
    seen = known | (blurred(known.astype(np.float32), 4 * one) > 0.6)
    even = filled(even, seen, 6 * one, 3 * one)
    stops = [(3, (74, 68, 62)), (31, (104, 98, 91)), (90, (140, 135, 128)), (130, (162, 157, 150)), (175, (190, 186, 180)), (235, (228, 226, 221))]
    red = step(58, 76, north_of(even))[..., None] * np.array([0.02, 0.17, 0.3], np.float32)
    return ramp(even, stops) / 1.65 * (1 - red), None, 6.06e5


def phobos(raw, across):
    """As dark as coal, with grooves and one large crater. It is no ball, but the engine draws it as one."""
    even, known = even_map(raw / "Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif", across)
    even = evened(filled(even, known & (even > 1)), 30 * across / 360, 0.6)
    stops = [(20, (58, 54, 50)), (90, (98, 92, 86)), (128, (121, 114, 107)), (170, (147, 140, 132)), (240, (190, 183, 175))]
    return ramp(even, stops) / 1.65, None, 1.108e4


@dataclass
class Source:
    file: str
    title: str
    by: str
    link: str
    licence: str
    credit: str


USGS = "https://astrogeology.usgs.gov/search/map/"
FREE = "In the public domain"
NAMED = "In the public domain. Its page asks to name the makers"
SOURCES = {
    "clementine-mosaic": Source(
        "Lunar_Clementine_UVVIS_750nm_Global_Mosaic_118m_v2.1.tif",
        "Moon Clementine UVVIS Global Mosaic 118m",
        "USGS Astrogeology Science Center, from the Planetary Data System",
        USGS + "moon_clementine_uvvis_global_mosaic_118m",
        FREE,
        "Clementine mosaic: USGS Astrogeology Science Center",
    ),
    "lola-heights": Source(
        "Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub",
        "Moon LRO LOLA DEM 118m",
        "Goddard Space Flight Center",
        USGS + "moon_lro_lola_dem_118m",
        NAMED,
        "Heights of the Moon: NASA Goddard Space Flight Center, LOLA",
    ),
    "messenger-colours": Source(
        "Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif",
        "Mercury MESSENGER MDIS Global Color Mosaic 665m",
        "Arizona State University",
        USGS + "mercury_messenger_mdis_global_color_mosaic_665m",
        NAMED,
        "Colours of Mercury: NASA, Arizona State University, MESSENGER",
    ),
    "messenger-heights": Source(
        "Mercury_Messenger_USGS_DEM_Global_665m_v2.tif",
        "Mercury MESSENGER Global DEM 665m",
        "Kris Becker, NASA, Arizona State University, Johns Hopkins Applied Physics Laboratory and Carnegie Institution for Science",
        USGS + "mercury_messenger_global_dem_665m",
        "Free to use. Its page asks to name the makers",
        "Heights of Mercury: K. Becker, NASA, Arizona State University, Johns Hopkins APL, Carnegie Institution for Science",
    ),
    "viking-mosaic": Source(
        "Mars_Viking_ClrMosaic_global_925m.tif",
        "Mars Viking Global Color Mosaic 925m",
        "USGS Astrogeology Science Center, from the Planetary Data System",
        USGS + "mars_viking_global_color_mosaic_925m",
        FREE,
        "Viking mosaic of Mars: USGS Astrogeology Science Center",
    ),
    "mola-heights": Source(
        "Mars_MGS_MOLA_DEM_mosaic_global_463m.tif",
        "Mars MGS MOLA DEM 463m",
        "Goddard Space Flight Center",
        USGS + "mars_mgs_mola_dem_463m",
        NAMED,
        "Heights of Mars: NASA Goddard Space Flight Center, MOLA",
    ),
    "cassini-jupiter": Source(
        "jupiter_from_cassini.tif",
        "Cassini's best maps of Jupiter, the cylindrical map, PIA07782",
        "The imaging team of Cassini",
        "https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/",
        "Free to use, by the image policy of the Jet Propulsion Laboratory",
        "Map of Jupiter: NASA/JPL/Space Science Institute",
    ),
    "galileo-io": Source(
        "Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif",
        "Io Galileo SSI / Voyager Global Color Merge Mosaic 1km",
        "USGS Astrogeology Science Center, from the Planetary Data System",
        USGS + "io_galileo_ssi_global_color_merge_mosaic_1km",
        FREE,
        "Mosaic of Io: USGS Astrogeology Science Center",
    ),
    "galileo-europa": Source(
        "Europa_Voyager_GalileoSSI_global_mosaic_500m.tif",
        "Europa Voyager - Galileo SSI Global Mosaic 500m",
        "USGS Astrogeology Science Center",
        USGS + "europa_voyager_galileo_ssi_global_mosaic_500m",
        "Free to use. Its page names no limits",
        "Mosaic of Europa: USGS Astrogeology Science Center",
    ),
    "galileo-ganymede": Source(
        "Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif",
        "Ganymede Voyager - Galileo SSI Color Global Mosaic 1.4km",
        "USGS Astrogeology Science Center",
        USGS + "ganymede_voyager_galileo_ssi_color_global_mosaic_1_4km",
        FREE,
        "Mosaic of Ganymede: USGS Astrogeology Science Center",
    ),
    "galileo-callisto": Source(
        "Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif",
        "Callisto Galileo SSI / Voyager Global Mosaic 1km",
        "USGS Astrogeology Science Center",
        USGS + "callisto_galileo_voyager_global_mosaic_1km",
        FREE,
        "Mosaic of Callisto: USGS Astrogeology Science Center",
    ),
    "voyager-triton": Source(
        "Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif",
        "Triton Voyager 2 Global Color Mosaic 600m",
        "NASA, the Jet Propulsion Laboratory and Paul Schenk",
        USGS + "triton_voyager_2_global_color_mosaic_600m",
        NAMED,
        "Mosaic of Triton: NASA, JPL, Paul Schenk",
    ),
    "new-horizons-pluto": Source(
        "Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif",
        "Pluto New Horizons LORRI - MVIC Global Mosaic 300m",
        "NASA, Johns Hopkins Applied Physics Laboratory, Southwest Research Institute and the Lunar and Planetary Institute",
        USGS + "pluto_new_horizons_lorri_mvic_global_mosaic_300m",
        "Free to use. Its page asks to name the makers",
        "Mosaic of Pluto: NASA, Johns Hopkins APL, Southwest Research Institute, Lunar and Planetary Institute",
    ),
    "cassini-mimas": Source(
        "MI_170630_DLR_basemap.tif",
        "Mimas Global Map, June 2017, PIA17214",
        "The imaging team of Cassini, and the German Aerospace Center (DLR)",
        "https://science.nasa.gov/resource/mimas-global-map-june-2017/",
        "Free to use, by the image policy of the Jet Propulsion Laboratory",
        "Map of Mimas: NASA/JPL-Caltech/Space Science Institute, DLR",
    ),
    "cassini-enceladus": Source(
        "Enceladus_Cassini_ISS_Global_Mosaic_100m_HPF.tif",
        "Enceladus Cassini ISS Global Mosaic HPF 110m",
        "M. T. Bland and others, USGS Astrogeology Science Center",
        USGS + "enceladus_cassini_iss_global_mosaic_hpf_110m",
        "Free to use. Its page names no limits",
        "Mosaic of Enceladus: M. T. Bland and others, USGS Astrogeology Science Center, NASA/JPL/Space Science Institute",
    ),
    "cassini-tethys": Source(
        "Tethys_Cassini_mosaic_global_293m.tif",
        "Tethys Cassini Global Mosaic 293m",
        "NASA, JPL, Space Science Institute, and T. Roatsch and others at the German Aerospace Center (DLR)",
        USGS + "tethys_cassini_global_mosaic_293m",
        NAMED,
        "Mosaic of Tethys: NASA/JPL/Space Science Institute, DLR",
    ),
    "cassini-dione": Source(
        "Dione_Cassini_Voyager_mosaic_global_154m.tif",
        "Dione Cassini - Voyager Global Mosaic 154m",
        "NASA, JPL, Space Science Institute, and T. Roatsch and others at the German Aerospace Center (DLR)",
        USGS + "dione_cassini_voyager_global_mosaic_154m",
        NAMED,
        "Mosaic of Dione: NASA/JPL/Space Science Institute, DLR",
    ),
    "cassini-rhea": Source(
        "Rhea_Cassini_Voyager_mosaic_global_417m.tif",
        "Rhea Cassini - Voyager Global Mosaic 417m",
        "NASA, JPL, Space Science Institute, and T. Roatsch and others at the German Aerospace Center (DLR)",
        USGS + "rhea_cassini_voyager_global_mosaic_417m",
        NAMED,
        "Mosaic of Rhea: NASA/JPL/Space Science Institute, DLR",
    ),
    "cassini-iapetus": Source(
        "Iapetus_Cassini_Voyager_mosaic_global_783m.tif",
        "Iapetus Cassini - Voyager Global Mosaic 803m",
        "The imaging team of Cassini, JPL and the Space Science Institute",
        USGS + "iapetus_cassini_voyager_global_mosaic_803m",
        NAMED,
        "Mosaic of Iapetus: NASA/JPL/Space Science Institute, DLR",
    ),
    "new-horizons-charon": Source(
        "Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif",
        "Charon New Horizons LORRI MVIC Global Mosaic 300m",
        "NASA, Johns Hopkins Applied Physics Laboratory, Southwest Research Institute and the Lunar and Planetary Institute",
        USGS + "charon_new_horizons_lorri_mvic_global_mosaic_300m",
        "Free to use. Its page asks to name the makers",
        "Mosaic of Charon: NASA, Johns Hopkins APL, Southwest Research Institute, Lunar and Planetary Institute",
    ),
    "viking-phobos": Source(
        "Phobos_Viking_Mosaic_40ppd_DLRcontrol.tif",
        "Phobos Viking Global Mosaic 5m",
        "Phil Stooke, published by the USGS Astrogeology Science Center",
        USGS + "phobos_viking_global_mosaic_5m",
        NAMED,
        "Mosaic of Phobos: Phil Stooke, USGS Astrogeology Science Center",
    ),
}


@dataclass
class Body:
    drawn: Callable
    says: str
    # The year from which on the ground has looked about as the map shows it.
    since: str
    sources: tuple[str, ...]
    # The finest level of its picture: at level 3 a face of the cube is 2,048 pixels wide.
    finest: int


BODIES = {
    "moon": Body(
        moon,
        "The Moon as an eye would see it, from the pictures of Clementine and the heights of the Lunar Reconnaissance Orbiter.",
        "{ year: -3000000000, doubt: 500000000 }",
        ("clementine-mosaic", "lola-heights"),
        3,
    ),
    "mercury": Body(
        mercury,
        "Mercury as an eye would see it, from the pictures and the heights of MESSENGER.",
        "{ year: -3500000000, doubt: 500000000 }",
        ("messenger-colours", "messenger-heights"),
        2,
    ),
    "mars": Body(
        mars,
        "Mars as an eye would see it, from the pictures of the Viking orbiters and the heights of Mars Global Surveyor.",
        "{ year: -3000000000, doubt: 500000000 }",
        ("viking-mosaic", "mola-heights"),
        3,
    ),
    "jupiter": Body(
        jupiter,
        "The cloud of Jupiter as Cassini saw it in December 2000. Its bands stay, and its spots and curls come and go.",
        "1831",
        ("cassini-jupiter",),
        2,
    ),
    "io": Body(
        io,
        "Io as an eye would see it, from the pictures of Galileo and Voyager. Its volcanoes lay new ground all the time.",
        "1979",
        ("galileo-io",),
        2,
    ),
    "europa": Body(
        europa,
        "Europa as an eye would see it, from the pictures of Galileo and Voyager. Its ice is young, and its colours are ours.",
        "{ year: -60000000, doubt: 30000000 }",
        ("galileo-europa",),
        2,
    ),
    "ganymede": Body(
        ganymede,
        "Ganymede as an eye would see it, from the pictures of Galileo and Voyager.",
        "{ year: -2000000000, doubt: 1000000000 }",
        ("galileo-ganymede",),
        2,
    ),
    "callisto": Body(
        callisto,
        "Callisto as an eye would see it, from the pictures of Galileo and Voyager. Its colours are ours.",
        "{ year: -3800000000, doubt: 400000000 }",
        ("galileo-callisto",),
        2,
    ),
    "triton": Body(
        triton,
        "Triton as an eye would see it, from the pictures of Voyager 2. Nobody has seen its north, which is one even tone here.",
        "{ year: -10000000, doubt: 5000000 }",
        ("voyager-triton",),
        2,
    ),
    "pluto": Body(
        pluto,
        "Pluto as New Horizons saw it. Its far south lay in the dark, and is one even tone here.",
        "{ year: -10000000, doubt: 5000000 }",
        ("new-horizons-pluto",),
        2,
    ),
    "mimas": Body(
        mimas,
        "Mimas as an eye would see it, from the pictures of Cassini. Its colours are ours.",
        "{ year: -4000000000, doubt: 400000000 }",
        ("cassini-mimas",),
        2,
    ),
    "enceladus": Body(
        enceladus,
        "Enceladus as an eye would see it, from the pictures of Cassini. The ground round its south pole is young, and its colours are ours.",
        "{ year: -50000000, doubt: 50000000 }",
        ("cassini-enceladus",),
        2,
    ),
    "tethys": Body(
        tethys,
        "Tethys as an eye would see it, from the pictures of Cassini. Its colours are ours.",
        "{ year: -4000000000, doubt: 400000000 }",
        ("cassini-tethys",),
        2,
    ),
    "dione": Body(
        dione,
        "Dione as an eye would see it, from the pictures of Cassini and Voyager. Its colours are ours.",
        "{ year: -3000000000, doubt: 1000000000 }",
        ("cassini-dione",),
        2,
    ),
    "rhea": Body(
        rhea,
        "Rhea as an eye would see it, from the pictures of Cassini and Voyager. Its colours are ours.",
        "{ year: -4000000000, doubt: 400000000 }",
        ("cassini-rhea",),
        2,
    ),
    "iapetus": Body(
        iapetus,
        "Iapetus as an eye would see it, from the pictures of Cassini and Voyager. Its colours are ours.",
        "{ year: -2000000000, doubt: 1500000000 }",
        ("cassini-iapetus",),
        2,
    ),
    "charon": Body(
        charon,
        "Charon as an eye would see it, from the pictures of New Horizons. Its far south lay in the dark, and is one even tone here.",
        "{ year: -4000000000, doubt: 300000000 }",
        ("new-horizons-charon",),
        2,
    ),
    "phobos": Body(
        phobos,
        "Phobos as an eye would see it, from the pictures of the Viking orbiters. Its colours are ours.",
        "{ year: -3000000000, doubt: 1000000000 }",
        ("viking-phobos",),
        1,
    ),
}


def recipe_of(name, body, radius, finest, sheets):
    """The file that a world reads: where everything comes from, and then the map with its sheets."""
    told = [
        f"# {body.says}",
        "# `tools/bodies` has drawn its sheets, and `npm run fold` has made them light enough to lie here.",
        "",
    ]
    for which in body.sources:
        one = SOURCES[which]
        told += [f"source: block:cosmos/{which}", f"title: {one.title}", f"by: {one.by}", f"link: {one.link}"]
        told += [f"licence: {one.licence}", f'credit: "{one.credit}"', "", "---"]
    told += ["part: map on a globe", "name: from above", f"of: block:cosmos/{name}"]
    told += [f"detail: {np.pi / 2 * radius / (256 << finest):.0f}", f"life: {{ start: {body.since} }}"]
    told += ["picture:", "  sheets:", as_yaml(sheets), "evidence:"]
    told += [f"  - {{ source: block:cosmos/{body.sources[0]}, sure: worked out }}"]
    told += [f"  - {{ source: block:cosmos/{which}, sure: measured, facts: [picture] }}" for which in body.sources[1:]]
    return "\n".join(told) + "\n"


def main():
    ask = argparse.ArgumentParser(description="Turns open maps of whole planets and moons into recipes.")
    ask.add_argument("raw", type=Path, help="the folder with the raw maps")
    ask.add_argument("recipes", type=Path, help="the folder for the recipes")
    ask.add_argument("bodies", nargs="*", default=list(BODIES))
    ask.add_argument("--finest", type=int, help="the finest level of the pictures, in the place of each body's own")
    ask.add_argument("--look", type=Path, help="a folder for a small picture of each whole map, to look at")
    given = ask.parse_args()
    for name in given.bodies:
        began = time.time()
        body = BODIES[name]
        finest = body.finest if given.finest is None else given.finest
        colour, heights, radius = body.drawn(given.raw, 1024 << finest)
        colour = without_slant(colour)
        heights = None if heights is None else without_slant(heights)
        if given.look:
            shown = 255 * on_screen(1.65 * colour[:: 1 << finest, :: 1 << finest])
            Image.fromarray(shown.astype(np.uint8)).save(given.look / f"{name}.jpg", quality=90)
        sheets = lay_out(given.recipes / name, colour, heights, radius, finest)
        (given.recipes / f"{name}.yaml").write_text(recipe_of(name, body, radius, finest, sheets))
        print(f"{name}: {len(sheets)} sheets in {time.time() - began:.0f} s", flush=True)


if __name__ == "__main__":
    main()
