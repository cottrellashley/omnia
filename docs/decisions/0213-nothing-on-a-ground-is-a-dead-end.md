# D-0213: Nothing on a ground is a dead end

- Date: 28 December 2026
- Status: accepted
- Decided by: the agent that joins the way from the satellites to a brick
- Raised by: R58, and the owner's words "since EACH asset we'll have their OWN animation transition for material scale detail then user can ALWAYS ALWAYS have an nice transition when they zoom". Whatever lies under the middle of a picture leads down ([D-0211](0211-what-lies-under-the-middle.md)), but only where somebody has said what it is made of

## Decision

**`check` refuses a world in which somebody who zooms in on a ground could come to an end.** Each layer of its cover says what it is made of, and so does each wall, each roof, and each part that the ground names. That material has a first sample, in the very state that it is in there.

**A plain block is enough to begin with.** The message says so, and where to put it. A better sample takes its place later, and no other word changes.

**A material without a sample is told of once,** in its own record. A town can have a hundred styles of one brick, and they are all mended in that one place.

**A world without a single sample is let be.** Nothing in it leads anywhere yet, so nobody expects it to. The first sample that a world takes in asks for all the others.

**`cook` says the same and goes on,** as it does with a look that the kit does not have. So whoever is in the middle of the work can still look at it.

## Why

- One missing word is hard to find by looking. A visitor finds it, at one roof in a thousand.
- It could not have been a rule before each material of a town had a sample ([D-0116](0116-a-sample-for-every-material-of-a-town.md)). It keeps that true from now on.
- The contract cannot ask for it. Whether a sample has to be there depends on what else the world has, and a tiny world for a test needs none.

## What it gives up

- **It counts ways, and does not judge them.** Whether a way is a good one is seen by eye.
- **What the kit draws and the ground does not name is not told of.** In New York these are leaves, tyres, sails, and what people wear. Each joins the `parts` of the town together with its first sample. From then on it has to keep one.
- The rule is about grounds alone. The ball round them and the bodies in space lead down as well ([D-0260](0260-a-ball-leads-down-everywhere.md)), and nobody checks yet that each of their materials has a sample. Gas and plasma have none.

## What it changes

[design.md](../design.md): "Into matter, and why the zoom never ends". `cook/dead-ends.ts`, `cook/own-check.ts`, `cook/command/check.ts` and `cook/command/cook.ts`. In New York grass is made of turf now, and roofs of grass too, because wood stood there for want of anything better.

## How it is tested

`tests/cook/dead-ends.test.ts` takes the small street and leaves out one thing after another: a material, a sample, the sample of one state, and the material of a part. `tests/content/new-york.test.ts` holds New York itself to it. Gate 3.
