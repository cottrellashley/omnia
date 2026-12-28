# D-0106: A building takes its years from the map id

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent working on change 0015
- Raised by: the owner's request to open one place at different dates, with dated records taking precedence

## Decision

The map importer accepts a register of years beside the outlines. Each lifetime has a distinct map id. A record can name both its start and its end. The parts take the same years, even where they stand at different heights. A building without a known start first appears at the survey year. Without a register the whole map still lasts as long as the town.

The importer draws the small variations of a building from that id. A roof takes colour from the satellite picture only if it stood in the year of the picture. A vanished wall has no say in the width of today's street.

## Why

The outline alone cannot tell a hall from the flats that took its place. A number in a list changes whenever a row is added ahead of it. An id can hold both the dates and the choice of appearance steady, as [D-0029](0029-the-laws-are-authored-once.md) asks. The cook already puts a lifetime on each building [on its page](0105-buildings-on-pages.md).

## What it gives up

A record can first appear later than the building did. Two changes within one year need finer dates than this importer takes. Missing buildings stay missing. Earlier streets, shorelines, heights and styles need evidence of their own. Changing the source ids can change the appearance. A fresh import of an undated map can therefore look different from one made with row numbers.

## What it changes

Only `tools/gather` reads the [optional register](../../CONTRIBUTING.md#when-buildings-change). It writes the existing [ground recipe](0100-a-piece-of-ground.md), including the source of the years. The register stays with the raw data. No new field travels to the visitor.

## How it is tested

`python tools/gather/test_gather.py` replaces a building on its own plot, changes the light, reverses the rows and adds a vanished neighbour. It also drops every building before the town starts. These checks support [gates 1, 2, 14 and 22](../gates.md). The cook's own test, `tests/cook/buildings.test.ts`, reads the dates back from both tiny worlds.
