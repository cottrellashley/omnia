"""
How a building stands of which a map tells some parts as well.

A map gives one height for the outline of a whole building, and that is most often the one of its highest part. Beside
it stand its parts, each with an outline and a height of its own, and with the height that it begins at. Drawn as they
come, a slender tower would vanish in a slab as wide as its plot, and the top of a tower would hang in the air. So here
the outline gives way wherever a part says otherwise, and whatever hangs is set on something.
"""

from collections import defaultdict

import numpy as np
import shapely

# A building is told by its parts where these cover more than this share of it.
TOLD_BY_PARTS = 0.6

# A part that begins less than so many metres up may well hang: a roof on posts, or a way through. Higher up it stands
# on something, unless it is an ornament of so few square metres, or a plate no thicker than so many metres.
HANGS, ORNAMENT, PLATE = 8, 30, 5
# Under one that begins higher than this, the ground is open.
OPEN = 2
# Two heights that lie no further apart than this are the same one, told by two people. A part is inside of what stands
# there when it is covered to this share.
SAME, INSIDE = 1.5, 0.9
# A part lies on another one that is under more than this share of it, and hangs on one that is no further beside it than
# so many metres. So a bridge between two towers stays where it is.
UNDER, BESIDE = 0.01, 0.5
# Where the parts that nothing carries cover more than this share of a building, it goes up to them as a whole. A part so
# large needs something under it, and no house next door holds it.
LARGE = 0.3

# A building higher than this seldom fills its plot. Where its parts reach nearly its height and cover some of it, they
# are the towers, and all the rest is what they stand on.
TOWER, NEARLY, SOME = 100, 0.75, 0.2
# What towers stand on is no higher than this share of them. Where nobody has told how high, it has so many floors.
STAND, FLOORS = 0.4, 5

# A piece that is left of an outline and is narrower than this, in metres, is a slip of whoever drew it.
SLIP = 1.5


class Parts:
    """
    The outlines of buildings, fitted to their parts, and the parts to them.

    `high` says how high each outline is, and `begins` and `ends` tell of the parts. NaN stands for an end that nobody
    has told. `owner` gives the building of each part, or -1. `near` finds what stands next to a part and belongs to
    others: the shapes, and where each of them begins and ends.
    """

    def __init__(self, outlines, high, parts, begins, ends, owner, floor, near):
        self.outlines, self.high = outlines.copy(), high.copy()
        self.parts, self.begins, self.ends = parts, begins.copy(), ends
        self.floor, self.near, self.nearby = floor, near, {}
        # Whether the parts stand for an outline, so that nothing of it is left. Whether it is the podium of its parts,
        # and whether it has made room for some.
        self.is_told, self.is_podium, self.is_cut = np.zeros((3, len(outlines)), dtype=bool)
        # Whether a part lies inside of its outline, so that nobody would ever see it.
        self.is_inside = np.zeros(len(parts), dtype=bool)
        by_owner = defaultdict(list)
        for part in np.flatnonzero(owner >= 0):
            by_owner[owner[part]].append(part)
        for at, its in by_owner.items():
            self._fit(at, np.array(its))

    def _fit(self, at, its):
        area, high = max(shapely.area(self.outlines[at]), 1), self.high[at]
        share = shapely.area(shapely.intersection(shapely.union_all(self.parts[its]), self.outlines[at])) / area
        if share > TOLD_BY_PARTS:
            hanging = self._hanging(its, LARGE * area)
            if shapely.area(shapely.union_all(self.parts[hanging])) > LARGE * area:
                self._stand(at, its, min(self.begins[hanging]), is_podium=True)
            else:
                self.is_told[at] = True
        elif high > TOWER and share > SOME and np.nanmax(self.ends[its], initial=0) > NEARLY * high:
            lower = self.ends[its[self.begins[its] < HANGS]]
            told = lower[lower < STAND * high]
            self._stand(at, its, max(told, default=FLOORS * self.floor), is_podium=True)
        elif not np.isnan(high):
            self._stand(at, its, high)
        self._settle(at, its[~self.is_inside[its]], LARGE * area)

    def _stand(self, at, its, high, is_podium=False):
        """Lets an outline stand so high, but not where a part says that there is less: a low wing, or a way through."""
        self.high[at], self.is_podium[at] = high, is_podium
        begins, ends = self.begins[its], self.ends[its]
        less = its[(begins < HANGS) & ((begins > OPEN) | (ends < high - SAME))]
        if len(less):
            left = shapely.difference(self.outlines[at], shapely.union_all(self.parts[less]))
            wide = shapely.buffer(left, -SLIP / 2, join_style="mitre")
            left = shapely.intersection(shapely.buffer(wide, SLIP / 2, join_style="mitre"), left)
            if shapely.area(left) < 4:
                self.is_told[at], self.is_podium[at] = True, False
                return
            self.outlines[at], self.is_cut[at] = left, True
        covered = shapely.area(shapely.intersection(self.parts[its], self.outlines[at]))
        self.is_inside[its] = (covered > INSIDE * shapely.area(self.parts[its])) & ~(ends > high + SAME)

    def _settle(self, at, its, large):
        """Lets each part that still hangs go down to the highest thing under it, or to the ground."""
        own = [] if self.is_told[at] else [(self.outlines[at], 0, self.high[at])]
        while len(hanging := self._hanging(its, large, own)):
            part = hanging[np.argmin(self.begins[hanging])]
            begins = self.begins[part]
            under = [*own, *zip(self.parts[its], self.begins[its], self.ends[its])]
            tops = [top for shape, _, top in under if top < begins and self._lies_on(part, shape)]
            self.begins[part] = max((top for top in tops if top < begins - SAME), default=0)

    def _hanging(self, its, large, own=()):
        """Which parts of a building hang, though they should stand on something."""
        begins, ends, area = self.begins[its], self.ends[its], shapely.area(self.parts[its])
        is_slight = (area < ORNAMENT) | ((ends - begins < PLATE) & (area < large))
        is_held = (begins < HANGS) | is_slight
        for i in np.flatnonzero(~is_held):
            is_held[i] = self._is_held(its[i], its, area[i] > large, own)
        # What is held holds what is fast to its side.
        while True:
            free = np.flatnonzero(~is_held)
            holds = is_held & ~is_slight
            more = [i for i in free if self._is_beside(its[i], its[holds & (begins < ends[i]) & (ends > begins[i])])]
            if not more:
                return its[free]
            is_held[more] = True

    def _is_held(self, part, its, is_large, own):
        """Whether something that begins further down carries a part, or holds it from the side."""
        begins = self.begins[part]
        if part not in self.nearby:
            self.nearby[part] = [*zip(*self.near(part))]
        fellows = [*own, *((self.parts[other], self.begins[other], self.ends[other]) for other in its if other != part)]
        for others, holds_it in ((fellows, True), (self.nearby[part], not is_large)):
            for shape, foot, top in others:
                # One of which nobody has told the height may well reach up to it.
                if foot >= begins or top < begins - SAME:
                    continue
                if self._lies_on(part, shape):
                    return True
                if holds_it and top > begins + SAME and shapely.distance(shape, self.parts[part]) < BESIDE:
                    return True
        return False

    def _is_beside(self, part, others):
        return bool((shapely.distance(self.parts[others], self.parts[part]) < BESIDE).any())

    def _lies_on(self, part, shape):
        own = self.parts[part]
        return shapely.area(shapely.intersection(shape, own)) > UNDER * shapely.area(own)
