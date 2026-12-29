# D-0209: A bridge is told by its deck, and all else follows

- Date: 28 December 2026
- Status: accepted. Every number here is a proposal that no laptop has measured
- Decided by: the agent that builds change 0020
- Raised by: New York. Its great bridges lay flat on the water as a patch of cover, and cars drove over the river. [The gaps](../contract-gaps.md) named it: no shape says how high a bridge hangs

## Decision

**A ground has bridges.** A bridge is a way that goes over the ground instead of on it. A recipe gives the line of its deck, how high that lies at each place, how wide it is, where its towers stand, and what holds it: cables, stays, a truss or an arch. Without any of these it stands on posts, or on walls:

```yaml
bridges:
  - name: old bridge
    along:
      - { at: [-287, 39.5], height: 35, anchor: true }
      - { at: [-212, 22], height: 37.5, tower: 53 }
      - { at: [-132, 8.6], height: 37.5, tower: 53 }
      - { at: [-62, 1.6], height: 36.2, anchor: true }
    width: 9
    deep: 1.6
    held by: [cables, stays]
    towers: gates
    lit: true
    life: { start: 1869 }
```

**All else follows from that, in one way for every bridge.** How far a cable sags, where its ropes hang, the bars of a truss, the posts, the arches in a tower of stone, the lanes and the lamps are worked out by one program, `kit/templates/bridge`. The cook uses it to count and to measure, and the visitor's machine to build.

**A bridge lies on the pages of what stands on the ground.** It is cut into stretches of about 320 m, of 100 to 200 bytes each. Each stretch knows the corner before it and the one after it, so two of them meet without a gap. All stretches count as large as the whole bridge, so they come out together.

**What is thick is made of faces, and what is thin is a rod.** A rod is two ends and how thick it is. The chip turns it toward the eye and never draws it thinner than a line of the pen. So a cable is there from as far off as its bridge is, and does not flicker. Of many ropes in a row a wide picture shows every second one, then every fourth, so that there is always room between them.

**Whoever goes along a bridge is on its deck, for as long as it is there.** The cook lifts the lines of cars and people that run the way that a deck runs, and leaves those alone that only cross it. So a ship goes under the bridge that a car goes over. What a map tells of the same bridge besides is left out for those years: the road on it, its outline, and houses that stand where its towers do. Before the bridge was built and after it is gone, all of that lies on the ground again.

**At night the road on a deck is lit as a street is.** Where a recipe says `lit`, lamps hang along the cables too.

**Whoever goes in over a bridge comes to what it is made of.** A line of sight meets its road, its stone and its steel as it meets a house ([D-0211](0211-what-lies-under-the-middle.md)). The kit has a name for each of the three, and the ground says under `parts` what all of its bridges are made of. A line goes past cables, ropes and rails, because they are too thin for it.

**A further recipe of a ground may name its own sources.** Each such line says what it speaks for, as in `facts: [bridges]`. The evidence of the ground itself speaks for the rest. [D-0207](0207-a-ground-in-several-recipes.md) had it all told in one place.

## Why

- A few lines give a whole bridge. Those for the four great bridges of New York are 100 lines in all, and hold only what is known of them: spans, heights, widths and towers.
- A model of each bridge would look better close by. Somebody would have to make each of them, it would have to be loaded, and one that was wrong could not be put right by a number.
- The cook knows the map, the years and the decks together. Had the chip to find out who is on a bridge, it would ask that of each car in each picture.

## What it gives up

- A deck has one level. Two of these four bridges have a second one, and it shows only as a deeper deck. No train goes over them.
- All towers of a bridge are of one sort, and as thick as the rule says.
- A rod throws no shadow, so the shadow of a bridge has a deck and towers, and no cables.
- A bridge cannot be chosen by itself yet.
- All bridges of a ground are made of the same three materials.
- A cable is as sharp as a pixel, so it shows small steps where it runs aslant.
- Posts may stand in a street that runs under the bridge.

## What it changes

`contract/bridges.ts` is new, `contract/ground.ts` and `contract/more-ground.ts` have `bridges`, and `contract/evidence.ts` reads the evidence of a further recipe. In the kit: `kit/templates/bridge`, and `kit/looks/bridges.wgsl`. In the cook: `cook/ground/decks.ts` and `cook/ground/bridges.ts`. The stage of the ground draws faces and rods in one go with its buildings, by `kit/shaders/faces.wgsl`. `kit/looks/parts.ts` has three more names, and `kit/templates/reaches.ts` says how far a bridge goes. A page without a bridge stays the same to the last byte.

The gap is closed in [contract-gaps.md](../contract-gaps.md). [design.md](../design.md), "The middle of the zoom", and [the glossary](../glossary.md) say what a bridge is.

`content/new-york/bridges.yaml` has the four great bridges over the East River. Three small ones stand in the sample of `content/new-york/town.pack`. So the key of its packs has changed, and changes again with the form of a bridge ([D-0157](0157-a-whole-city-comes-in-a-pack.md)). A pack that was made before does not fit any more.

## How it is tested

- `tests/kit/bridge`: 500 stretches by chance come back from their bytes as they were. A cable follows the curve of a rope that carries a level road. Two stretches have together what the whole has. Of 16,000 lines of sight onto four bridges, each meets the front of a face first, so nobody looks into a bridge. The way through a tower is free.
- `tests/cook/decks.test.ts`: who is lifted, by how much and in which years, held against 2,000 straight ways by chance.
- `tests/cook/bridges.test.ts`: the bridges of both tiny worlds, read back from their pages as the engine reads them.
- `tests/contract/bad/grounds.yaml`: a wrong bridge for each message.
- `tests/brain/under.test.ts`: at 41 places on a deck in each tiny world the wheel comes to its road, as high as the recipe tells it. Before the bridge was built it comes to what lies under it.
- `tests/draw/bridge.chip.test.ts`: on the software chip, a deck lies where its height puts it, and a cable has no gap.
- It belongs to gates 3, 8, 14 and 21.
