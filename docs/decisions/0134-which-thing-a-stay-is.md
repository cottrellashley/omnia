# D-0134: Which thing a stay is, and how long the whole of it lasts

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It amends [D-0130](0130-what-stands-on-the-ground.md)
- Decided by: the agent that mends what stands on the ground
- Raised by: a review of the pages of stays. A tree that is told in eight stays got another number by chance with each, and at speed it was left out eight times too soon

## Decision

**A stay may be one of several that tell of one thing.** A stay never changes. So a house that gets one more storey is told as two stays, one after the other. Whoever makes them may give the life of the whole with each. Two things then follow from the whole, and are the same in all of its stays:

- **The number that it has by chance.** It comes from the place and from the start of the whole.
- **The length by which it is too short to be watched at speed.** The directory goes by it too, where it says how long the longest stay of a page lasts.

Its own start and end stay as they are. So it is still there or not to the exact tick, and its page still serves the dates that its own life calls for. Its age counts from its own start.

**The table of a page keeps its form.** A stay takes the same 32 bytes on the chip. In the file, those stays that are part of a longer whole have 15 bytes more, and the head says how many they are. A page without any is the same as before, to the byte, and keeps its name.

**A recipe can say it of a building.** A building may have a `whole` beside its `life`. The check refuses one that does not hold all of the life.

## Why

**Bands go by the life of the stay, and not by that of the whole.** A band says how long a stretch of dates one page serves. Somebody who lives for 80 years and is told in 100,000 stays would stand in a band for 80 years. No page could hold all that is told of one spot in so long a stretch, and the town would be refused.

**The cook works the number out, and not whoever reads the page.** A tree grows, and the larger it is, the coarser the steps are in which a page keeps its place. So its place reads a little differently from page to page, and the number would change with it. The cook knows the exact place.

## What it gives up

- What moves gets another number by chance wherever it goes, because the place counts. A building whose outline changes may have its middle in another place, and then it is the same with it.
- How old something is counts from its last change, and not from the start of the whole.

## What it changes

`contract/lives.ts`, the head of a page of stays in `contract/pages.ts`, `contract/buildings.ts`, `cook/lives` and `cook/ground/buildings.ts`. [design.md](../design.md): "Lives long and short". [glossary.md](../glossary.md) and [change 0018](../changes/0018-lives.md).

## How it is tested

- `tests/contract/lives.test.ts`: of a stay that is part of a whole, the number by chance and the length are those of the whole, and all else in its row is as it was.
- `tests/cook/lives.test.ts`: a tree that grows in eight stays has one number and one length, and each stay its own dates.
- `tests/cook/buildings.test.ts`: a building of a recipe that gets one more storey is two stays with one whole.
- The names of the pages of the made-up town and of both tiny worlds are as they were.
