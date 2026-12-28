# D-0005: Things, happenings, parts, templates and effects

- Date: 28 December 2026
- Status: accepted
- Decided by: the designer
- Raised by: review, blocking fix 3 (all three reviewers)

## Decision

**Three records sit above the ten kinds.**

| Record | Holds |
|---|---|
| A thing | Its id, its names by date, its life, its place and the frame that carries it, its parent, what it came from and what it became, what it is made of, its sources, its rights, how sure each fact is, its rank |
| A happening | Its id, a moment or a span, where it was (a thing, a place, or everywhere), its rank, its sources and rights, what shows it, what it changes, what it begins and what it ends |
| A part | One of the ten kinds, with its data |

A thing or a happening may have many parts, or none. A great extinction has a span, a rank and sources, and no picture of its own.

**A template turns what an author knows into parts.** It covers one sort of subject: a river, a road, a building, a town, a coast, a forest, an impact, a planet. A template is data plus a small pure program that runs only in the cook. It lives in `kit/templates`, carries a version, is written by the builders, and is reviewed as a kind is. It arrives with a sweep on the bench and a trial by somebody who did not write it. The first templates are a river, a building, a road, a coast, a crater and a route.

A new subject that an existing template covers is data. A new template is builders' work. Only a new kind is engine work.

**An effect lets one recipe act on another's ground.** A recipe may declare an effect on its host or on a sibling, with years. The first six are carve, flatten, cover, veil, gap and crater. The cook applies effects in a fixed order and records what depended on what.

**Shared ground has one rule.** What is known beats what is typical. A recipe may name what it replaces. A tie between two known claims stops the cook, and the message names both.

**Descent is a record.** What came from what, in what share, on which source. It stands without any happening, so a tree still holds when a happening is taken out.

**Authors hand in models.** The cook makes the form for the fixed angle. A picture painted by hand for that angle is an advanced option, made from a template that the bench gives out.

**Three forms live inside existing kinds**, so the count stays at ten.

| Form | Inside | Used for |
|---|---|---|
| A ribbon, with a width in metres on the ground | Lines | A river, a road, a wall |
| A labelled diagram | Specimen | Both ends of the ruler, and whatever lies below what has been measured |
| Things placed by rule | Prop and Swarm | Typical ground (D-0009), a forest, the houses of a town that no record lists |

**Rows may have no place.** A set of data is rows with a time and a source, and a place where there is one. A tree of descent has none.

## Why

The design said both that "a river uses four of these" kinds and that its author gives "its course, its width and its flow at each date, and nothing about the engine". Both cannot be true unless something turns the one into the other. An author who must choose which part of a river is a line, which is ground and which is a prop has had to learn the engine. That breaks the first goal of the project.

A happening had no record. Rank, the ticks on the line of time and the notice "passed" all need one. A river cuts a bed in ground it does not own, a building flattens what is under it, and a crater changes the Earth's maps from its date on. The design let one thing act on another only by light.

## What it gives up

The plain claim that adding a happening changes "only its own pages and the marks its parents hold". Promise 14 now names what else changes: the host's pages inside the place and years of a declared effect, and the directory pages over them.

## What it changes

`docs/design.md`: "The ten kinds of asset", the new section "Things, happenings and templates", "The engine knows kinds, and never things", promise 14. `docs/plan.md`: goal 1, the author's side, the exit of milestone 6. `contract/` in change 3. A new folder `kit/templates`.

## How it is tested

Gate 14 and the stranger's test of milestone 6: a stranger adds one subject from each template and one bare part of each kind, and nothing under `engine/` changes. A smaller form of that test ends milestone 1: an agent that has not read the engine adds a happening, a building and a set of data to a tiny world.
