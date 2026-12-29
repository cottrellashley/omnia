# Handing on: the format in which worlds are described

State of 29 December 2026, 06:20 UTC. For an agent or a person who goes on with the contract and has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first, then [contract-gaps.md](../contract-gaps.md).

The contract is what a recipe, a page of the cook and a view may say. It lies in `contract/`, uses nothing else of ours, and stays at version 0 until milestone 1 ends. [Change 0019](../changes/0019-what-a-recipe-could-not-say.md) closes its gaps one by one. This page says how far that came, and what to do next. The streets and houses of a typical town have [a page of their own](typical-towns.md).

## What the owner wants from it

The owner cut the list of gaps short on 28 December: only what serves one whole slice counts, from the Big Bang to the satellite view, and from there all through New York (R60, R63). The words that shape the contract most:

- One tree that changes over time. Each node has a flow of time and a scale of its own, and a node can be put between any two others (R45).
- What stands at a place on a date is a function of the facts of today, dated records, a date and a set of rules (R61). The engine draws the list that comes out.
- Every asset has a way of its own down into its material (R58).

## What is closed, and in `main`

| What a recipe can say now | Where |
|---|---|
| A thing grows by date, and what lies in it goes outward with it | [D-0143](../decisions/0143-how-a-thing-grows.md) |
| It may double again and again, as the universe did in its first instant | [D-0142](../decisions/0142-growth-by-doubling.md) |
| Days that get longer, where day zero lies, and how an axis leans | [D-0141](../decisions/0141-days-zeros-and-leans.md) |
| Orbits that are stretched, and rounds that change by date | [D-0147](../decisions/0147-what-goes-round-by-keys.md), [D-0148](../decisions/0148-an-orbit-may-be-stretched.md) |
| How much of a crowd is there, by date | [D-0149](../decisions/0149-how-much-of-a-crowd-is-there.md) |
| How fast time goes in each age of a thing, down to far less than a nanosecond | [D-0031](../decisions/0031-time-finer-than-a-nanosecond.md), [D-0027](../decisions/0027-each-thing-has-a-flow-of-time.md) |
| Rules with a name and a version, and the facts of a region that they act on | [D-0240](../decisions/0240-rules-have-a-name-and-a-version.md) |
| How sure one building is, beside its whole ground | [D-0181](../decisions/0181-how-sure-one-building-is.md) |
| What took place, on the line of time | [D-0220](../decisions/0220-what-took-place-stands-on-the-line-of-time.md) |
| What fills a gas or a glow, and so a way down into what it is made of | [D-0242](../decisions/0242-what-fills-a-thing-by-date.md), with pull request 204 |
| Towns that have no ground of their own as names on the globe | [D-0097](../decisions/0097-when-a-ring-makes-room.md), with pull request 204 |

## What is unfinished

Two pieces are built and tested, and never went in, because the slice did not need them. They lie here as patches against `200d0f47`. `git apply --3way docs/handoff/format/<name>` puts one on, and `main` has moved on in many of the same files.

1. **[What a stay says of itself](format/what-a-stay-says.patch.txt)** (D-0145). A building, a tree or a boat says why it is there and how sure its dates are. A date that is known only as a span is drawn out of that span, so a street does not rise on one day. Nobody sees this until a click on a building opens a card. Before it goes in, change its form, so that no page of New York changes and the pack needs no new cook:
   - The sureness of the dates goes into the next three bits of the byte `sure`, and 0 there means "as sure as the thing".
   - The reasons are an optional field in the head of a page, and the column `why` is there only with it.
   - Keep what `main` has by now: `sure` of [D-0181](../decisions/0181-how-sure-one-building-is.md), and `whole`. Refuse a recipe that gives both `sure` and `evidence`.
   - Build on [D-0158](../decisions/0158-the-lists-of-what-stands-are-cut-level-by-level.md), which came later and touches the same tables.
2. **[The order of maps, and outlines that come and go](format/maps-and-outlines.patch.txt)** (D-0144, and a note with the number 0140 that has to become D-0146, because 0140 was taken meanwhile). A map names the map that it lies over. A layer may cover a whole globe with `shapes: everywhere`. An outline may begin and end at a key, has a name, and names the thing whose shape it is, such as a nation. Outlines that hold nothing, cross themselves or turn inside out are refused. Whoever draws borders (R57) needs this first.

The numbers D-0145, D-0146 and D-0144 are free for these two. Look before you take them.

## What to do next, in this order

1. **Say what a building is** (piece 1 above), as soon as somebody builds the card that a click opens (R21, R57).
2. **A parent that changes by date.** A probe leaves the Earth and comes to Saturn, and a moon is caught. The form that was chosen: a list on the thing, each entry from its date on, and only with what changes.
   ```yaml
   later:
     - { date: 1997-10-15, parent: block:cosmos/sun, place: { ... } }
     - { date: 2004-07-01, parent: block:cosmos/saturn, place: { ... } }
   ```
   `place`, `rank`, `material` and `state` go into the same list. Where two stretches meet, both have to give the same place, and the check says by how much they miss.
3. **The order of maps and the outlines** (piece 2), before borders and peoples.
4. **Hours ahead in a time of day.** A bare time in a recipe is the time of longitude 0. Say so in the message, and let a recipe give another.
5. The rest of [contract-gaps.md](../contract-gaps.md), when something needs it. One finding is not on that page: `leaning` over the widest lean, and fields that are there but empty, pass without a word.

## How a new word gets into the contract

1. Write the decision note, from `docs/decisions/0000-template.md`.
2. Add the field to its record in `contract/`. Each record is read by a small reader made of `contract/reading.ts`, which gives the value or a list of faults in plain words.
3. Add an example for each refusal to `tests/contract/bad/*.yaml`. The files are split at lines `---`, and the message stands after `# says: `.
4. Add one good use to the **end** of `tests/contract/good.yaml`. Others add there too, so a clash there is common and harmless: keep both.
5. Teach the cook (`cook/`), the head of the page (`contract/pages.ts`) and the brain.
6. All that the cook writes is named by the hash of its bytes. So use only sums, products, quotients and square roots, and `contract/angles.ts` for angles. Any other function rounds otherwise on another machine.

## How to run and check it

- `npm run check -- content/cosmos` reads all recipes of our world in some 20 seconds, and names the file, the line and the mend.
- `npx vitest run tests/contract` runs in a few seconds. `npm run verify brain`, `cook` and `pages` are the shares that a change of the contract touches most. A drawn test needs `--testTimeout=120000` on a machine with four cores.
- [stills-of-a-place.ts.txt](format/stills-of-a-place.ts.txt) takes stills of the real page over any place, at any width, on any date in the words of a recipe. Copy it to a `.ts` file outside the repository. Its first line says how to call it.

## The glow of the young universe

Pull request 204 lets a zoom go on inside the first light, the plasma before it and the soup of quarks. Each is a sample, 19 in all, in `content/matter/space.yaml`. Do not change that file by hand: [samples-of-space.py](format/samples-of-space.py) writes it, and holds the physics of each number.

## What was learned the hard way

- **Years have a year 0.** 753 BC is written `-752`. A date later than the present of the release is refused, so what goes on has no `end`.
- **A name has only letters, digits, spaces, dots and hyphens.** A range is `{ least: 4, most: 8 }`.
- **Two modules of the contract must not need each other at run time.** What both need goes into a small third one.
- **Whatever is added to the Earth itself is carried by every thing on it.** The facts of one thing may take 256 KiB, and the Moon had 170 on this day. A town of its own costs nothing of that.
- **The authority for a limit is `docs/limits.md`.** `npm run tables` writes `limits.json` from it.
- **Never let Biome write over all of `kit/templates`.** Files of others change with it. Name your own files.
