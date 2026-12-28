# D-0049: What lies on a plate goes with it

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It widens two rules. In [D-0017](0017-places-up-and-tiles.md) only a thing could name its plate. In [D-0044](0044-where-two-rules-of-a-view-meet.md) only the plates of a layer that moves had tiles of their own
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the contract, before the cook and the Surface stage were built. Land and towns went with their plates. A road, a border, ice, the hole of an impact and the place of a happening could not

## Decision

**Whatever lies on the ground can name the plate that carries it.** Its places are then given as they lie when that plate has turned by 0, as in the outlines of land. The field is `plate`, and it is written in the same way everywhere.

| What lies there | Where its recipe names the plate |
|---|---|
| A thing | In its place, as before |
| A happening | Beside its place on the ground |
| An effect | Beside the circle or the outline that it fills |
| An outline of a map, in a layer of any sort | Beside the outline |
| A line along the ground | Beside its points |

**`plate: none` says that no plate carries it.** It then keeps its longitude and latitude, and the ground slides away under it. That is right for the ice round a pole, or for a belt of deserts.

**On a body with plates, all that lies on the ground says one or the other.** A recipe that says neither is refused, with its line.

**What a plate does comes on top of what the layer does.** How a layer changes says what happens to its outlines between two keys, as they lie when their plates have turned by 0.

| The layer | Between two keys |
|---|---|
| Moves | Nothing but its plates changes it. So each outline in it needs one |
| Grows | Each point goes to its place in the next key, the shortest way and at one speed. An outline stays with the same plate in every key |
| Jumps | Its outlines keep still on their plates, until the next key |

- The first key of a layer may have no date. It then stands at the start of the map, and a layer that grows sets out from it then.
- An outline may lie on a plate that another map of the same body describes. No two plates of a body have the same name.
- A line that goes over two plates is given as two lines.

**Every plate that carries outlines of a layer has tiles of its own in that layer,** cut as the globe lies when that plate has turned by 0. The outlines that no plate carries have theirs too.

What the pin takes up as the date starts to move stays as it was in [D-0047](0047-a-drag-and-the-place-under-the-eye.md). It is the plate of the highest layer that moves, is always shown, and has an outline there.

## Why

**The ground went, and what lay on it stayed.** The first tiny world has a road 4.1 m wide, through land that a plate carries. In the year -300 the road lay 70 m beside the ground that it was built on. Over a million years that grows to 30 km, and over 66 million to 2,000 km. A crater from then would lie on the far side of a continent. So one picture would have shown the ground of one date with the roads and the craters of another.

**The contract refused the right recipe.** A border that named its plate got the message "Only a layer that moves is carried by a plate. Leave the plate out."

**Why a recipe has to say it.** Left out, the plate would count as none, and nothing would be seen in a photograph of today. A recipe for a young world, or for one without plates, needs nothing new.

These were left alone:

- **Taking the plate of the thing that something lies in,** such as that of a town for a house in it. It saves a word in many recipes. But the brain would have to go up the tree to place a thing, and two recipes would have to be read to know where one thing lies. A template can fill the word in.
- **Letting the cook find the plate under a place.** The answer would change with the detail of the outlines, and a town on a coast can lie just outside them.
- **Cutting a layer that grows only once, as the globe lies at its date.** Each key would have to come as often as the plate moves by a pixel. Going in at a street, that is every few years.

## What it gives up

- Every recipe of something on the ground of a body with plates has one more word.
- Ice that goes from one plate over to another as it grows has to be given as two outlines, one on each.
- Where two plates part, a road or a border over the gap parts with them. That is what happens to a real one, but no line is drawn across the gap.
- Where a layer has outlines on several plates, the tiles along their edges are needed once for each plate.

## What it changes

`contract/`: `places.ts` says what `plate` and `none` mean, and `shapes.ts`, `happenings.ts` and `parts.ts` have the field. The check is in `fit/ground.ts`. `docs/design.md`: "One surface, from orbit to a street", "The ten kinds of asset", and "Things, happenings and templates". `docs/glossary.md`: a plate. `docs/changes/0008-the-cook.md`, `0009-the-brain.md` and `0012-surface-far.md`. The maps, the roads and the borders of both tiny worlds.

## How it is tested

For gates 1 and 2.

- `tests/contract/bad` holds each of the five that says nothing, one on a plate that is not there, land that moves on no plate, ice that goes over to another plate, a happening with a plate and no place, and a plate with the name "none".
- A new oracle, `tests/oracles/layers.ts`, says what every layer of a map shows at a place and a date. Its test holds a raft by hand, with ice that grows on it and a camp that comes and goes. It holds the same ice on no plate, and weather above both.
- In both tiny worlds what grows does so without a jump. In the second, one outline of the dust rides a plate, and the other does not.
