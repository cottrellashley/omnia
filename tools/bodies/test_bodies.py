"""
Lays out a globe that is made up, and holds its sheets against what was laid down.

    python tools/bodies/test_bodies.py

`npm run verify` does not run this, because the machines that run it have no Python with these packages.
"""

import hashlib
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
from PIL import Image

from bodies import as_light, turned_to
from sheets import FACES, GUTTER, LEVEL, TILE, lay_out, on_screen

RADIUS, FINEST, ROWS = 1.0e6, 1, 512


def where(face, x, y, across):
    """East longitude and latitude, in degrees, of a pixel of a sheet that is a whole face."""
    middle, right, up = (np.array(way, float) for way in FACES[face])
    share = [np.tan(((at + 0.5 - GUTTER) / across - 0.5) * np.pi / 2) for at in (x, y)]
    way = middle + share[0] * right - share[1] * up
    return np.degrees(np.arctan2(way[1], way[0])), np.degrees(np.arcsin(way[2] / np.linalg.norm(way)))


class TheSheets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        north = 90 - (np.arange(ROWS) + 0.5) * 180 / ROWS
        east = (np.arange(2 * ROWS) + 0.5) * 180 / ROWS - 180
        east, north = np.meshgrid(east, north)
        cls.colour = np.stack([0.5 + north / 200, 0.5 + 0.4 * np.sin(np.radians(east)), 0.5 + 0.4 * np.cos(np.radians(east))], axis=-1)
        # A dome with its top at 20 degrees east and 10 degrees north.
        away = np.hypot((east - 20) * np.cos(np.radians(north)), north - 10)
        cls.heights = 60_000 * np.exp(-((away / 8) ** 2))
        cls.place = tempfile.TemporaryDirectory()
        cls.folder = Path(cls.place.name) / "ball"
        cls.sheets = lay_out(cls.folder, cls.colour, cls.heights, RADIUS, FINEST)

    @classmethod
    def tearDownClass(cls):
        cls.place.cleanup()

    def pixels(self, sheet, what):
        return np.asarray(Image.open(self.folder.parent / sheet[what]))

    def test_every_face_has_a_sheet_at_every_level(self):
        self.assertEqual([(one["level"], one["face"]) for one in self.sheets], [(level, face) for level in (0, 1) for face in range(6)])
        for sheet in self.sheets:
            across = TILE << sheet["level"]
            self.assertEqual(self.pixels(sheet, "colour").shape, (across + 2 * GUTTER,) * 2 + (4,))
            self.assertEqual(self.pixels(sheet, "ground").shape, ((across + 2 * GUTTER) // 2,) * 2 + (4,))
            for what in ("colour", "ground"):
                held = hashlib.sha256((self.folder.parent / sheet[what]).read_bytes()).hexdigest()
                self.assertEqual(sheet[f"{what} hash"], held[:32])

    def test_each_pixel_shows_its_own_place_also_beyond_the_edge_of_its_face(self):
        dice = np.random.default_rng(5)
        for sheet in self.sheets:
            shown, across = self.pixels(sheet, "colour"), TILE << sheet["level"]
            for x, y in dice.integers(0, across + 2 * GUTTER, (200, 2)):
                east, north = where(sheet["face"], x, y, across)
                if abs(north) > 88:
                    continue
                wanted = [0.5 + north / 200, 0.5 + 0.4 * np.sin(np.radians(east)), 0.5 + 0.4 * np.cos(np.radians(east))]
                self.assertLess(np.abs(shown[y, x, :3] - 255 * on_screen(np.array(wanted))).max(), 3)

    def test_the_ground_rises_toward_the_top_of_the_dome(self):
        sheet = next(one for one in self.sheets if one["face"] == 0 and one["level"] == 1)
        ground = self.pixels(sheet, "ground").astype(int) - LEVEL
        # Near the middle of the first face rows run down, and columns to the east. The ground is told on 256 pixels.
        beside = lambda east, north: ground[int((0.5 - north / 90) * 256) + 2, int((0.5 + east / 90) * 256) + 2, :2]
        self.assertGreater(beside(14, 10)[0], 20)
        self.assertLess(beside(26, 10)[0], -20)
        self.assertGreater(beside(20, 4)[1], 20)
        self.assertLess(beside(20, 16)[1], -20)


class TheColours(unittest.TestCase):
    def test_a_map_that_is_stretched_is_turned_back(self):
        pairs = [((200, 100, 60), (190, 140, 90)), ((40, 50, 90), (90, 70, 60)), ((230, 210, 220), (235, 230, 225))]
        given = np.array([[given for given, _ in pairs]], np.float32)
        wanted = np.array([[wanted for _, wanted in pairs]])
        self.assertLess(np.abs(turned_to(given, pairs) - as_light(wanted / 255)).max(), 1e-3)


if __name__ == "__main__":
    unittest.main()
