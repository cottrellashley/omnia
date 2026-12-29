# D-0189: A rule fills a patch of ground with trees

- Date: 29 December 2026
- Status: accepted
- Decided by: the thread that brings the ages of the Earth, under the owner's word that every agent acts as it sees fit
- Raised by: [change 0021](../changes/0021-the-block-through-time.md). Until a few hundred years ago most of the land where New York stands was one wood, of a million trees and more. Nobody knows where one of them stood

## Decision

**A group of a crowd may be told as a wood.** It gives the line round a patch, how far one tree is from the next, and the least and the most that they are high and wide. A rule says where each tree stands and how large it is:

```yaml
groups:
  - { within: [[-300, -200], [250, -180], [90, 240]], apart: 11, high: [8, 30], wide: [6, 14] }
```

**The rule goes by a net that lies over the whole ground.** Its squares are as wide as the trees are apart, and its corner is the middle of the ground. Each square has one tree, at a place and of a size that it has by chance. The chance comes from the square and from the name of the crowd alone. The tree is there where its place lies inside the line.

So another line round a wood moves none of its trees. Two woods that meet, or one that the sea takes piece by piece, fit together with no gap and no tree that stands there twice.

**Woods of a like kind may be there by shares of a date**, as every crowd may ([D-0149](0149-how-much-of-a-crowd-is-there.md)). So spruce gives way to pine over four hundred years, group by group.

**No more than 500,000 stand in one patch.** `check` says so, and says how far apart they would have to be.

**The line of ink round a crown fades as the crown gets small.** From 14 pixels down to 3 it goes from whole to a quarter. In a wood every crown has others beside it, so at a few pixels each a wood was a black mesh. Its crowns and the shadows between them tell what it is.

**Needles are darker than leaves, and less yellow.** All trees had one green until now, and a wood of spruce looked like an orchard.

## Why

- Told one by one, as today's street trees are, one wood of 700,000 trees would be 15 MB of a recipe. This one is a few hundred outlines.
- A net with a tree in each square looks even and not laid out, because each stands up to 0.43 of a square from its middle. Places that are thrown anywhere would leave holes and heaps, and to test each one against its neighbours costs much more.
- The page of the ground still holds each tree, in 8 bytes, so the engine draws a wood as it draws the trees of a street, and nothing new had to be built for that.

## What it gives up

- The pages of a wood are as large as they were: 700,000 trees take 6 MB on the line, for whoever looks at all of them. The chip could work the trees out by itself from the same rule. That is for later, and changes no recipe.
- A wood has one mean distance all over. Where it is to be thinner, a recipe gives two patches.

## What it changes

`contract/ground-crowds.ts` and `contract/patch.ts`, `cook/ground/woods.ts`, `engine/shared/ink.wgsl` and `kit/shaders/trees.wgsl`. In [design.md](../design.md), "What is there by the many", and in [look.md](../look.md), "Lines".

## How it is tested

`tests/cook/woods.test.ts` holds the trees of a coast with a bay against what a person sees by looking: each stands inside the line, nowhere is a gap, they are as many as they should be, none stands on another, and two halves of a wood give the whole. `tests/contract/bad/grounds.yaml` has what `check` says of a wood that cannot be.
