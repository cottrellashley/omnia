"""What is usual in a region, where a map does not say it: how high houses are, and how walls and roofs look."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Wall:
    """A sort of wall: its material, the height of a floor, the way from one window to the next, and its colours."""

    material: str
    floor: float
    bay: float
    colours: tuple


@dataclass(frozen=True)
class Habits:
    # How high a floor is where nobody has said it, and the heights of a shed, a house, a block and a hall without any.
    floor: float
    heights: tuple
    # The share of houses, and of other low buildings, whose roof slopes, and how steeply it does so.
    sloped_houses: float
    sloped: float
    slope: float
    flat_roofs: tuple
    sloped_roofs: tuple
    walls: dict = field(repr=False)
    # What stands on a level roof, for each sort of wall under it: how high its rim is in metres, and how likely the houses of
    # lifts and stairs are, machines, and water tanks on legs.
    on_roofs: dict = field(default_factory=dict, repr=False)
    # The year from which on a house may have a wall of glass, steel fins, long bands of windows or bare slabs. One that is
    # known to be older has stone or brick there. None where such walls are no younger than any other.
    modern_since: int | None = None
    # What drives in its streets, by a name that the kit of the engine has.
    cars: str = "car"


_PANEL = ("#c9c5bc", "#a2a19c", "#b8b2a5", "#7d7872", "#d6d2c8", "#8f8a80")
_STONE = ("#cfc4ae", "#d8cfbd", "#b9ad97", "#c4b9a8", "#a99e8c", "#e0d8c8", "#b7a58c", "#c8b79c", "#9d9385")
_FINS = ("#a7a39b", "#4a4745", "#8d8880", "#d5d2c9", "#5c5149", "#bcb6aa")
_SLABS = ("#bdb5a8", "#c9bfb0", "#a8826a", "#d3cdc2", "#9a6f59", "#b7a48e", "#8c6a58")
_GLASS = ("#33424d", "#2a3841", "#4d5f68", "#5c6b70", "#222c33", "#415450", "#3a322b", "#6d7c84", "#26343c")
_WORKS = ("#8a6a58", "#9c8f80", "#b5ada0", "#77706a", "#a39a8c")
# fmt: off
_BRICK = (
    "#7c4a3b", "#8a5443", "#9c6650", "#6e4336", "#a97a60", "#b9967c",
    "#8d7263", "#c9b69f", "#74544a", "#936046", "#5f4038", "#d6cbb8",
)
_BOARDS = ("#d9d4c9", "#c7bba6", "#a8b0ae", "#8f8674", "#b8a58d", "#7e8a8c", "#e2ddd2", "#9a6b55")
_FLAT = (
    "#a9abab", "#c4c3be", "#4b4a4a", "#8b8880", "#9f968a",
    "#64625f", "#d5d3cc", "#76726c", "#7f7b74", "#b7b2a8",
)
_ANDEAN_BRICK = ("#a8694c", "#b5785a", "#c3b7a2", "#d8cdb8", "#e3dccb", "#c9a877", "#b98f63", "#9c6246")
_ANDEAN_PLASTER = ("#e6dfd0", "#ded3bd", "#cdb58f", "#d9c39a", "#efe9dd", "#c4a582", "#b5795a", "#d3cbbd")
# fmt: on


def _walls(brick, house):
    return {
        "plain": Wall("concrete", 3.4, 3.0, _PANEL),
        "punched": Wall("brick", 3.25, 2.35, brick),
        "piers": Wall("stone", 3.75, 1.95, _STONE),
        "glass": Wall("glass", 4.05, 1.55, _GLASS),
        "ribbon": Wall("concrete", 3.85, 3.0, _PANEL),
        "fins": Wall("steel", 3.9, 1.6, _FINS),
        "slab": Wall("concrete", 2.95, 3.7, _SLABS),
        "works": Wall("concrete", 4.6, 4.2, _WORKS),
        "house": Wall("wood", 2.85, 2.7, house),
    }


def _on_roofs(**sorts):
    names = ("rim", "lifts", "plant", "tanks")
    return {sort: {name: told for name, told in zip(names, all_, strict=True) if told} for sort, all_ in sorts.items()}


# From which year on a town has any of these, and by how many years that may be off. All others were always there.
SINCE = {
    "ferries": (1850, 40),
    "great ferries": (1870, 40),
    "tugs": (1850, 20),
    "barges": (1890, 20),
    "yachts": (1910, 10),
    "cars": (1905, 5),
    "parked cars": (1920, 10),
    "lamps": (1885, 5),
}
# What these are made of. Of the others it is not known, or no recipe of a place says how that material looks.
MADE_OF = {"trees": "wood"} | dict.fromkeys(
    ("ferries", "great ferries", "tugs", "barges", "cars", "parked cars", "lamps"), "steel"
)

REGIONS = {
    "north-american-city": Habits(
        floor=3.5,
        heights=(6.0, 7.5, 10.5, 14.0),
        sloped_houses=0.55,
        sloped=0.0,
        slope=0.55,
        flat_roofs=_FLAT,
        sloped_roofs=("#4e4a47", "#6a625a", "#5a4a42", "#7a6f64", "#45474a"),
        walls=_walls(_BRICK, _BOARDS),
        # Stairs come out on nearly every roof that people may walk on. Water rises six floors by itself, so the houses of
        # stone and brick that are higher than that have a tank, and glass towers hide theirs inside.
        on_roofs=_on_roofs(
            punched=(0.6, 0.55, 0.2, 0.45),
            piers=(0.7, 0.9, 0.35, 0.65),
            slab=(0.7, 0.95, 0.2, 0.5),
            ribbon=(0.6, 0.9, 0.5, 0.2),
            fins=(0.7, 0.9, 0.6, 0),
            glass=(0.7, 0.9, 0.6, 0),
            plain=(0.4, 0.3, 0.3, 0),
            works=(0.5, 0.35, 0.6, 0.15),
            house=(0.35, 0, 0, 0),
        ),
        modern_since=1945,
        cars="car or cab",
    ),
    "andean-town": Habits(
        floor=2.8,
        heights=(3.2, 5.6, 6.8, 9.0),
        sloped_houses=0.62,
        sloped=0.62,
        slope=0.42,
        flat_roofs=("#a39c90", "#8f887c", "#b5aea1", "#c0b9ab", "#7f776c", "#9a7f6c"),
        sloped_roofs=("#9a5a3e", "#a8674a", "#8c5340", "#b07452", "#7d4b39", "#946a52"),
        walls=_walls(_ANDEAN_BRICK, _ANDEAN_PLASTER),
    ),
}
