# D-0059: A state can stand beside every material

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that mends what authors are told, with the agent that owns the contract
- Raised by: a reading of the contract. Only a thing, a ball and a map could say in which state their material is ([D-0110](0110-what-a-thing-is-made-of.md))

## Decision

**Wherever a recipe names a material, it may name its state beside it.** So `state` now stands in a swarm, a cloud, a layer of a ground, and a style of building with its walls and its roof. It means what it means elsewhere. Left out, the material is in the first state of its record. A state that the record does not know is refused.

**A patch or a way on a ground may name a state of its own**, as a key of a map does. A pond that freezes is then two patches in one layer: one of water until a date, and one that is frozen from that date on.

**All that a layer of a ground shows at one date is in one state.** Its pages tell one state for the whole layer, as they do for a map. The check refuses two patches that are there at the same time in two states, and says to give one of them a layer of its own.

**The roof does not take the material of the walls.** A roof that gives a state gives its material too.

## Why

- The rings of a planet are ice, a cloud can be steam, and ice can lie on a roof. An author who left the state out was told nothing. Water is then in its first state, so a zoom into the rings would have come to liquid water.
- D-0110 and [D-0120](0120-swarms-and-clouds-by-rule.md) were written side by side, and neither took up the other.
- A state for each patch at the same date would need a new form of the pages of a map. Two layers say the same.

## What it gives up

- The members of a swarm are all in one state, and so is a cloud, for as long as it is there.
- A style has one state for all dates. A town whose roofs are frozen in one winter needs a second style, and each building a second record.

## What it changes

`contract/swarms.ts`, `contract/clouds.ts`, `contract/ground.ts` and `contract/buildings.ts` take the state. `cook/ground/cover.ts` hands it on, so the outside of a ground tells it by date as that of a map does. No page holds the material of a swarm, a cloud or a building yet. Where that comes, the state comes with it. D-0110 and "Into matter" in [design.md](../design.md) say it too.

## How it is tested

`tests/contract/bad/materials.yaml` holds a wrong state in each of these places, and a layer that would be in two states at once. `tests/cook/outsides.test.ts` has a pond on a piece of ground that freezes and thaws.
