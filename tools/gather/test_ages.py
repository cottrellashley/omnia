"""
Lays out the crowds of a small town that is made up, at every date, and holds them against what its recipe says.

    python tools/gather/test_ages.py

`npm run verify` does not run this, for the same reason as `test_gather.py`.
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
import shapely

from afloat import SHORT, afloat
from ages import CLOTHES, Streets, lamps, left_cars, people, told_shares, vehicles
from by_date import BEGAN, DATES, FIRST, LAST, TownByDate, lasting, year_of
from plane import Plane

PEOPLE = {"Old Town": [[1624, 40], [1800, 6000], [1900, 60000], [2026, 40000]]}
# A street from 1700 on, one from 1880 on that runs on from it, and a river with a short pier and a long one.
STREET = [[0, 0], [900, 0]]
LATER = [[900, 0], [1800, 0]]
NOBODY = {"cars on rails": {"Old Town": [{"on": ["High Street"], "years": [1850, 1890, 1935]}]}, "omnibuses": {}}


def box(west, south, east, north):
    return [[west, south], [east, south], [east, north], [west, north]]


def recipe():
    houses = [
        {"outline": box(x, y, x + 12, y + 12), "height": 9, "life": {"start": "1700" if x < 900 else "1880"}}
        for x in range(0, 1800, 20)
        for y in (-40, 20)
    ]
    return {
        "layers": [
            {
                "name": "streets of stone",
                "shapes": [
                    {"along": STREET, "width": 16, "life": {"start": "1700"}},
                    {"along": LATER, "width": 16, "life": {"start": "1880"}},
                ],
            },
            {"name": "water", "shapes": [{"outline": box(-3000, -3000, 5000, -200)}]},
            {
                "name": "piers",
                "shapes": [
                    {"outline": box(100, -220, 108, -200), "life": {"start": "1650", "end": "1750"}},
                    {"outline": box(500, -320, 512, -200), "life": {"start": "1820", "end": "1900"}},
                ],
            },
        ],
        "buildings": houses,
    }


class Ages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "ground").mkdir()
            (Path(folder) / "ground" / "000-000.json").write_text(json.dumps([recipe()]))
            lands = {"Old Town": shapely.box(-2000, -1000, 4000, 1000)}
            cls.town = TownByDate(Path(folder), lands, PEOPLE)
        cls.streets = Streets(cls.town, lambda places: np.full(len(places), "High Street", object))
        whole = {"along": [STREET[0], LATER[1]]}
        cls.walked = people(cls.streets, [{**whole, "aside": [-7, 7], "apart": 12, "speed": 1.4}])
        cls.driven = vehicles(cls.streets, [{**whole, "aside": [2], "apart": 40, "speed": 10}], NOBODY)

    def years(self, groups):
        """From when to when each group is there, with the middle of its line."""
        for told in groups:
            life = told.get("life", {})
            middle = float(np.mean([x for x, _ in told["along"]]))
            yield year_of(life.get("start"), FIRST), year_of(life.get("end"), LAST), middle

    def test_a_life_says_when_it_begins(self):
        self.assertEqual(lasting(FIRST, LAST), {})
        self.assertEqual(lasting(FIRST, 1800), {"life": {"start": BEGAN, "end": "1800"}})
        self.assertEqual(lasting(1700, LAST), {"life": {"start": "1700"}})

    def test_a_share_that_changes_nothing_is_not_told(self):
        at, share = np.array([1700, 1750, 1800, 1850, 1900]), np.array([0.2, 0.2, 1, 1, 1])
        told = told_shares(at, share, range(5))
        self.assertEqual(told, [{"date": "1750", "share": 0.2}, {"date": "1800", "share": 1}])

    def test_the_people_that_were_counted_live_among_the_houses(self):
        heads = self.town.heads(np.array([[450, 0], [1350, 0], [450, 700]]))
        in_1800 = list(DATES).index(1800)
        self.assertGreater(heads[0, in_1800], 50)
        self.assertLess(heads[1, in_1800], 1)
        self.assertLess(heads[2].max(), 1)

    def test_nobody_goes_along_a_street_before_it_is_there(self):
        for groups in (*self.walked.values(), *self.driven.values()):
            for start, _, middle in self.years(groups):
                self.assertGreaterEqual(start, 1700 if middle < 900 else 1870)

    def test_the_clothes_of_one_time_follow_those_of_another(self):
        spans = []
        for name, *_ in CLOTHES:
            spans += [(start, end) for start, end, middle in self.years(self.walked[name]) if middle < 900]
        spans.sort()
        self.assertEqual((spans[0][0], spans[-1][1]), (1700, LAST))
        for (_, end), (start, _) in zip(spans, spans[1:]):
            self.assertEqual(end, start)

    def test_horses_give_way_to_cars(self):
        last_cart = max(end for _, end, _ in self.years(self.driven["carts"]))
        first_car = min(start for start, _, _ in self.years(self.driven["first cars"]))
        self.assertLess(first_car, last_cart)
        self.assertLessEqual(last_cart, 1932)
        rails = [(start, end) for start, end, middle in self.years(self.driven["horse cars"]) if middle < 900]
        self.assertEqual(set(rails), {(1850, 1890)})
        self.assertEqual({end for _, end, _ in self.years(self.driven["streetcars"])}, {1935})

    def test_a_flame_of_gas_burns_until_there_is_electric_light(self):
        lit = lamps(self.streets, [{"along": STREET, "aside": [-6, 6], "apart": 30}])
        ((gas, dark, _),) = self.years(lit["gas lamps"])
        ((bright, _, _),) = self.years(lit["lamps"])
        self.assertTrue(1762 <= gas < dark == bright < 1916)

    def test_nobody_leaves_a_car_in_the_street_before_there_are_any(self):
        left = left_cars(self.streets, [{"along": STREET, "aside": [6], "apart": 7}])
        ((first, change, _),) = self.years(left["first cars parked"])
        ((today, _, _),) = self.years(left["parked cars"])
        self.assertTrue(1916 <= first < change == today)

    def test_a_ship_lies_beside_its_pier_while_that_is_there(self):
        crowds = afloat(self.town, {"ferries": []}, Plane(0, 0))
        short = [told for told in crowds["sloops at rest"] if told["along"][0][0] < 300]
        self.assertEqual([told["life"] for told in short], [{"start": "1650", "end": "1750"}])
        line = shapely.LineString(short[0]["along"])
        self.assertAlmostEqual(line.length, SHORT["sloop"], delta=0.2)
        self.assertGreater(line.distance(shapely.box(100, -220, 108, -200)), SHORT["wide"] / 2)
        self.assertLess(line.bounds[3], -200)
        for told in crowds["ships at rest"]:
            self.assertGreaterEqual(year_of(told["life"]["start"], FIRST), 1820)
            self.assertLessEqual(year_of(told["life"]["end"], LAST), 1900)

    def test_a_boat_keeps_to_the_water(self):
        crowds = afloat(self.town, {"ferries": []}, Plane(0, 0))
        water = shapely.box(-3000, -3000, 5000, -200).buffer(1)
        self.assertIn("sloops", crowds)
        for groups in crowds.values():
            for told in groups:
                self.assertTrue(water.covers(shapely.LineString(told["along"])))


if __name__ == "__main__":
    unittest.main()
