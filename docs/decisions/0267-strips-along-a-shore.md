# D-0267: Strips lie along a shore

- Date: 29 December 2026
- Status: accepted, for version 0 of the contract. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that draws the ground from close by
- Raised by: pictures of the coasts of Brazil, Portugal and Namibia. Woods and desert went on up to the water, and no coast had a beach. No recipe could ask for one

## Decision

**1. A recipe of typical ground may say what lies along the line between land and water.** Under `shores` it gives sorts of shore, each with up to four strips. A strip names a cover, how far it reaches from that line, and how much of the shore has it. A kind of ground names its sort of shore:

```yaml
shores:
  - name: sandy shore
    strips:
      - { cover: beach, share: 0.6, wide: 45 }
      - { cover: wet sand, share: 0.6, wide: 14 }
kinds:
  - name: grassland
    shore: sandy shore
```

**2. One number for each place says how bare the shores are there.** All kinds of ground of a globe share it. So a beach runs on where two kinds of ground meet beside the water. And wherever a strip with a small share lies, one with a larger share lies too.

**3. Strips lie over what covers the ground, and under fields and towns.** Things stand on a strip only where the recipe names its cover under `on`. So no tree grows on a beach unless somebody wants a palm there.

**4. Close to the water a strip ends where the ground under it ends.** Otherwise a thin line of grass would show between a beach and the sea.

**5. A strip comes in with the first level of tiles that has two and a half squares across it.** On a coarser one it would fall into pearls.

A kind of ground on the sea may have a shore too. Its strips lie on the side of the water, for surf.

## Why

- How far the water is follows from the maps, and so a beach follows from the rules (R61). Nobody has to tell of each one.
- A look cannot do it. It knows the place of a pixel, and never where the sea begins.

## What it gives up

- A strip has the same width on a steep coast as on a flat one.
- There is no tide. The strips lie still.
- One strip is told as a line with one side. Bars of sand before a coast need something else.

## What it changes

`contract/typical.ts` and `contract/made.ts`. In `kit/templates/typical`: `shores.ts`, `covers.ts`, `crowds.ts` and `there.ts`. Each level of made ground has 16 places for covers over one another in place of 12 ([adding to made ground](../handoff/adding-to-made-ground.md)). `check` refuses a shore or a cover that nobody describes, and the cook refuses a fifth strip.

No recipe has a shore yet. [The handover](../handoff/near-ground.md#coasts-begun-and-paused) says what is left to do for the first beach.

## How it is tested

`tests/kit/made/shores.test.ts` holds the covers of whole tiles against a plain answer for thousands of places: how far is the water, how bare is the shore, and which strip lies highest there. It also asks that no sliver of the ground shows beside the water, that a strip lies on as much of all shores as its share says, and that nothing stands on a strip that does not ask for it. The bad examples in `tests/contract/bad/typical.yaml` hold the check. It belongs to gate 3.
