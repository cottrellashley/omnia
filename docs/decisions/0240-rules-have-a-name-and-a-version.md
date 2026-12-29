# D-0240: Rules have a name and a version, and say what they worked with

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that builds change 0019
- Raised by: the owner, "function ( state ) -> output" (R61). A recipe held what the function gives, and could not say which function it was, or which state it began with

## Decision

**1. What rules worked out has a source of its own, and that source names the rules.** It gives their name, their version, and the sources of the facts that they worked with.

```yaml
source: block:new-york/past
title: What stood in New York before today
by: Omnia
rules:
  name: the past of a region
  version: 1
  from: [block:new-york/map, block:new-york/heights, block:new-york/dates]
licence: Part of Omnia
credit: Omnia
```

**2. One version gives the same from the same for ever.** Whoever changes what the rules give raises the number. The tool carries its name and its version, and writes both into its answer, so whoever makes a recipe of that copies them.

**3. The facts of a region are the sources in `from`.** The map of today is one, and so are the heights, the list of what has a known year, and the way of building. The region itself is a thing of the tree, such as a town. It needs no record of its own.

**4. Nobody has measured what rules worked out.** Evidence that says `measured` and names such a source is refused. What is known keeps the source that it is known from, in a line of its own.

**5. Rules begin with facts.** Rules that work with what they gave themselves are refused, also where other rules lie between.

**6. The page tells it.** In the list of sources stand the rules with their version, and what they worked with, by title.

## Why

**Every fact in a recipe names a source already.** So the way from a house to the rules, and from there to the map and the people that they began with, needs no new sort of record.

**A number, and not a hash of the code.** A person can read it, and code may be written anew without giving anything else. A test holds what each version gives, down to the last bit. So nobody changes that without seeing it.

These were left alone:

- **A version for each single rule.** The tool has a dozen, and each works with what the others gave. A recipe holds what came out of all of them.
- **Rules that run while somebody watches.** They run before the cook ([D-0182](0182-what-stood-here-before.md)). Where they run later, the same name and version say which they are.
- **The date on which facts were measured.** The title of a source says it, such as "release 2026-12-16".

## What it gives up

- Nothing holds the version in a recipe against the tool that made it. A recipe can name one that never was.
- A single building says how sure it is ([D-0181](0181-how-sure-one-building-is.md)), and still not from which source. The evidence of its ground names all of them together.

## What it changes

- In the code: `contract/evidence.ts`, `contract/fit/sources.ts`, `contract/fit/ids.ts`, `tools/past`, and the list of sources in `apps/omnia/sources.ts`. No page of a block changes.
- [design.md](../design.md): "Things, happenings and templates". [contract-gaps.md](../contract-gaps.md): two rows are closed. [requirements.md](../requirements.md): what meets R61. [vision.md](../vision.md), [glossary.md](../glossary.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md).

## How it is tested

- `tests/contract/bad/sources.yaml` and `worlds.yaml`: half a version, a source named twice, rules without a name or without facts, rules that work with a thing or with themselves, and something measured by rule.
- `tests/past/work-out.test.ts`: what version 1 gives for the small made-up region, as one number over all files of the answer.
- `tests/omnia/sources.test.ts`: what the page says of it.
