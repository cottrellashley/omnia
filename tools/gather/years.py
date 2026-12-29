"""Join dated evidence to map ids before turning a building into one or more stays."""

import json
import math
import re
from dataclasses import dataclass


@dataclass
class BuildingYears:
    source: dict
    observed: int
    since: int
    intervals: dict

    def standing(self, name, year):
        """Use the original dates here, even if the town starts after the picture was taken."""
        start, end = self.intervals.get(name, (self.observed, None))
        return start <= year and (end is None or year < end)

    def built(self, name):
        """The year in which it was built, and NaN where nobody has said it."""
        return self.intervals[name][0] if name in self.intervals else math.nan

    def is_gone(self, name):
        """Whether it has ended by now, so that nothing of today has to leave room for it."""
        return self.intervals.get(name, (self.observed, None))[1] is not None

    def life(self, name):
        """None means outside the town's dates. An empty record lasts as long as the town."""
        start, end = self.intervals.get(name, (self.observed, None))
        if end is not None and end <= self.since:
            return None
        if start <= self.since and end is None:
            return {}
        life = {"start": max(self.since, start)}
        if end is not None:
            life["end"] = end
        return life


def read_years(folder, since, latest):
    """Without the optional file, the original single-map input keeps its meaning."""
    path = folder / "building-years.json"
    if not path.exists():
        return None

    def refuse(message):
        raise SystemExit(f"{path}: {message}")

    def year(value, field):
        if type(value) is not int or value > latest:
            refuse(f"Give {field} as a whole year whose middle has passed, {latest} or earlier.")
        return value

    try:
        data = json.loads(path.read_text())
    except json.JSONDecodeError as error:
        refuse(f"Correct the JSON on line {error.lineno}. {error.msg}.")
    if not isinstance(data, dict) or not isinstance(data.get("years"), list):
        refuse('Give an object with a "years" list.')
    if data.keys() - {"observed", "source", "years"}:
        refuse('Use only "observed", "source" and "years" at the top of the file.')
    year(since, "the first year of the town (--since)")
    observed = year(data.get("observed"), "the year the buildings were observed")
    source = data.get("source")
    if not isinstance(source, dict) or not all(
        isinstance(source.get(key), str) and source[key].strip() for key in ("title", "licence", "credit")
    ):
        refuse('Give the "source" of the years with a title, licence and credit.')
    if source.keys() - {"title", "by", "link", "licence", "credit"}:
        refuse('Use only "title", "by", "link", "licence" and "credit" in the source.')
    for key in ("by", "link"):
        if key in source and (not isinstance(source[key], str) or not source[key].strip()):
            refuse(f'Give "{key}" in the source as text or leave it out.')
    if "link" in source and not re.fullmatch(r"https?://\S+", source["link"]):
        refuse("Give a link to the source without spaces, starting with https:// or http://.")
    intervals = {}
    for at, row in enumerate(data["years"], 1):
        where = f'entry {at} of "years"'
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"].strip():
            refuse(f"Give the map id of the building in {where}.")
        name = row["id"]
        if name in intervals:
            refuse(f'{where} repeats "{name}". Give each lifetime a different map id.')
        if row.keys() - {"id", "start", "end"}:
            refuse(f'Use only "id", "start" and "end" in {where}.')
        start = year(row.get("start", observed), f"the start in {where}")
        end = year(row["end"], f"the end in {where}") if "end" in row else None
        if end is not None and end <= start:
            refuse(f'In {where}, give "{name}" a start earlier than its end. A missing start uses {observed}.')
        intervals[name] = start, end
    return BuildingYears(source, observed, since, intervals)
