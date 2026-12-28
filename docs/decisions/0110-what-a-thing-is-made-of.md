# D-0110: What a thing is made of, in which state, and the way down into it

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent building change 0016, with the agent that owns the contract
- Raised by: the first gap of part 1b in [contract-gaps.md](../contract-gaps.md), and change 0016

## Decision

**Each name of a material has a record.** The recipe begins with `material`, and gives its names, its states, where that is known, and how sure it is. The check refuses a name without a record. `nothing` stays a word that needs none.

**A material may have a life.** Bronze and brick have not always been there. Nothing can be made of a material before it is there, or after it is gone. A material that gives no life is there at every date.

**A material lists its states**, and a recipe says beside the material which of them it is in: `material: water` and `state: frozen`. A thing can say so, and a phase of a ball, a layer of a map, and one key of a layer. So can every other piece that names a material ([D-0059](0059-a-state-beside-every-material.md)). Where nobody says it, the material is in the first state of its record. A state may have names of its own, as frozen water is called ice.

**A state changes at one tick, and never halfway.** A layer is in the state of its newest key. What the ground looks like still goes over as the layer says.

**A state names the first specimen on the way down**, in the field `sample`. A state that names none is told as "not made yet".

**A specimen has a record of its own, and is a part of no thing.** It gives its names, its reach, whether it shows a true picture or a labelled diagram, and the next specimen with the place where that one lies in it. The reach is how far everything in it lies from its middle at most, in metres.

**The next specimen lies inside the one before it, and is at least eight times smaller.** So no way down comes back to its start, and a picture never needs more than two of them. Eight is a proposal.

What a specimen is made of, how it moves and which page it lies on come with change 0016. The outside of a material in bands of width comes from the agent that owns the contract, together with the one that draws the ground.

## Why

- A name that was spelt wrong passed. Nobody would have heard of it until a person zoomed into that place.
- A lake is water at one date and ice at another. With a material for each, nothing would say that the two are one substance. A lake that freezes would also need a second layer.
- One specimen serves many things: there is one molecule of water for every lake. A part belongs to one thing, so it cannot say that.
- The view holds three numbers for the way down: the width, and the two angles of the sample. If every specimen keeps the axes of the one before it, these are enough at any depth.
- The name `state` was open, and both agents came to it by themselves.

## What it gives up

- A layer is in one state everywhere at one date. Two lakes of which one is frozen need two layers.
- A state is one word. How warm something is, or under what pressure, is not told.
- A way down leads to one place in each specimen. Granite has several minerals, and the way leads into one of them.
- A specimen cannot say that it has changed since another date. Only the material above it changes its state.

## What it changes

`contract/materials.ts`, `contract/specimens.ts` and `contract/fit/matter.ts` are new. `contract/things.ts`, `contract/parts.ts` and `contract/outside.ts` take the state, and so do the outsides that the cook writes and the plans of the brain. Both tiny worlds have a record for each material that they name, and the ice of both is now water that is frozen. `docs/design.md`: "Into matter, and why the zoom never ends", and "Things, happenings and templates". `docs/contract-gaps.md`, `docs/glossary.md`, and [D-0016](0016-how-a-recipe-is-written.md).

## How it is tested

`tests/contract/bad/materials.yaml` and `tests/contract/bad/specimens.yaml` hold wrong recipes, each with the message that its author has to read. `tests/contract/materials.test.ts` takes one record out of a tiny world, and every place that names it is told. There one moon is of water at one date, and of ice at another. `tests/cook/outsides.test.ts` has a lake that freezes and thaws. The brain is held against the oracles with the state in every plan (gate 1).
