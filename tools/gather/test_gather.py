"""
Gathers a small town that is made up, and holds the recipes against what was laid down.

    python tools/gather/test_gather.py

`npm run verify` does not run this, because the machines that run it have no Python with these packages.
"""

import json
import math
import re
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
import pyarrow
import pyarrow.parquet as parquet
import shapely

from bare import bare_ground
from buildings import LESS, Luck, buildings_of, walls_of, with_ids
from crowds import Town, covered, lasting
from ground import LAYERS, airfields_of, without_holes
from habits import REGIONS
from parts import FLOORS, Parts
from plane import Plane
from raw import Raw, Square
from streets import Street, blocks_of, lines_of
from years import read_years

LON, LAT, SIDE = 20.0, 45.0, 1000
AROUND = Plane(LON, LAT)
RULES = pyarrow.list_(pyarrow.struct([("between", pyarrow.list_(pyarrow.float64())), ("value", pyarrow.float64())]))
FLAGS = pyarrow.list_(
    pyarrow.struct([("between", pyarrow.list_(pyarrow.float64())), ("values", pyarrow.list_(pyarrow.string()))])
)
CLOSED = pyarrow.list_(
    pyarrow.struct(
        [
            ("access_type", pyarrow.string()),
            ("when", pyarrow.struct([("heading", pyarrow.string()), ("mode", pyarrow.list_(pyarrow.string()))])),
        ]
    )
)
WORDS = """
id class subtype subclass surface building_id facade_color facade_material
roof_material roof_shape roof_orientation roof_color
"""
NUMBERS = "height min_height num_floors min_floor roof_direction roof_height level"


def on_the_ball(shape):
    """A shape in metres round the middle of the town, in longitude and latitude."""
    return shapely.transform(shape, lambda xy: np.array([AROUND.back(*place) for place in xy]))


def box(west, south, east, north):
    return shapely.box(west, south, east, north)


def lay(folder, name, rows):
    """Writes a table of shapes. Whatever a row does not say is empty, as it is in open data."""
    columns = {word: pyarrow.array([row.get(word) for row in rows], pyarrow.string()) for word in WORDS.split()}
    columns |= {word: pyarrow.array([row.get(word) for row in rows], pyarrow.float64()) for word in NUMBERS.split()}
    columns["is_underground"] = pyarrow.array([row.get("is_underground") for row in rows], pyarrow.bool_())
    columns["road_flags"] = pyarrow.array([row.get("road_flags") for row in rows], FLAGS)
    columns["access_restrictions"] = pyarrow.array([row.get("access_restrictions") for row in rows], CLOSED)
    for rules in ("level_rules", "width_rules"):
        columns[rules] = pyarrow.array([row.get(rules) for row in rows], RULES)
    shapes = shapely.to_wkb([on_the_ball(row["shape"]) for row in rows])
    columns["geometry"] = pyarrow.array(list(shapes), pyarrow.binary())
    parquet.write_table(pyarrow.table(columns), folder / f"{name}.parquet")


def lay_town(folder):
    """A river with an island and a pier, a street over it, a tunnel under it, and a few houses on a slope."""
    lay(
        folder,
        "building",
        [
            {"id": "a", "shape": box(-300, 100, -280, 120), "height": 10.0, "facade_color": "#AA5533"},
            {"id": "told by parts", "shape": box(-200, 100, -160, 140), "height": 50.0, "class": "office"},
            {"id": "hardly any part", "shape": box(-100, 100, -60, 140), "height": 20.0},
            {
                "id": "with a yard",
                "shape": box(-300, 200, -260, 240) - box(-290, 210, -270, 230),
                "num_floors": 4.0,
                "facade_color": "#0000FF",
                "roof_color": "#ff0000",
            },
            {"id": "cellar", "shape": box(-200, 200, -180, 220), "height": 5.0, "is_underground": True},
            {
                "id": "shed",
                "shape": box(-100, 200, -90, 210),
                "height": 6.0,
                "roof_shape": "skillion",
                "roof_direction": 90.0,
            },
            {"id": "outside", "shape": box(480, 480, 495, 495), "height": 5.0},
        ],
    )
    lay(
        folder,
        "building_part",
        [
            {"building_id": "told by parts", "shape": box(-200, 100, -160, 120), "height": 50.0},
            {"building_id": "told by parts", "shape": box(-200, 120, -160, 140), "height": 30.0},
            {"building_id": "told by parts", "shape": box(-190, 105, -170, 115), "height": 60.0, "min_height": 50.0},
            {"building_id": "hardly any part", "shape": box(-90, 110, -80, 120), "height": 25.0, "min_height": 20.0},
        ],
    )
    river, island = box(0, -600, 200, 600), box(80, -50, 120, 50)
    lay(
        folder,
        "water",
        [
            {"class": "river", "shape": river - island},
            {"class": "swimming_pool", "shape": box(-250, 210, -245, 215)},
            {"class": "river", "shape": box(-400, -400, -300, -300), "level": -1.0},
        ],
    )
    lay(
        folder,
        "infrastructure",
        [
            {"class": "pier", "shape": box(-1, 200, 60, 220)},
            {"class": "runway", "shape": shapely.LineString([(-380, 60), (-250, 60)])},
            {"class": "runway", "shape": shapely.LineString([(-250, 60), (-120, 60)])},
            {"class": "runway", "shape": shapely.LineString([(60, -400), (60, -300)])},
            {"class": "taxiway", "shape": shapely.LineString([(-300, 60), (-300, 85)])},
            {"class": "apron", "shape": box(-150, 75, -110, 95)},
        ],
    )
    lay(
        folder,
        "land",
        [{"class": "beach", "shape": box(-20, -200, 0, -100)}, {"class": "tree", "shape": shapely.Point(-50, 0)}],
    )
    lay(
        folder,
        "land_use",
        [
            {"class": "park", "shape": box(-300, -200, -200, -100)},
            {"class": "park", "shape": box(250, -200, 350, -100)},
            {"class": "pitch", "shape": box(-280, -180, -260, -160)},
            {"class": "beach_resort", "shape": box(-20, -240, 0, -205)},
        ],
    )
    street = shapely.LineString([(-400, 0), (400, 0)])
    lay(
        folder,
        "segment",
        [
            {
                "subtype": "road",
                "class": "primary",
                "shape": street,
                "road_flags": [{"between": [0.5, 0.75], "values": ["is_bridge"]}],
            },
            {
                "subtype": "road",
                "class": "primary",
                "shape": shapely.LineString([(-100, -300), (300, -300)]),
                "road_flags": [{"between": None, "values": ["is_tunnel"]}],
            },
            {"subtype": "road", "class": "service", "shape": shapely.LineString([(-50, 210), (50, 210)])},
            {
                "subtype": "road",
                "class": "residential",
                "shape": shapely.LineString([(300, -400), (300, 300)]),
                "width_rules": [{"between": None, "value": 7.0}],
            },
            {
                "subtype": "road",
                "class": "footway",
                "subclass": "sidewalk",
                "shape": shapely.LineString([(-400, 6), (0, 6)]),
            },
            {"subtype": "rail", "class": "standard_gauge", "shape": shapely.LineString([(-400, -250), (-10, -250)])},
            {"subtype": "water", "shape": shapely.LineString([(0, 300), (200, 300)])},
        ],
    )
    # The ground rises by 1 m in 100 toward the east. The west is green, and the east is not.
    middles = np.arange(10, 1000, 20.0) - 500
    np.savez(folder / "ground.npz", a=np.tile(20 + middles / 100, (50, 1)).astype(np.float32))
    fine = np.arange(5, 1000, 10.0) - 500
    for band, (west, east) in {"B02": (400, 900), "B03": (700, 900), "B04": (500, 1000), "B08": (4000, 1100)}.items():
        np.savez(
            folder / f"s2_2020-Q3_{band}.npz", a=np.tile(np.where(fine < 0, west, east), (100, 1)).astype(np.uint16)
        )
    half = SIDE / 2
    place = {"name": "Made up", "lon": LON, "lat": LAT, "w": -half, "e": half, "s": -half, "n": half}
    (folder / "place.json").write_text(json.dumps({**place, "summer": "2020-Q3", "kit": "north-american-city"}))


def whole(recipes):
    """The ground as whoever reads the recipes has it: with all that its further recipes add to it."""
    [ground] = json.loads((recipes / "ground.json").read_text())
    layers = {layer["name"]: {"shapes": [], **layer} for layer in ground["layers"]}
    crowds = {crowd["name"]: {"groups": [], **crowd} for crowd in ground.get("crowds", [])}
    buildings = ground.get("buildings", [])
    for path in sorted((recipes / "ground").iterdir()):
        [more] = json.loads(path.read_text())
        assert more["more ground"] == ground["of"]
        for layer in more.get("layers", []):
            layers[layer["name"]]["shapes"] += layer["shapes"]
        for crowd in more.get("crowds", []):
            crowds[crowd["name"]]["groups"] += crowd["groups"]
        buildings += more.get("buildings", [])
    return {**ground, "layers": [*layers.values()], "buildings": buildings, "crowds": [*crowds.values()]}


class DatedBuildings(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.raw = Path(folder.name) / "raw"
        self.raw.mkdir()
        lay_town(self.raw)
        self.source = {"title": "Town register", "licence": "Made up", "credit": "Town clerk"}
        self.years = self.raw / "building-years.json"

    def date(self, rows):
        self.years.write_text(json.dumps({"observed": 2020, "source": self.source, "years": rows}))

    def gather(self, since=1800):
        recipes = self.raw.parent / "recipes"
        run = subprocess.run(
            [
                sys.executable,
                "-I",
                Path(__file__).with_name("gather.py"),
                self.raw,
                recipes,
                "--across",
                "900",
                "--apart",
                "20",
                "--since",
                str(since),
                "--square",
                "300",
            ],
            capture_output=True,
            text=True,
        )
        self.assertEqual(run.returncode, 0, run.stderr)
        self.report = run.stdout
        self.release = (recipes / "release.yaml").read_text()
        return whole(recipes)

    def buildings(self, since=1800):
        place = json.loads((self.raw / "place.json").read_text())
        with tempfile.TemporaryDirectory() as scratch:
            raw = Raw(self.raw, place, 900, Path(scratch), 900)
            raw.open("building", "building_part")
            with_ids(raw)
            years = read_years(self.raw, since, 2025)
            return buildings_of(Square(raw, 0), raw.grid("ground"), REGIONS[place["kit"]], years)[1]

    def test_the_parts_share_the_dates_and_the_credit_reaches_the_release(self):
        self.date([{"id": "a", "start": 1700}, {"id": "told by parts", "start": 1750, "end": 1960}])
        ground = self.gather()
        self.assertIn(
            {"source": "block:made-up/years", "sure": "worked out", "facts": ["buildings"]}, ground["evidence"]
        )
        self.assertIn("Town register", self.release)
        self.assertIn("block:made-up/years", self.release)
        buildings = ground["buildings"]
        for building in buildings:
            x = shapely.Polygon(building["outline"]).centroid.x
            if -201 < x < -159:
                self.assertEqual(building["life"], {"start": 1800, "end": 1960})
            elif x < -280:
                self.assertNotIn("life", building)
            else:
                self.assertEqual(building["life"], {"start": 2020})
        self.assertEqual(sum("end" in one.get("life", {}) for one in buildings), 3)

    def test_the_replacement_has_its_own_dates_and_only_its_roof_takes_the_light(self):
        plot = box(-300, 100, -260, 140)
        lay(self.raw, "building_part", [])
        lay(
            self.raw,
            "building",
            [
                {"id": name, "shape": plot, "height": height, "roof_shape": "flat"}
                for name, height in [("hall", 10), ("flats", 18), ("tower", 40)]
            ],
        )
        self.date(
            [
                {"id": "hall", "start": 1880, "end": 2020},
                {"id": "flats", "start": 2020, "end": 2023},
                {"id": "tower", "start": 2023},
            ]
        )
        tower, flats, hall = self.buildings()
        self.assertEqual(hall["life"], {"start": 1880, "end": 2020})
        self.assertEqual(flats["life"], {"start": 2020, "end": 2023})
        self.assertEqual(tower["life"], {"start": 2023})
        np.savez(self.raw / "s2_2020-Q3_B04.npz", a=np.full((100, 100), 4500, dtype=np.uint16))
        again = self.buildings()
        self.assertEqual([tower, hall], [again[0], again[2]])
        self.assertNotEqual(flats["roof colour"], again[1]["roof colour"])
        self.assertEqual(self.buildings(2021)[1]["roof colour"], again[1]["roof colour"])

    def test_an_old_house_neither_repaints_its_neighbours_nor_narrows_the_street(self):
        lay(self.raw, "building_part", [])
        houses = [{"id": str(x), "shape": box(x, 100, x + 20, 120)} for x in (-300, -260, -220)]
        lay(self.raw, "building", houses)
        self.date([])
        before = self.gather()
        lay(self.raw, "building", [{"id": "old", "shape": box(-300, 1, -100, 40)}, *reversed(houses)])
        self.date([{"id": "old", "start": 1880, "end": 1900}])
        after = self.gather()
        standing = [one for one in after["buildings"] if "end" not in one["life"]]
        self.assertEqual(before["buildings"], standing)
        self.assertEqual(before["layers"], after["layers"])

    def test_a_tower_has_the_walls_of_the_year_in_which_it_was_built(self):
        lay(self.raw, "building_part", [])
        towers = [
            {"id": str(at), "shape": box(20 * at - 300, 100, 20 * at - 285, 115), "height": 60} for at in range(30)
        ]
        lay(self.raw, "building", towers)
        modern = {"glass", "fins", "ribbon", "slab"}
        found = {}
        for year in (1930, 1970):
            self.date([{"id": one["id"], "start": year} for one in towers])
            # The town may begin later than its houses.
            self.assertEqual(self.sorts(1800), self.sorts(2000))
            found[year] = self.sorts(1800)
        self.date([])
        self.assertEqual(found[1970], self.sorts(1800))
        self.assertFalse(modern & {*found[1930]})
        self.assertTrue(modern & {*found[1970]})
        for old, young in zip(found[1930], found[1970], strict=True):
            self.assertTrue(old == young or young in modern)

    def sorts(self, since):
        return [one["style"].split()[0] for one in self.buildings(since)]

    def test_a_roof_has_what_there_was_in_its_time_and_nothing_under_another_part(self):
        names = ("early", "later", "today", "podium")
        plots = {name: box(60 * at - 300, 100, 60 * at - 270, 130) for at, name in enumerate(names)}
        lay(self.raw, "building", [{"id": name, "shape": shape, "height": 30} for name, shape in plots.items()])
        tower = {"building_id": "podium", "shape": box(-110, 110, -100, 120), "min_height": 30, "height": 90}
        lay(self.raw, "building_part", [{"building_id": "podium", "shape": plots["podium"], "height": 30}, tower])
        self.date(
            [
                {"id": "early", "start": 1820, "end": 1880},
                {"id": "later", "start": 1880, "end": 1930},
                {"id": "today", "start": 1930},
                {"id": "podium", "start": 1930},
            ]
        )
        found = {}
        for one in self.buildings():
            where = shapely.Polygon(one["outline"]).centroid
            [name] = [name for name, plot in plots.items() if shapely.contains(plot, where)]
            found[name, one["height"] > 40] = max((form for form in LESS if one["style"].endswith(form)), key=len)
        self.assertEqual(
            found,
            {
                ("early", False): " rim alone",
                ("later", False): " no machines",
                ("today", False): "",
                ("podium", False): " rim alone",
                ("podium", True): "",
            },
        )

    def test_nothing_left_at_the_first_date(self):
        lay(self.raw, "building_part", [])
        lay(self.raw, "building", [{"id": "gone", "shape": box(-300, 100, -280, 120)}])
        self.date([{"id": "gone", "start": 1700, "end": 1800}])
        ground = self.gather()
        self.assertEqual(ground["buildings"], [])
        self.assertEqual(ground["styles"], [])
        self.assertTrue(ground["layers"])

    def test_a_part_can_take_its_dates_even_when_the_parent_is_outside_the_cut(self):
        lay(self.raw, "building", [])
        lay(self.raw, "building_part", [{"building_id": "a", "shape": box(-300, 100, -280, 120)}])
        self.date([{"id": "a", "start": 1920}, {"id": "elsewhere", "start": 1930}])
        [part] = self.gather()["buildings"]
        self.assertEqual(part["life"], {"start": 1920})
        self.assertIn("1 dated ids with no outline or part", self.report)

    def test_bad_evidence_is_refused_at_its_source(self):
        for rows, reason in [
            ([{"id": "a"}, {"id": "a"}], "repeats"),
            ([{"id": "a", "end": 1900}], "missing start"),
            ([{"id": "a", "start": 1900, "end": 1900}], "earlier"),
            ([{"id": "a", "start": 2026}], "whole year"),
            ([{"id": "a", "start": True}], "whole year"),
            ([{"id": "a", "stop": 1900}], "Use only"),
            ([{"id": 3}], "map id"),
        ]:
            with self.subTest(rows=rows), self.assertRaisesRegex(SystemExit, reason):
                self.date(rows)
                read_years(self.raw, 1800, 2025)
        del self.source["credit"]
        self.date([])
        with self.assertRaisesRegex(SystemExit, "credit"):
            read_years(self.raw, 1800, 2025)

    def test_a_missed_field_and_a_broken_source_are_named(self):
        self.years.write_text("{")
        with self.assertRaisesRegex(SystemExit, "line 1"):
            read_years(self.raw, 1800, 2025)
        self.source["link"] = "https://bad link"
        self.date([])
        with self.assertRaisesRegex(SystemExit, "link"):
            read_years(self.raw, 1800, 2025)
        self.source["link"] = "https://example.org/register"
        self.date([])
        with self.assertRaisesRegex(SystemExit, "--since"):
            read_years(self.raw, 2026, 2025)
        with self.assertRaisesRegex(SystemExit, "observed"):
            read_years(self.raw, 1800, 2019)

    def test_two_buildings_cannot_take_the_same_dates_by_mistake(self):
        self.date([{"id": "same", "start": 1910}])
        lay(self.raw, "building", [{"id": "same", "shape": box(x, 100, x + 20, 120)} for x in (-300, -260)])
        with self.assertRaisesRegex(SystemExit, "distinct"):
            self.buildings()


class Gathered(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as folder:
            raw, recipes = Path(folder) / "raw", Path(folder) / "recipes"
            raw.mkdir()
            lay_town(raw)
            command = [
                sys.executable,
                "-I",
                Path(__file__).with_name("gather.py"),
                raw,
                recipes,
                "--across",
                "900",
                "--apart",
                "20",
                "--square",
                "300",
            ]
            subprocess.run(command, check=True, capture_output=True)
            cls.ground = whole(recipes)
            cls.world = (recipes / "world.yaml").read_text()
            cls.materials = (recipes / "materials.yaml").read_text()
        cls.layers = {layer["name"]: layer["shapes"] for layer in cls.ground["layers"]}

    def covered(self, name):
        """All that a layer covers."""
        shapes = self.layers.get(name, [])
        patches = [shapely.Polygon(shape["outline"]) for shape in shapes if "outline" in shape]
        ways = [
            shapely.LineString(shape["along"]).buffer(shape["width"] / 2, cap_style="flat")
            for shape in shapes
            if "along" in shape
        ]
        return shapely.union_all([*patches, *ways])

    def building_at(self, east, north):
        at = shapely.Point(east, north)
        return [
            one for one in self.ground["buildings"] if shapely.Polygon(one["outline"], one.get("yards")).contains(at)
        ]

    def test_lengths_are_true(self):
        for degrees in range(0, 360, 30):
            way = (6000 * math.sin(math.radians(degrees)), 6000 * math.cos(math.radians(degrees)))
            np.testing.assert_allclose(AROUND.of(np.array([AROUND.back(*way)]))[0], way, atol=1e-3)
        # A second of latitude is 30.87 m long at 45 degrees north.
        self.assertAlmostEqual(AROUND.of(np.array([[LON, LAT + 1 / 3600]]))[0][1], 30.87, places=2)

    def test_heights_reach_over_the_ground(self):
        rows = self.ground["heights"]["rows"]
        self.assertGreaterEqual((len(rows) - 1) * 20, 900)
        self.assertEqual({len(row) for row in rows}, {len(rows)})
        self.assertAlmostEqual(rows[0][-1] - rows[0][0], (len(rows) - 1) * 20 / 100, delta=0.2)
        self.assertIn("height: 20.0", self.world)
        self.assertIn("life: { start: 2020 }", self.world)

    def test_every_material_is_described(self):
        described = set(re.findall(r"^material: (.+)$", self.materials, re.M))
        styles = self.ground["styles"]
        told = [*self.ground["layers"], *self.ground["parts"], *styles, *[style["roof"] for style in styles]]
        used = {one["material"] for one in told}
        used |= set(re.findall(r"material: (\w+)", self.world))
        used |= {material for _, material in LAYERS.values()}
        used |= {wall.material for region in REGIONS.values() for wall in region.walls.values()}
        self.assertLessEqual(used, described)

    def test_everything_lies_within_the_ground(self):
        lines = [shape.get("outline") or shape["along"] for shapes in self.layers.values() for shape in shapes]
        lines += [one["outline"] for one in self.ground["buildings"]]
        self.assertLessEqual(max(math.hypot(*place) for line in lines for place in line), 450)

    def test_no_outline_crosses_itself(self):
        outlines = [shape["outline"] for shapes in self.layers.values() for shape in shapes if "outline" in shape]
        outlines += [one["outline"] for one in self.ground["buildings"]]
        self.assertTrue(all(shapely.Polygon(outline).is_valid for outline in outlines))

    def test_water_goes_round_an_island(self):
        water = self.covered("water")
        self.assertTrue(water.contains(box(5, -300, 75, 300)))
        self.assertAlmostEqual(water.intersection(box(80, -50, 120, 50)).area, 0, delta=1)
        self.assertAlmostEqual(water.intersection(box(-400, -400, -300, -300)).area, 0, delta=1)
        self.assertGreater(self.covered("piers").intersection(water).area, 1100)

    def test_no_street_lies_on_the_water(self):
        dry = self.covered("water").difference(self.covered("piers"))
        for name in ("carriageways", "pavements", "rails"):
            self.assertAlmostEqual(self.covered(name).intersection(dry).area, 0, delta=5)
        bridge = self.covered("bridges")
        self.assertTrue(bridge.contains(box(2, -4, 78, 4)))
        self.assertFalse(bridge.intersects(box(-100, -310, 300, -290)))
        self.assertFalse(self.covered("carriageways").intersects(box(-100, -310, 290, -290)))

    def test_aircraft_have_runways_on_land_alone(self):
        asphalt = self.covered("carriageways")
        self.assertTrue(asphalt.contains(box(-379, 49, -121, 71)))
        self.assertFalse(asphalt.intersects(box(-379, 72, -320, 95)))
        self.assertTrue(asphalt.contains(box(-311, 60, -289, 84)))
        self.assertTrue(self.covered("pavements").contains(box(-149, 76, -111, 94)))
        # A seaplane comes down on the river.
        self.assertFalse(asphalt.intersects(box(50, -399, 70, -301)))

    def test_a_long_runway_is_wide_and_so_are_those_beside_it(self):
        for long, wide in ((400, 23), (1300, 46), (2600, 61)):
            lines = [shapely.LineString([(-200, 0), (long - 200, 0)]), shapely.LineString([(0, 0), (0, 300)])]
            with tempfile.TemporaryDirectory() as folder:
                lay(Path(folder), "infrastructure", [{"class": "runway", "shape": line} for line in lines])
                place = {"lon": LON, "lat": LAT, "w": -4000, "e": 4000, "s": -4000, "n": 4000}
                raw = Raw(Path(folder), {**place, "summer": "", "kit": ""}, 8000, Path(folder), 1000)
                raw.open("infrastructure")
                asphalt = airfields_of(raw)["carriageways"]
            across = asphalt.intersection(shapely.LineString([(-300, 200), (300, 200)]))
            self.assertAlmostEqual(across.length, wide, delta=0.1)

    def test_a_width_that_is_given_counts(self):
        widths = [shape["width"] for shape in self.layers["carriageways"] if shape.get("along", [[0]])[0][0] == 300]
        self.assertEqual(widths, [7.0])

    def test_a_park_is_green_where_the_satellite_saw_it(self):
        grass = self.covered("grass")
        self.assertTrue(grass.contains(box(-299, -199, -201, -101)))
        self.assertFalse(grass.intersects(box(250, -200, 350, -100)))
        self.assertTrue(self.covered("sand").contains(box(-19, -199, -1, -101)))
        self.assertTrue(self.covered("sand").contains(box(-19, -239, -1, -206)))

    def test_parts_stand_for_a_building_that_they_cover(self):
        [low] = self.building_at(-180, 130)
        base, spire = sorted(self.building_at(-180, 110), key=lambda one: one["height"])
        # All the parts stand on the ground of the whole, and each height counts from the ground under its own middle.
        self.assertAlmostEqual(low["height"], 30, delta=0.05)
        self.assertAlmostEqual(base["height"], 50, delta=0.05)
        self.assertAlmostEqual(spire["from"], 50, delta=0.05)
        self.assertNotIn("from", base)
        self.assertEqual(len(self.building_at(-85, 115)), 2)

    def test_what_is_said_of_a_building_is_kept(self):
        self.assertTrue(all("life" not in one for one in self.ground["buildings"]))
        [house] = self.building_at(-290, 110)
        self.assertEqual(house["height"], 10)
        red, green, blue = (int(house["wall colour"][at : at + 2], 16) for at in (1, 3, 5))
        self.assertTrue(red > green > blue)
        [round_a_yard] = [one for one in self.ground["buildings"] if "yards" in one]
        self.assertAlmostEqual(shapely.Polygon(round_a_yard["yards"][0]).area, 400, delta=1)
        self.assertAlmostEqual(round_a_yard["height"], 15, delta=0.05)
        self.assertEqual(self.building_at(-190, 210), [])
        [shed] = self.building_at(-95, 205)
        # It falls to the east, which is to the right of whoever walks north.
        self.assertEqual(shed["along"], 0)
        self.assertAlmostEqual(shed["height"] + shed["roof height"], 6, delta=0.05)

    def test_a_word_for_a_colour_stands_for_a_paint(self):
        [house] = [one for one in self.ground["buildings"] if "yards" in one]
        for part, strongest in (("wall colour", 2), ("roof colour", 0)):
            shown = [int(house[part][at : at + 2], 16) for at in (1, 3, 5)]
            self.assertEqual(shown.index(max(shown)), strongest)
            # The blue and the red of a screen would have nothing at all of the other colours.
            self.assertGreater(min(shown), 0.3 * max(shown))
            self.assertLess(min(shown), 0.8 * max(shown))

    def test_level_roofs_have_on_them_what_is_usual_over_such_walls(self):
        region = REGIONS["north-american-city"]
        self.assertLessEqual(set(region.on_roofs), set(region.walls))
        kept = {"shape", "look", "material"}
        found = Counter()
        for style in self.ground["styles"]:
            roof, sort = style["roof"], style["walls"]
            has = {name: told for name, told in roof.items() if name not in kept}
            if roof["look"] != "gravel" or roof["shape"] != "flat":
                self.assertEqual(has, {})
                found["other roofs"] += 1
                continue
            form = "".join(form for form in LESS if form and style["name"].endswith(form))
            self.assertEqual(has, {name: told for name, told in region.on_roofs[sort].items() if name not in LESS[form]})
            found[form] += 1
        # Two of its houses have a part that stands on another one.
        self.assertEqual(set(found), {"", " rim alone", "other roofs"})

    def test_each_style_is_told_once(self):
        names = [style["name"] for style in self.ground["styles"]]
        self.assertEqual(sorted(set(names)), names)
        self.assertEqual({one["style"] for one in self.ground["buildings"]}, set(names))


def lay_crowded_town(folder):
    """The same town on a broad river, with a ferry, two streets that cross, and crowns of trees seen from above."""
    lay_town(folder)
    lay(folder, "water", [{"class": "river", "shape": box(100, -600, 400, 600)}])
    lay(folder, "infrastructure", [{"class": "pier", "shape": box(99, 200, 130, 220)}])
    lay(
        folder,
        "segment",
        [
            {"subtype": "road", "class": "residential", "shape": shapely.LineString([(-400, 0), (-200, 0), (-100, 0)])},
            {"subtype": "road", "class": "residential", "shape": shapely.LineString([(80, 0), (-100, 0)])},
            {
                "subtype": "road",
                "class": "secondary",
                "shape": shapely.LineString([(-200, -390), (-200, 0), (-200, 80)]),
                "access_restrictions": [{"access_type": "denied", "when": {"heading": "backward"}}],
            },
            {
                "subtype": "road",
                "class": "primary",
                "shape": shapely.LineString([(-300, -100), (-50, -100)]),
                "road_flags": [{"between": None, "values": ["is_tunnel"]}],
            },
            {"subtype": "road", "class": "service", "shape": shapely.LineString([(-50, 210), (50, 210)])},
            {"subtype": "road", "class": "footway", "shape": shapely.LineString([(-420, 60), (-320, 60)])},
            {"subtype": "water", "shape": shapely.LineString([(250, -440), (250, 440)])},
        ],
    )
    lay(
        folder,
        "land",
        [
            {"class": "tree", "shape": shapely.Point(*place)}
            for place in [(-351, -201), (-350, -150), (-50, 0), (-290, 110)]
        ],
    )
    east, north = np.meshgrid(np.arange(SIDE) + 0.5 - SIDE / 2, SIDE / 2 - 0.5 - np.arange(SIDE))
    crowns = np.zeros((SIDE, SIDE))
    for (x, y), high in CROWNS.items():
        crowns = np.maximum(crowns, high - 1.5 * np.hypot(east - x, north - y))
    np.savez(folder / "chm.npz", a=crowns.round().astype(np.uint8))
    (folder / "crowns.json").write_text(json.dumps({"title": "Crowns", "licence": "Free", "credit": "The surveyors"}))


# Where the crowns have their tops, and how high these are. Three stand free, one of them on a pier. Then come one on a
# roof, one on the water, one just inside a kerb, and one in the middle of a street.
CROWNS = {
    (-349.5, -200.5): 12,
    (-120.5, 300.5): 20,
    (110.5, 210.5): 9,
    (-289.5, 112.5): 10,
    (250.5, 100.5): 8,
    (-300.5, 4.5): 12,
    (-250.5, 0.5): 12,
}


def every_file(recipes):
    return {path.relative_to(recipes): path.read_text() for path in sorted(recipes.rglob("*")) if path.is_file()}


class Crowds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as folder:
            raw, recipes = Path(folder) / "raw", Path(folder) / "recipes"
            raw.mkdir()
            lay_crowded_town(raw)
            command = [sys.executable, "-I", Path(__file__).with_name("gather.py"), raw, recipes, "--across", "900"]
            command += ["--apart", "20", "--square", "300"]
            subprocess.run(command, check=True, capture_output=True)
            cls.ground, cls.written = whole(recipes), every_file(recipes)
            # As if it had been gathered before there were any crowds.
            subprocess.run([*command, "--without", "crowds"], check=True, capture_output=True)
            cls.before = whole(recipes)
            subprocess.run([*command, "--only", "crowds"], check=True, capture_output=True)
            cls.renewed = every_file(recipes)
            # As if a person had put all of it into one file.
            for path in (recipes / "ground").iterdir():
                path.unlink()
            (recipes / "ground.json").write_text(json.dumps([cls.before]))
            subprocess.run([*command, "--only", "crowds"], check=True, capture_output=True)
            cls.from_one_file = whole(recipes)
        cls.crowds = {crowd["name"]: crowd["groups"] for crowd in cls.ground["crowds"]}
        cls.trees = np.array([tree for group in cls.crowds["trees"] for tree in group["stand"]])

    def tree_at(self, east, north, within=1.0):
        return self.trees[np.hypot(self.trees[:, 0] - east, self.trees[:, 1] - north) < within]

    def spots(self, name):
        """Places in all files of a crowd, with the way that they go: one place for each piece of a line."""
        for group in self.crowds[name]:
            xy = np.array(group["along"])
            for start, end in zip(xy[:-1], xy[1:]):
                ahead = (end - start) / math.hypot(*(end - start))
                for aside in group["aside"]:
                    yield (start + end) / 2 + aside * np.array([ahead[1], -ahead[0]]), ahead

    def test_a_tree_stands_where_the_top_of_its_crown_is(self):
        for east, north in [(-349.5, -200.5), (-120.5, 300.5), (110.5, 210.5)]:
            [tree] = self.tree_at(east, north)
            self.assertEqual(tree[2], CROWNS[east, north])
        self.assertEqual(len(self.trees), 5)

    def test_the_map_adds_the_trees_that_the_grid_does_not_show(self):
        [tree] = self.tree_at(-350, -150, within=0.1)
        self.assertTrue(5 <= tree[2] <= 9)
        # This one is the crown of 12 m beside it.
        self.assertEqual(len(self.tree_at(-351, -201, within=5)), 1)

    def test_no_tree_stands_on_a_roof_on_the_water_or_on_a_street(self):
        for place in [(-289.5, 112.5), (250.5, 100.5), (-250.5, 0.5), (-50, 0)]:
            self.assertEqual(len(self.tree_at(*place, within=8)), 0)
        # A street without houses is 10.4 m wide, and this tree seems to stand 0.7 m inside of its kerb.
        [tree] = self.tree_at(-300.5, 4.5, within=2)
        self.assertGreater(tree[1], 5.2)

    def test_a_street_of_two_pieces_is_one_line(self):
        [there, back] = [
            group for group in self.crowds["cars"] if len(group["along"]) == 2 and group["along"][0][1] == 0
        ]
        self.assertEqual({there["along"][0][0], back["along"][0][0]}, {-400, 80})
        self.assertEqual(there["along"], back["along"][::-1])

    def test_the_cars_are_those_of_the_region(self):
        looks = {crowd["name"]: crowd["look"] for crowd in self.ground["crowds"]}
        self.assertEqual(looks["cars"], "car or cab")

    def test_cars_keep_to_the_right(self):
        found = 0
        for (_, north), ahead in self.spots("cars"):
            if abs(ahead[0]) > 0.9:
                self.assertLess(north * ahead[0], -1)
                found += 1
        self.assertEqual(found, 2)

    def test_a_street_with_one_way_has_no_car_that_comes_back(self):
        ways = [ahead[1] for (east, _), ahead in self.spots("cars") if abs(east + 200) < 10]
        self.assertGreater(min(ways), 0.9)
        aside = [group["aside"] for group in self.crowds["cars"] if group["along"][0][0] == -200]
        self.assertAlmostEqual(sum(aside[0]), 0, places=6)

    def test_a_tunnel_and_a_service_way_have_no_cars(self):
        for name in ("cars", "parked cars", "lamps"):
            lines = [group["along"] for group in self.crowds.get(name, [])]
            self.assertFalse([line for line in lines if line[0][1] == line[-1][1] != 0])

    def test_a_ferry_goes_there_and_back_on_open_water(self):
        [ferry] = self.crowds["ferries"]
        self.assertEqual(ferry["along"][0], ferry["along"][-1])
        course = shapely.LinearRing(ferry["along"])
        self.assertTrue(course.is_ccw)
        self.assertGreater(course.length, 1200)
        self.assertTrue(box(100 + 25, -450, 400 - 25, 450).contains(course))

    def test_nothing_lies_outside_of_the_ground(self):
        places = [*self.trees[:, :2]]
        places += [place for groups in self.crowds.values() for group in groups for place in group.get("along", [])]
        self.assertLessEqual(max(math.hypot(*place) for place in places), 450)

    def test_the_crowds_alone_come_out_the_same(self):
        self.assertEqual(self.renewed, self.written)
        self.assertEqual(self.from_one_file["crowds"], self.ground["crowds"])
        self.assertEqual(self.before["crowds"], [])
        for ground, has_crowds in ((self.before, False), (self.ground, True), (self.from_one_file, True)):
            facts = {line["source"].split("/")[1]: line["facts"] for line in ground["evidence"] if "facts" in line}
            speak_for_them = {name for name, its in facts.items() if "crowds" in its}
            self.assertEqual(speak_for_them, set(facts) if has_crowds else set())
            self.assertEqual("crowns" in facts, has_crowds)

    def test_the_release_names_the_source_of_the_crowns(self):
        self.assertEqual(self.written[Path("release.yaml")].count("The surveyors"), 1)

    def test_a_crowd_is_there_only_in_the_years_that_had_any(self):
        """This town is shown from the summer of the picture on, which had all of them."""
        self.assertTrue(all("life" not in crowd for crowd in self.ground["crowds"]))
        self.assertEqual(lasting("cars", 1624), {"life": {"start": {"year": 1905, "doubt": 5}}})
        self.assertEqual(lasting("cars", 1950), {})
        self.assertEqual(lasting("trees", 1624), {})


class ToldInParts(unittest.TestCase):
    """How a plot of 40 m by 40 m is built on, where a map tells its height, and some parts of it as well."""

    PLOT, FLOOR = box(0, 0, 40, 40), 3

    def fit(self, high, *parts, near=()):
        """Each part is a shape with the heights at which it begins and ends. `near` holds those of other buildings."""

        def columns(rows):
            shapes, begins, ends = zip(*rows) if rows else ((), (), ())
            return np.array(shapes, object), np.array(begins, float), np.array(ends, float)

        plot, owner = columns([(self.PLOT, 0, high)]), np.zeros(len(parts), int)
        self.fitted = Parts(plot[0], plot[2], *columns(parts), owner, self.FLOOR, lambda _: columns(near))
        return self.fitted

    def left(self):
        """The ground that the outline still covers, and its height."""
        if self.fitted.is_told[0]:
            return None
        return shapely.area(self.fitted.outlines[0]), self.fitted.high[0]

    def test_a_tower_of_steps_is_no_slab(self):
        steps = [(self.PLOT, 0, 20), (box(5, 5, 35, 35), 20, 60), (box(10, 10, 30, 30), 60, 100)]
        needle = (box(19, 19, 21, 21), 100, 130)
        self.assertEqual(list(self.fit(130, *steps, needle).begins), [0, 20, 60, 100])
        self.assertIsNone(self.left())

    def test_a_tower_in_the_middle_of_a_lower_ring_reaches_the_ground(self):
        ring, tower = self.PLOT - box(10, 10, 30, 30), box(10, 10, 30, 30)
        for begins in (0, 20):
            with self.subTest(begins=begins):
                self.assertEqual(list(self.fit(100, (ring, 0, 20), (tower, begins, 100)).begins), [0, 0])
                self.assertIsNone(self.left())

    def test_what_a_whole_tower_hangs_over_is_the_building_itself(self):
        fitted = self.fit(150, (box(0, 0, 40, 30), 60, 150))
        self.assertEqual((self.left(), fitted.is_podium[0]), ((1600, 60), True))
        self.assertEqual(list(fitted.begins), [60])

    def test_a_tower_over_the_roof_of_another_building_stands_on_that(self):
        self.assertEqual(list(self.fit(150, (box(0, 0, 40, 30), 60, 150), near=[(self.PLOT, 0, 60)]).begins), [60])
        self.assertIsNone(self.left())
        # The house next door carries no tower.
        self.fit(150, (box(0, 0, 40, 30), 60, 150), near=[(box(0, -20, 40, 0), 0, 100)])
        self.assertEqual(self.left(), (1600, 60))

    def test_a_tower_does_not_fill_its_plot(self):
        tower = (box(5, 5, 25, 30), 0, 198)
        fitted = self.fit(200, tower)
        self.assertEqual((self.left(), fitted.is_podium[0]), ((1600, FLOORS * self.FLOOR), True))
        # Where the map tells how high the lower part is, all the rest goes by that.
        self.fit(200, tower, (box(30, 0, 40, 40), 0, 24))
        self.assertEqual(self.left(), (1600, 24))
        self.assertEqual(list(self.fitted.is_inside), [False, True])

    def test_a_low_or_a_full_building_keeps_its_height(self):
        tower, corner = box(5, 5, 25, 30), box(0, 0, 10, 10)
        for high, part in [(90, (tower, 0, 92)), (200, (corner, 0, 198)), (200, (tower, 0, 90))]:
            with self.subTest(high=high, part=part[2]):
                self.assertFalse(self.fit(high, part).is_podium[0])
                self.assertEqual(self.left()[1], high)

    def test_a_low_wing_is_cut_out_of_the_rest(self):
        fitted = self.fit(30, (box(-1, 0, 10, 40), 0, 8))
        self.assertEqual((self.left(), fitted.is_cut[0], fitted.is_inside[0]), ((1200, 30), True, False))
        # The outline of a part is never quite that of the whole, and no strip a hand wide stays up beside it.
        self.fit(30, (box(1, 0, 10, 39.5), 0, 8))
        self.assertAlmostEqual(self.left()[0], 1200, delta=0.01)

    def test_a_way_through_stays_open(self):
        self.fit(30, (box(10, 0, 16, 40), 4, 30))
        self.assertEqual(self.left(), (34 * 40, 30))
        self.assertEqual(list(self.fitted.begins), [4])

    def test_a_part_that_says_nothing_new_is_left_out(self):
        same, higher, unknown = (box(0, 0, 9, 9), 0, 31), (box(20, 0, 29, 9), 0, 34), (box(20, 20, 29, 29), 0, np.nan)
        self.assertEqual(list(self.fit(30, same, higher, unknown).is_inside), [True, False, True])
        self.assertEqual(self.left(), (1600, 30))

    def test_what_hangs_goes_down_to_what_lies_under_it(self):
        base = (self.PLOT, 0, 20)
        alone, slight, plate = (box(5, 5, 15, 15), 50, 80), (box(30, 30, 32, 32), 50, 80), (box(20, 5, 30, 15), 50, 52)
        self.assertEqual(list(self.fit(80, base, alone, slight, plate).begins), [0, 20, 50, 50])
        # Nothing at all lies under this one.
        self.assertEqual(list(self.fit(80, (box(0, 0, 40, 30), 0, 20), (box(5, 31, 15, 39), 50, 80)).begins), [0, 0])

    def test_what_is_held_from_the_side_stays_up(self):
        towers = [(box(0, 0, 14, 40), 0, 90), (box(26, 0, 40, 40), 0, 90)]
        bridge, bay = (box(14, 10, 26, 20), 40, 60), (box(18, 20, 24, 28), 45, 55)
        self.assertEqual(list(self.fit(90, *towers, bridge, bay).begins), [0, 0, 40, 45])

    def test_a_building_of_which_nobody_knows_the_height_is_left_as_it_is(self):
        self.fit(np.nan, (box(0, 0, 10, 40), 0, 8))
        area, high = self.left()
        self.assertEqual((area, np.isnan(high)), (1600, True))

    def test_the_recipe_holds_what_came_of_it(self):
        with tempfile.TemporaryDirectory() as folder:
            folder = Path(folder)
            lay_town(folder)
            plots = [("tower", box(-200, 100, -160, 140)), ("house", box(-100, 100, -60, 140))]
            told = {"height": 180.0, "roof_shape": "dome"}
            lay(folder, "building", [{"id": name, "shape": plot, **told} for name, plot in plots])
            its = lambda name, **told: {"building_id": name, "roof_shape": "flat", **told}
            wing = its("house", shape=box(-100, 100, -90, 140), height=9.0)
            lay(folder, "building_part", [its("tower", shape=box(-190, 105, -170, 130), height=178.0), wing])
            raw = Raw(folder, json.loads((folder / "place.json").read_text()), 900, folder, 900)
            raw.open("building", "building_part")
            _, records, counts = buildings_of(Square(raw, 0), raw.grid("ground"), REGIONS[raw.kit])
        found = [(round(shapely.Polygon(one["outline"]).area, -1), "roof height" in one) for one in records]
        self.assertEqual(sorted(found), [(400, False), (500, False), (1200, True), (1600, False)])
        self.assertEqual(counts["buildings that are the podium of their parts"], 1)
        self.assertEqual(counts["buildings that make room for a lower part"], 1)


class Walls(unittest.TestCase):
    def walls(self, wide, high, made_of="", kind="", is_old=False):
        many = 400
        solids = {"class": np.full(many, kind), "subtype": np.full(many, "")}
        solids |= {"facade_material": np.full(many, made_of), "whose": np.arange(many)}
        area, tops = np.full(many, 14.0 * wide), np.full(many, high)
        return set(walls_of(solids, area, np.full(many, wide), tops, np.zeros(many), Luck(np.arange(many)), is_old))

    def test_a_low_house_with_a_narrow_front_is_of_brick(self):
        self.assertEqual(self.walls(6.0, 17.7), {"punched"})
        self.assertEqual(self.walls(6.0, 17.7, "glass"), {"glass"})
        self.assertEqual(self.walls(18.0, 17.7), {"punched", "ribbon", "glass"})
        self.assertIn("glass", self.walls(6.0, 60.0))

    def test_an_old_house_has_walls_of_stone_or_brick_only(self):
        for high in (18.0, 60.0, 200.0):
            for kind in ("", "office", "apartments"):
                with self.subTest(high=high, kind=kind):
                    self.assertTrue({"glass", "ribbon"} & self.walls(30.0, high, kind=kind))
                    self.assertEqual(self.walls(30.0, high, kind=kind, is_old=True), {"punched", "piers"})
        self.assertEqual(self.walls(30.0, 60.0, "glass", is_old=True), {"glass"})
        self.assertEqual(self.walls(30.0, 8.0, kind="warehouse", is_old=True), {"works"})


class Squares(unittest.TestCase):
    """However a place is cut into squares, it is the same place."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.raw = self.folder / "raw"
        self.raw.mkdir()
        lay_crowded_town(self.raw)

    def gather(self, side, hands=2):
        recipes = self.folder / f"{side} by {hands}"
        command = [sys.executable, "-I", Path(__file__).with_name("gather.py"), self.raw, recipes, "--across", "900"]
        command += ["--apart", "20", "--square", str(side), "--hands", str(hands)]
        subprocess.run(command, check=True, capture_output=True)
        return recipes

    def test_the_size_of_the_squares_changes_nothing_that_can_be_seen(self):
        one, many = whole(self.gather(900)), whole(self.gather(170))
        order = lambda building: json.dumps(building, sort_keys=True)
        self.assertEqual(sorted(one["buildings"], key=order), sorted(many["buildings"], key=order))
        for name in ("heights", "styles", "evidence"):
            self.assertEqual(one[name], many[name])
        self.assertEqual([layer["name"] for layer in one["layers"]], [layer["name"] for layer in many["layers"]])
        for ours, theirs in zip(one["layers"], many["layers"]):
            with self.subTest(layer=ours["name"]):
                ways = [
                    sorted(json.dumps(way) for way in layer["shapes"] if "along" in way) for layer in (ours, theirs)
                ]
                self.assertEqual(*ways)
                # Each piece of the rim has its own few corners, so there they may part by the width of a hand.
                parted = shapely.symmetric_difference(ground_under(ours), ground_under(theirs))
                self.assertTrue(shapely.buffer(parted, -0.2).is_empty)
        crowds, others = ({crowd.pop("name"): crowd for crowd in ground["crowds"]} for ground in (one, many))
        [ferry], [other] = (its.pop("ferries")["groups"] for its in (crowds, others))
        self.assertEqual(crowds, others)
        self.assertLess(shapely.LineString(ferry["along"]).hausdorff_distance(shapely.LineString(other["along"])), 0.5)

    def test_the_number_of_hands_changes_nothing(self):
        self.assertEqual(every_file(self.gather(300, hands=1)), every_file(self.gather(300, hands=3)))

    def test_what_reaches_in_from_beyond_the_rim_is_there(self):
        lay(self.raw, "building", [])
        lay(self.raw, "building_part", [])
        # The middle of each lies outside of the ground, and that of the street outside of all squares as well.
        street = {"subtype": "road", "class": "residential", "shape": shapely.LineString([(-900, -20), (-430, -20)])}
        lay(self.raw, "segment", [street])
        lay(self.raw, "land", [{"class": "wood", "shape": box(300, 300, 480, 480)}])
        layers = {layer["name"]: ground_under(layer) for layer in whole(self.gather(300))["layers"]}
        self.assertTrue(layers["carriageways"].contains(box(-448, -21, -432, -19)))
        self.assertTrue(layers["wood"].contains(box(301, 301, 315, 315)))

    def test_an_earlier_run_leaves_nothing_behind(self):
        recipes = self.gather(300)
        before = every_file(recipes)
        (recipes / "ground" / "009-009.json").write_text("[]")
        self.assertEqual(before, every_file(self.gather(300)))


def ground_under(layer):
    """All that a layer covers."""
    return shapely.union_all(covered(layer["shapes"]))


class Pieces(unittest.TestCase):
    def test_what_stands_at_a_kerb_keeps_clear_of_a_crossing(self):
        """A street 10 m wide that one of 8 m crosses: nothing stands within 5.5 m of the kerbs of the other."""
        ways = [(10, [(0, 0), (50, 0), (120, 0)]), (8, [(50, -60), (50, 0), (50, 60)])]
        streets = [Street(np.array(xy, float), "residential", "side", False, wide, 3, 20) for wide, xy in ways]
        blocks = blocks_of(streets, [], lines_of(streets), back=5.5)
        ends = [[round(float(end), 1) for end in (block.coords[0][at], block.coords[-1][at])] for at, block in blocks]
        self.assertEqual(ends, [[0, 40.5], [59.5, 120], [-60, -10.5], [10.5, 60]])

    def test_a_street_has_crowds_as_far_as_the_ground_shows_it(self):
        """The ground shows the first 200 m of one street. The middle of another, which it leaves out, lies on it."""
        lines = [np.array([(0, 150), (0, -100)], float), np.array([(-50, 0), (50, 0)], float)]
        streets = [Street(xy, "residential", "side", True, 12, 3, 20) for xy in lines]
        shape = {"along": [[0, -100], [0, 100]], "width": 12}
        [shown] = Town(None, [], [{"name": "carriageways", "shapes": [shape]}]).shown(streets)
        self.assertEqual(shown.xy.tolist(), [[0, 100], [0, -100]])

    def test_pieces_without_holes_cover_the_same_ground(self):
        holes = [box(10 * at + 2, 10 * row + 3, 10 * at + 7, 10 * row + 8) for at in range(9) for row in range(7)]
        whole = shapely.difference(box(0, 0, 90, 70), shapely.union_all(holes))
        pieces = without_holes(whole)
        self.assertFalse(any(piece.interiors for piece in pieces))
        self.assertAlmostEqual(shapely.union_all(pieces).symmetric_difference(whole).area, 0, places=6)
        self.assertLess(sum(piece.area for piece in pieces), whole.area * 1.2)


class TheBareGround(unittest.TestCase):
    """A slope that rises toward the east, with the sea in the west, a hollow under a house, and one under no house."""

    def test_only_the_building_site_is_filled_and_the_sea_is_level(self):
        size, step = 160, 1e-4
        west, north = LON - size / 2 * step, LAT + size / 2 * step
        lon = west + (np.arange(size) + 0.5) * step
        lat = north - (np.arange(size) + 0.5) * step
        places = AROUND.of(np.stack([np.tile(lon, size), np.repeat(lat, size)], 1))
        east, up = places.T.reshape(2, size, size)
        slope = 10 + east / 50
        in_site = (np.abs(east - 100) < 45) & (np.abs(up - 100) < 45)
        in_dell = (np.abs(east - 100) < 45) & (np.abs(up + 150) < 45)
        at_sea = east < -250
        heights = np.where(at_sea, np.where(up > 0, -1.4, 0.6), slope - 8 * in_site - 8 * in_dell)
        survey = {
            "height_dm": np.round(heights * 10).astype(np.int16),
            "west": west,
            "north": north,
            "step_lon": step,
            "step_lat": step,
        }
        place = {"w": -345, "e": 345, "s": -345, "n": 345}
        shapes = [shapely.box(-400, -400, -250, 400)], [shapely.box(50, 50, 150, 150)]
        ground, sites = bare_ground(survey, place, AROUND, *map(np.array, shapes))

        def at(x, y):
            return ground[int((345 - y) // 15), int((x + 345) // 15)]

        self.assertEqual(ground.shape, (46, 46))
        self.assertEqual(sites, 1)
        self.assertEqual({at(-300, 200), at(-300, -200)}, {0})
        self.assertAlmostEqual(at(200, 0), 14, delta=0.5)
        self.assertGreater(at(100, 100), 10.5)
        self.assertLess(at(100, -150), 5)


if __name__ == "__main__":
    unittest.main()
