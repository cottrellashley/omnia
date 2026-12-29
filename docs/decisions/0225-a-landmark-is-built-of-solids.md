# D-0225: A landmark is built of solids, and clears its ground

- Date: 29 December 2026
- Status: accepted
- Decided by: the agent that builds change 0020
- Raised by: New York. The map knows the outline and the height of a building, and few materials or colours. So the Empire State Building was red, Washington Square Arch was a house with shops, Trinity Church had no spire, and the Statue of Liberty was a block

## Decision

**A landmark is told by hand, out of the same solids as every house.** They stand on each other: the Statue with her pedestal and Fort Wood is 62 of them, and the arch in Washington Square 22. There is no other way to bring a model in. The owner asked for models that are whole, and for a cook that leaves out what the one angle never sees. A solid is whole, and the cook does just that with each of its sides.

**A roof may be `cut`.** It is a pyramid that ends in a level top. `roof top` says how wide that is, as a share of the foot, and `leans` how far it lies aside, in metres. Several of them, each on the top of the one below, make whatever draws in on its way up: a needle of stone, a spire, the robe of a statue.

**A foot may be told by its middle.** `foot` stands in the place of `outline`. It gives the middle, how wide the foot is and which way it faces. It may have 3 to 64 corners, for something round, and folds:

```yaml
- style: copper
  foot: { at: [-3088, -3331], across: [10.6, 9.8], facing: 146.8, corners: 24, folds: 0.09 }
  from: 46.9
  height: 46.95
  roof height: 2.05
  roof top: 0.95
```

**A further recipe of a ground may bring styles of its own.** So a landmark can be told whole in one file.

**A further recipe may clear the ground that it builds on.** `clears` holds lines. A building of any other recipe gives way if its middle lies inside such a line, and if it stands at the same time as one of the buildings that this recipe has there. What was gone by then stays. So the houses of 1890 stand where the Empire State Building comes in 1931, and the block that the map has in its place does not. Dates are taken as loosely as they are given: a house that may have been gone in time stays.

## Why

- The map stays as the program made it. A new map comes in without anybody going over it by hand, and the landmarks still fit.
- Everything that holds for a house holds for a landmark: its years, its shadow, its pages, how it comes out, and what its walls are made of for whoever goes on in.
- It is cheap. The shapes of the Statue, her pedestal and Fort Wood take 3,759 bytes on their page.

A whole model of triangles would show more close by. It would need a form of its own in the contract, in the cook, on the pages and on the chip, and somebody would have to make each model.

## What it gives up

- The Statue is a figure of flat pieces. At 60 m wide she is herself, and at 10 m she looks carved with an axe. She has no face.
- An arch in a wall is made of steps.
- What has several solids is several things to whoever points at it. No recipe can say that they are one building ([the gaps](../contract-gaps.md)).
- What a wall is made of follows from its look, and most plain walls of a city are of something else than copper. So a style of a landmark has to give a colour, by which its walls are known ([D-0226](0226-what-a-colour-tells.md)).
- A line under `clears` takes away whatever has its middle in it, and nobody is told what that was.
- A foot has 64 corners at most. That is a proposal.

## What it changes

`contract/feet.ts` is new. `contract/buildings.ts` has `cut`, `roof top`, `leans` and `foot`. `contract/more-ground.ts` has `styles` and `clears`, and `contract/time/life.ts` says whether two things stand together. This corrects [D-0207](0207-a-ground-in-several-recipes.md), which let a further recipe hold no styles. In the kit, `kit/templates/building` makes and packs a cut roof. A page without one stays the same to the last byte.

`content/new-york` has `statue.yaml` and `landmarks.yaml`. One cut roof stands in the sample of `town.pack`, so the key of the packs has changed ([D-0157](0157-a-whole-city-comes-in-a-pack.md)).

[design.md](../design.md), "The middle of the zoom", [the glossary](../glossary.md) and [the gaps](../contract-gaps.md) say so.

## How it is tested

- `tests/kit/building/faces.test.ts`: a cut roof has a closed skin and the volume that a sum gives for it, over a yard as well.
- `tests/kit/building/packed.test.ts`: it comes back from its bytes as it was, to the last bit.
- `tests/contract/feet.test.ts`: a foot has the width, the corners and the folds that it says, whichever way it faces.
- `tests/contract/more-ground.test.ts`: what gives way to a clearing and what stays, by place and by date.
- `tests/contract/bad/grounds.yaml`: a wrong recipe for each message.
- `tests/content/landmarks.test.ts`: ten landmarks of New York end where they are known to, no piece of one hangs in the air, and the Statue stands on her pedestal.
- `tests/cook/packs.test.ts`: a pack knows its highest building, whatever a further recipe has cleared away.
- A needle of stone stands in the first tiny world, and a tower with folds in the second. Gates 3, 14 and 21.
