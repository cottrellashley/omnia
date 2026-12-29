# D-0241: What fills a thing goes by the date, and leads down

- Date: 29 December 2026
- Status: accepted. The widths and the shares are proposals, tried in stills on the software chip. No laptop has drawn any of it
- Decided by: the agent building change 0019
- Raised by: "Every part of a node says what fills it at each date" in [design.md](../design.md), which nobody could write. A zoom into the young universe came to nothing but a glow

## Decision

**A thing may say what fills it, by date.** In the recipe of a thing, `filled with` is a list in order of date. Each entry names a material and the state that it is in, and says from when it is there.

```yaml
thing: block:cosmos/universe
filled with:
  - { after: 10^-32 seconds, material: plasma, state: quarks }
  - { after: 0.00002 seconds, material: plasma, state: protons and neutrons }
  - { after: 300000 years, material: gas, state: first atoms }
```

What fills space is a material like any other, and each age is a state of it. So its first sample stands in the record of `plasma` or of `gas`, in `content/matter`.

- It stands in the place of `material`, which says what a thing is made of for as long as it is there. Nobody gives both.
- The first entry may leave its date out. Then it fills the thing from its start.
- `nothing` is a material like any other. Until the first entry begins, nobody says what is there.
- It fills the thing wherever nothing else is chosen. A star in it keeps its own material.

**What fills a thing leads down as any material does.** A zoom into the middle goes into the first sample of that state, and on to the end of the ruler. The page of the material is asked for from a width of 20 m, as for whatever lies under the middle of a picture. So a first sample has a reach of 0.44 m or less.

**It opens out of its middle.** What fills a thing lies in no surface, and may lie in a bright glow. So its lights shine out of the glow first. Then the glow goes from the middle outward, no further than the sample reaches. At the end that opening goes out to the corners. All else of the sample comes with the opening, because it would be dark against the glow. The same holds for a lump that floats in space.

**Three steps lead from space into an atom.** The first is a room with a few hundred particles in it, as far apart as they were. The second is the light between two of them: each grain is a blur as wide as its wave, because it is nowhere more exactly than that. The third is one particle by itself. From there the way is the one that every material shares.

**A cloud of dots goes with its copy.** The particles of a gas are clouds of dots, because a point of light has the same size from near and far. So such a cloud now strays with the copy that it hangs on, and stands on each copy of a crowd that repeats. All its dots together are never brighter than four times what the picture can show. From far away they lie on one spot, and that would blind.

**From one fill to the next, neither shows for a moment.** The sample goes, the glow that both lie in is left, and the next sample comes. That takes a tenth of the age that the thing has by then, before and after the date. So nothing jumps, however fast time runs and wherever it is stopped.

**No dead ends.** `check` refuses an entry whose material has no record, no such state or no sample, as it does on the ground ([D-0213](0213-nothing-on-a-ground-is-a-dead-end.md)). It also refuses one whose first sample is too large to be asked for in time. The cook counts what fills a thing as covered, date by date.

## Why

- The universe is one thing for all of its time. What it is made of changed more than anything else about it: a soup of quarks, protons and neutrons, nuclei, atoms.
- A share of the age is the only measure that serves all of these. The first change comes after 20 millionths of a second, and the last after a billion years.
- Fading one sample into the other would lay two pictures of matter over each other. Two are the most that the chip holds, and a zoom needs both of them.
- The alternative was a thing of its own for each age, one after the other. Then a person who lets time run would be handed from one centre to the next, and the picture would have to change its name each time.

## What it gives up

- Within one state the sample is the same on every date. The nuclei of the first minutes move apart as everything grows, and the sample does not. So each sample says for which age it is true, and a state is as short as somebody has patience for.
- At the very date of a change nothing shows but the glow. So a moment by name does not stand on such a date.
- A thing that is filled cannot also have a sample of the whole of it. Nobody has needed that.

## What it changes

- [design.md](../design.md): "Into matter, and why the zoom never ends", and the tenth crossing in scale. [contract-gaps.md](../contract-gaps.md). [D-0113](0113-what-a-specimen-holds.md), about dots.
- The contract: `contract/filled.ts`, `contract/things.ts`, `contract/outside.ts` and `contract/fit/matter.ts`.
- The cook: `cook/cover/`, `cook/dead-ends.ts`, `cook/outside/outside.ts` and `cook/specimen/`.
- The engine: `engine/brain/within.ts`, `engine/brain/matter.ts` and `engine/stages/specimen/`.
- The block: `content/matter/space.yaml` has the samples, `content/matter/materials.yaml` the records of gas and plasma, and `content/cosmos/universe.yaml` says when each of them is there.

## How it is tested

- `tests/contract/bad/filled.yaml`: each way to get it wrong, and what `check` says.
- `tests/cook/content-of-space.test.ts`: each age leads down to the end of the ruler, and every page fits into its room.
- `tests/cook/dead-ends.test.ts` and `tests/cook/matter.test.ts`: what leads nowhere is told, and what is covered goes by the date.
- `tests/cook/arrangements.test.ts`: dots hang on each copy that a crowd or a frame repeats, and on no other.
- `tests/brain/within.test.ts`: the date decides which sample shows, nothing jumps where one hands over to the next, and neither shows at that moment.
- `tests/brain/matter.test.ts`: what floats in space opens out of its middle first and to the corners at the end, and nothing of that comes back.
- `tests/draw/glow.chip.test.ts`: what shines comes out of a glow first, nothing is darker than the glow before that goes, and no small step of the wheel makes a jump.
- They belong to gates 3 and 4.
