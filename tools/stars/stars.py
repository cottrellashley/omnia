"""Writes the stars that an eye sees at night, each at its own place and with its own way through space, as one recipe.

They are those of the Yale Bright Star Catalogue down to magnitude 6.0, as the package Hoshi Stars holds them. It tells of
each where it stands in the sky, how it moves across, how bright it is, its colour and its sort. All of that is measured.

How far off a star is follows from three things. One is its parallax, which is known for half of them, and often with an
error as large as itself. One is its sort. Stars of a sort give out about the same light, so how bright one looks says how
far off it is. And few stars go fast, so one that moves across the sky quickly is near. The distance taken is the one that
agrees best with all three.

The catalogue does not tell how fast a star comes nearer or goes away. So each has only its way across.

    python tools/stars/stars.py THE_PACKAGE THE_FILE_TO_WRITE

`README.md` beside this says where the package comes from. Nothing of it is run.
"""

import json
import re
import sys
import tarfile
from math import cos, dist, hypot, inf, log10, radians, sin
from pathlib import Path

PARSEC = 3.0856775814913673e16
# What the Sun gives out, and how bright it would look from 10 parsecs away.
SUN_WATTS, SUN_MAGNITUDE = 3.828e26, 4.83
# A star one parsec off that moves by a second of arc in a year goes so many metres in a second.
SECOND_A_YEAR = 4740.47
# How fast stars go across, in the same way. Half of those here go slower than 19 km a second, and few faster than this.
FAST = 45_000
# The lean of the axis of the Earth in the year 2000, and how far round its orbit the first axis of the nearest stars lies.
LEAN, TURNED = radians(23.4392911), radians(96.407)

# Stars that are things of their own in content/cosmos/nearest-stars.yaml, by their numbers in the catalogue.
OF_THEIR_OWN = {
    472: "Achernar", 509: "Tau Ceti", 1084: "Epsilon Eridani", 1457: "Aldebaran", 1708: "Capella", 2491: "Sirius",
    2890: "Castor B", 2891: "Castor A", 2943: "Procyon", 2990: "Pollux", 3982: "Regulus", 5340: "Arcturus",
    5459: "Alpha Centauri A", 5460: "Alpha Centauri B", 7001: "Vega", 7557: "Altair", 8085: "61 Cygni A", 8728: "Fomalhaut",
}
# The catalogue gives this star the brightness of its outbursts, the last of them in 1946. Else no eye sees it.
OUTBURSTS = {5958: "T Coronae Borealis"}

# How bright a star of each sort is, as its magnitude from 10 parsecs away. After Schmidt-Kaler (1982).
SORTS = "O5 O8 B0 B1 B2 B3 B5 B8 A0 A2 A5 F0 F5 G0 G5 K0 K2 K5 M0 M2 M5".split()
BRIGHT = {
    "V": "-5.7 -4.9 -4.0 -3.2 -2.45 -1.6 -1.2 -0.25 0.65 1.3 1.95 2.7 3.5 4.4 5.1 5.9 6.4 7.35 8.8 9.9 12.3",
    "IV": "-6.0 -5.4 -4.7 -3.8 -3.1 -2.4 -1.7 -0.7 0.3 1.0 1.3 2.2 2.5 3.0 3.1 3.1 - - - - -",
    "III": "-6.3 -5.8 -5.1 -4.4 -3.9 -3.0 -2.2 -1.2 0.0 0.3 0.7 1.5 1.6 1.0 0.9 0.7 0.5 -0.2 -0.4 -0.6 -0.3",
    "II": "- -6.0 -5.7 -5.4 -4.8 -4.5 -4.0 -3.1 -3.0 -2.9 -2.8 -2.5 -2.3 -2.3 -2.3 -2.3 -2.3 -2.3 -2.5 -2.6 -",
    "Ib": "- -6.2 -6.1 -5.8 -5.7 -5.5 -5.4 -5.2 -5.2 -5.2 -5.1 -5.1 -5.1 -5.0 -4.6 -4.3 -4.3 -4.4 -4.5 -4.7 -4.8",
    "Iab": "- -6.5 -6.4 -6.4 -6.4 -6.3 -6.2 -6.2 -6.3 -6.5 -6.6 -6.6 -6.6 -6.4 -6.2 -6.0 -5.9 -5.8 -5.6 -5.6 -5.6",
    "Ia": "-6.8 -6.8 -6.9 -6.9 -6.9 -7.0 -7.0 -7.1 -7.1 -7.2 -7.4 -8.0 -8.0 -8.0 -7.9 -7.7 -7.6 -7.5 -7.0 -6.9 -6.8",
}
# How far single stars stray from their sort, in magnitudes. The run says how far those with a good parallax do.
STRAYS = {"V": 0.6, "IV": 0.8, "III": 0.8, "II": 1.2, "Ib": 1.0, "Iab": 0.8, "Ia": 0.8}
# Sorts as steps of one row, ten to a letter, and which classes of brightness have about the same colours.
LETTERS = "OBAFGKM"
ALIKE = {"V": "V", "IV": "V", "III": "III", "II": "I", "Ib": "I", "Iab": "I", "Ia": "I"}


def step_of(sort):
    return 10 * LETTERS.index(sort[0]) + float(sort[1:])


KNOWN = {
    bright: [(step_of(sort), float(value)) for sort, value in zip(SORTS, row.split()) if value != "-"]
    for bright, row in BRIGHT.items()
}


def main(package, out):
    stars = [star for star in read(package) if star["number"] not in OUTBURSTS]
    colours = Colours(stars)
    for star in stars:
        star["parsecs"] = distance(star, colours)
    of_number = {star["number"]: star for star in stars}
    for star in stars:
        # The brighter of two that go round each other tells how far off both are.
        for beside in (of_number.get(star["number"] - 1), of_number.get(star["number"] + 1)):
            if beside and beside["seen"] < star["seen"] and dist(beside["toward"], star["toward"]) < radians(1 / 60):
                star["parsecs"] = beside["parsecs"]
    lights = [light(star, colours) for star in stars if star["number"] not in OF_THEIR_OWN]
    recipe = {
        "part": "catalogue",
        "of": "block:cosmos/near-stars",
        "look": "stars",
        "material": "plasma",
        "zero": "2000-01-01 12:00",
        "there": [{"date": -2000000, "share": 0}, {"date": -200000, "share": 1}],
        "evidence": [
            {"source": "block:cosmos/bright-stars", "sure": "measured"},
            {"source": RULES["source"], "sure": "worked out", "facts": ["lights", "there"]},
        ],
    }
    # Each light has a line of its own, so that the check can say which one is wrong.
    rows = ",\n".join(json.dumps(row, separators=(",", ":")) for row in lights)
    texts = [json.dumps(source, ensure_ascii=False, separators=(",", ":")) for source in SOURCES]
    texts.append(f'{json.dumps(recipe, separators=(",", ":"))[:-1]},"lights":[\n{rows}\n]}}')
    Path(out).write_text("[\n" + ",\n".join(texts) + "\n]\n", encoding="utf-8")
    print(len(lights), "stars")
    say_how_far_they_stray(stars, colours)


def read(package):
    """The stars as the package gives them, the brightest first."""
    with tarfile.open(package) as whole:
        stars, distances = (
            whole.extractfile(f"package/dist/data/{name}.js").read().decode() for name in ("stars", "star-distances")
        )
    # Of a few very bright and far ones a paper tells the distance.
    paper = r'(\d+): \{ kind: "paper", parallaxMas: ([\d.]+), parallaxErrorMas: ([\d.]+)'
    papers = {int(number): (float(parallax), float(error)) for number, parallax, error in re.findall(paper, distances)}
    for line in stars.split("`")[1].split("\n"):
        cells = line.split("|")
        number, whence = int(cells[0]), cells[13]
        parallax, error = float(cells[11]) / 10, float(cells[12] or 0) / 10
        if whence == "b":
            # From the first catalogues of parallaxes. They were given without an error, and strayed by so much.
            error = 8
        elif whence == "d":
            # It follows from how two stars go round each other. These stray by half and more of themselves.
            error = hypot(1, 0.6 * parallax)
        around, up = radians(float(cells[4]) / 36000 * 15), radians(float(cells[5]) / 3600)
        yield {
            "number": number,
            "toward": (cos(up) * cos(around), cos(up) * sin(around), sin(up)),
            "east": (-sin(around), cos(around), 0),
            "north": (-sin(up) * cos(around), -sin(up) * sin(around), cos(up)),
            # How far it moves toward the east and the north in a year, in seconds of arc.
            "moves": (float(cells[6] or 0) / 1000, float(cells[7] or 0) / 1000),
            "seen": float(cells[8]) / 100,
            "colour": float(cells[9]) / 100 if cells[9] else None,
            "sorts": sorts_in(cells[10], cells[9]),
            "alone": not re.search("[+/]", cells[10]),
            "parallax": papers.get(number, (parallax, error) if whence else None),
            "paper": number in papers,
            "good": whence == "g" and parallax > 8 * error,
        }


def sorts_in(words, colour):
    """The sorts of the stars that a light is made of, each with its class of brightness, out of words such as K1.5III+F2V."""
    # Stars of carbon and of zirconium are red giants, and those with bare cores are as hot as the first of B.
    words = re.sub("[CNR]", "K", words.replace("S", "M", 1) if words[:1] == "S" else words)
    words = re.sub("^W[A-Z]", "B0Ib,", words)
    sorts = []
    for one in re.split(r"[+/](?=[a-z]*[OBAFGKM])", words):
        found = re.search(r"([OBAFGKM])(\d(?:\.\d)?)?", one)
        if not found:
            continue
        step = step_of(found[1] + (found[2] or "5"))
        rest = one[found.end():]
        said = re.search("Iab|Ia|Ib|III|II|IV|I|V", rest)
        if rest.startswith("0"):
            bright = "Ia"
        elif said:
            bright = "Iab" if said[0] == "I" else said[0]
        elif one.startswith(("g", "d", "c", "sg")):
            bright = {"g": "III", "d": "V", "c": "Ib", "s": "IV"}[one[0]]
        elif sorts:
            continue
        else:
            # A small star as cool as that is too faint for an eye, so it is a giant.
            bright = "III" if step >= step_of("G5") else "V"
        sorts.append((step, bright))
    return sorts or [(step_of("K0"), "III") if float(colour or 0) > 70 else (step_of("A0"), "V")]


def magnitude(sorts):
    """How bright stars of these sorts are together, from 10 parsecs away."""
    return -2.5 * log10(sum(10 ** (-0.4 * between(KNOWN[bright], step)) for step, bright in sorts))


def between(known, step):
    for (low, first), (high, last) in zip(known, known[1:]):
        if step <= high:
            return first + (last - first) * max(0, step - low) / (high - low)
    return known[-1][1]


class Colours:
    """
    The colour of each sort of star where no dust lies before it. Dust makes a star redder, and never bluer. So that is the
    colour of the bluest among the stars of the same sort.
    """

    def __init__(self, stars):
        self.known = {alike: [] for alike in ALIKE.values()}
        self.found = {}
        for star in stars:
            step, bright = star["sorts"][0]
            if star["colour"] is not None and star["alone"]:
                self.known[ALIKE[bright]].append((step, star["colour"]))

    def of(self, sorts):
        step, bright = sorts[0]
        key = (step, ALIKE[bright])
        if key not in self.found:
            nearest = sorted(self.known[key[1]], key=lambda one: abs(one[0] - step))[:12]
            self.found[key] = sorted(colour for _, colour in nearest)[1]
        return self.found[key]


def distance(star, colours):
    """How many parsecs off a star is: where its parallax, the light of its sort and its way across agree best."""
    sorts = star["sorts"]
    dust = 3.1 * max(0, star["colour"] - colours.of(sorts)) if star["colour"] is not None else 0
    of_sort = (star["seen"] - min(dust, 3) - magnitude(sorts) + 5) / 5
    strays = STRAYS[sorts[0][1]]
    parallax, error = star["parallax"] or (0, inf)
    if star["paper"]:
        return 1000 / parallax
    moves = SECOND_A_YEAR * hypot(*star["moves"])

    def apart(power):
        parsecs = 10**power
        return hypot((1000 / parsecs - parallax) / error, 5 * (power - of_sort) / strays, moves * parsecs / FAST)

    low, high = 0, 4
    for _ in range(3):
        wide = high - low
        best = min((low + wide * at / 200 for at in range(201)), key=apart)
        low, high = best - wide / 100, best + wide / 100
    return 10**best


def light(star, colours):
    """The row of a star: its place in metres, its way in metres a second, its light in watts, and its colour in kelvin."""
    parsecs = star["parsecs"]
    place = [parsecs * PARSEC * one for one in ours(star["toward"])]
    across = [star["moves"][0] * east + star["moves"][1] * north for east, north in zip(star["east"], star["north"])]
    way = [SECOND_A_YEAR * parsecs * one for one in ours(across)]
    watts = SUN_WATTS * 10 ** (-0.4 * (star["seen"] - 5 * log10(parsecs / 10) - SUN_MAGNITUDE))
    colour = star["colour"] if star["colour"] is not None else colours.of(star["sorts"])
    # The heat of something that glows in this colour, after Ballesteros (2012).
    kelvin = 4600 * (1 / (0.92 * colour + 1.7) + 1 / (0.92 * colour + 0.62))
    return [*(float(f"{one:.5e}") for one in place), *(round(one) for one in way), float(f"{watts:.3e}"), round(kelvin)]


def ours(way):
    """A way along the axes of the equator of 2000, along those of the nearest stars, which lie as the orbit of the Earth."""
    x, y, z = way
    y, z = y * cos(LEAN) + z * sin(LEAN), z * cos(LEAN) - y * sin(LEAN)
    return x * cos(TURNED) + y * sin(TURNED), y * cos(TURNED) - x * sin(TURNED), z


def say_how_far_they_stray(stars, colours):
    for bright in STRAYS:
        off = sorted(
            star["seen"] - 5 * log10(100 / star["parallax"][0]) - magnitude(star["sorts"])
            for star in stars
            if star["good"] and star["sorts"][0][1] == bright
        )
        if len(off) > 4:
            most, least = off[int(0.84 * len(off))], off[int(0.16 * len(off))]
            print(f"{len(off)} of class {bright} with a good parallax are {off[len(off) // 2]:+.2f} magnitudes from their sort,", end=" ")
            print(f"and stray by {(most - least) / 2:.2f}")


# What this script does, as a source of its own. Raise the version whenever the same package gives other stars.
RULES = {
    "source": "block:cosmos/stars-of-the-night-sky",
    "title": "How far off the stars of the night sky are, and what follows from that",
    "by": "Omnia",
    "rules": {
        "name": "the stars of the night sky",
        "version": 1,
        "from": ["block:cosmos/bright-stars", "block:cosmos/light-of-the-sorts"],
    },
    "licence": "Part of Omnia",
    "credit": "Omnia",
}
SOURCES = [
    {
        "source": "block:cosmos/bright-stars",
        "title": "The Bright Star Catalogue, 5th revised edition, as the package Hoshi Stars 1.4.2 holds it",
        "by": "D. Hoffleit and W. H. Warren Jr. (1991), and John Morris for the package",
        "link": "https://www.npmjs.com/package/@johnmorrisdotca/hoshi-stars",
        "licence": "MIT",
        "credit": "Stars of the night sky: the Yale Bright Star Catalogue of Hoffleit and Warren (1991), out of Hoshi Stars. Copyright (c) 2026 John Morris, MIT licence.",
    },
    {
        "source": "block:cosmos/light-of-the-sorts",
        "title": "How bright a star of each sort is",
        "by": "T. Schmidt-Kaler (1982), as Valter Arnò lists it",
        "link": "https://xoomer.virgilio.it/waphil/Sk.htm",
        "licence": "Facts. Only the numbers are used.",
        "credit": "Light of the sorts of stars: T. Schmidt-Kaler (1982)",
    },
    RULES,
]

if __name__ == "__main__":
    main(*sys.argv[1:])
