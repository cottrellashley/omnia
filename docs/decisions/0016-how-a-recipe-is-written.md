# D-0016: How a recipe is written, and how it is refused

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. [D-0042](0042-what-counts-for-nothing-is-refused.md) adds to what is refused, and [D-0060](0060-small-pages-of-the-directory.md) keeps the first 32 digits of a name
- Decided by: the agent that built change 0003
- Raised by: change 0003. The design names the records and says what each holds. It leaves open how they are written, and what becomes of one that is wrong

## Decision

**A recipe is one document of YAML.** A file may hold many, with a line of three hyphens between two of them. The first field says what is described: a `release`, a `source`, a `thing`, a `happening`, a `part`, a `descent` or a `journey`. The two tiny worlds in `tests/worlds` show each of them.

**A source is a record of its own.** It holds a title, a licence and the credit that is owed. Every other record that states facts names its sources, and says of each how sure it is, in one of six words: measured, worked out, disputed, untested, example or made up. A line of evidence may speak for a few fields. At least one speaks for all the rest.

**What is not known is refused, and never passed over.** That holds for a field that no record has, a number out of its range, an id that nothing describes, a layer that no map has, and a kind that nothing draws yet.

**A message says what is wrong, where, and what to do.** It names the field as the recipe writes it, shows what was given, and says what to give instead: `"radius" is -5. Give metres, more than 0.` Each record is read alone first, and its faults are told together, each with its file and its line. Whether the records fit together is asked once all of them are sound.

**A happening owns nothing.** A thing carries its own life, and descent is a record of its own. A happening only names what it began and what it ended, and the dates have to agree. So any happening can be taken out, and the rest still holds.

**A layer of a map is always shown, or shown when asked.** Its recipe marks the second sort. A view names the layers that it asks for, and no others, so a link need not list the land and the ice.

**A link is written in words.** It gives the fields of a view one by one, as in `release=one&chosen=block:one/home&follows=body&stars=30,20&ground=12,30&width=40000000&date=9862,0`. A date stands as its two whole numbers. Every number has the fewest digits that give the very same number back.

**A page is named by the SHA-256 of what it holds,** in 64 digits.

**The package `yaml` reads the recipes,** at version 2.9.1. It is the first package that the contract uses.

## Why

- People write recipes and read them. YAML is plain, and it can hold comments.
- A field that is spelt wrong and passed over is a fact that is lost in silence.
- A fault often causes others. A thing whose dates cannot be read would also seem to outlive its parent, and that message would send its author to the wrong place.
- `yaml` knows where each value stood, which a message needs in order to name a line. It uses no other package, and its licence, ISC, asks only that its notice is kept.
- A browser works out SHA-256 by itself, so the loader needs no code of its own to check a page.

## What it gives up

- YAML can name a piece of a file and repeat it by that name. The check refuses this, because a recipe should say all that it means where it stands.
- A name made only of digits has to stand in quotes. The message says so.
- Looks and the styles of marks are only names so far. Nothing checks yet that they exist. A material has a record ([D-0110](0110-what-a-thing-is-made-of.md)).
- An effect says what it changes, where and when, and not yet how deep or how steep. That comes with the kind that draws it.
- A map on a globe holds outlines. Pictures come with the first outside data, in milestone 2.

## What it changes

`contract/`, with `yaml` in `package.json`. `biome.json` leaves the bad examples as they are, because they are wrong on purpose. `docs/design.md`: "The view", "Things, happenings and templates" and "The directory". `docs/plan.md`: "The repository". `docs/glossary.md`. `CONTRIBUTING.md`.

## How it is tested

- `tests/contract/bad` holds the bad examples. Each has the messages beside it that it must get, on the lines that they must name.
- Both tiny worlds pass, and pass again with any one happening taken out.
- 10,000 random views go to a link and back unchanged.
