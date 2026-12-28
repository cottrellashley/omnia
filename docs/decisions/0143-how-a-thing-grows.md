# D-0143: How a thing grows, and places that go outward with it

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It says how large a thing is that gives its reach, where [D-0024](0024-what-shows-on-the-way-in.md) and [D-0032](0032-the-directory-cover-and-the-record.md) go by all that lies in it
- Decided by: the agent that builds change 0019
- Raised by: the gaps in the contract. Only a ball had a size that changes with the date. Our part of the universe is no ball, so no recipe could tell it as growing

## Decision

**A thing that is no ball may give its reach: how far it goes from its middle, in metres.** That is one size for its whole life, or two and more by date.

```yaml
reach: 2.0e3
```

```yaml
reach:
  grows: with its age
  sizes:
    - { date: -12800000000, metres: 6.6e25 }
    - { date: 2000, metres: 4.4e26 }
```

| `grows` | From one size to the next |
|---|---|
| `evenly` | It goes at one speed |
| `by doubling` | Each doubling takes the same time ([D-0142](0142-growth-by-doubling.md)) |
| `with its age` | Each time that the age of the thing doubles, its size is multiplied by the same number |
| `in steps` | It keeps each size until the date of the next |

- Before the date of its first size a thing is as large as that. After the last one it stays as it is.
- A size may say by itself how it goes on to the next one, with a `grows` of its own (D-0142).
- A first size without a date is the one that the thing starts with. What grows with its age has none there, because its age is then nothing.
- In place of a date a size may say `after`: how long after the start of the thing it comes ([D-0031](0031-time-finer-than-a-nanosecond.md)).
- Where a recipe gives no reach, a thing reaches as far as all that lies in it.

**A place may be a share of the reach of the parent.** `place: { share: [0.07, -0.02, 0.03] }` lies so many times that reach from the middle, along the axes of the parent, at every date. So it goes outward as the parent grows, and keeps its direction.

**What lies in space in a thing that gives its reach lies within it,** for as long as both are there. Its middle counts, and not how large it is itself.

**A picture goes by two sizes.**

| What | Goes by |
|---|---|
| Where a thing is seen, and how large | The size at the date |
| All that follows from the width: when the middle slides and the top turns, when a thing opens, and up to which width a picture is about it | The largest size that it ever has |

So nothing slides, turns or opens because a thing grew. For a ball that rule stands in D-0024.

**These are refused.**

| The slip | Why |
|---|---|
| A reach for a ball | Its phases say how large it is ([D-0048](0048-how-a-ball-changes-with-time.md)) |
| A share in a thing that gives no reach. No ball gives one | The place would depend on what else is in the world |
| A share that is longer than 1, or a place further out than the parent reaches at some date | It would lie outside of its parent. The message gives the date and both lengths |
| One size in a list, or several and no word on how the thing grows | It is not said what happens between them |
| A size that changes nothing, or that the thing never has | It would count for nothing ([D-0042](0042-what-counts-for-nothing-is-refused.md)) |

## Why

**The root has to grow.** The design says that our part of the universe is there at every date, and that early on it is drawn at the size that it then had.

**Why a share.** Space carries the galaxies along. In metres, each of them would need another place for every date. As a share it is one line, and it holds on every date.

**Why with its age.** The universe grew by a power of its age, both while light ruled it and while matter did. Two sizes give that power, so no recipe has to name one. The root of the first tiny world has a size 380,000 years after its start, and the next after 1 billion. At 10 million years it is 3.2 times as large as it would be if it grew evenly from the one to the other.

**Why a share needs a parent that gives its reach.** Any other reach is worked out from what lies in the parent. One more galaxy, further out than the rest, would then move all the others.

**Why the contract works out logarithms and powers by itself.** The check holds places against sizes, and what it says has to be the same everywhere. `Math.log` and `Math.pow` may differ in their last digit from one machine to the next, and a recipe could pass on the one and be refused on the other. `contract/powers.ts` uses only sums that every machine rounds alike. No size that was worked out gets into a page: the cook writes the ones that the recipe gives.

These were left alone:

- **A reach that follows from what lies in the thing at each date.** It would jump whenever one of those began or ended.
- **A share of a ball.** What lies on a ball has a place on its ground, and what goes round it has an orbit.
- **The power itself in the recipe.** Sources give sizes, and a power says nothing to most people.

## What it gives up

- A thing that was once much smaller is small in the picture at the width at which it opens.
- What grows in steps jumps at each step, and so does all that lies at a share of it. That is for sizes of which nothing more is known.
- What lies at a share only goes outward and back. A galaxy that falls toward another needs a place by date, which is a gap of its own.
- One line of evidence speaks for all the sizes of a thing.
- What stands in a town is not held against the reach of the town.

## What it changes

`contract/`: `growth.ts` and `powers.ts` are new. `things.ts`, `places.ts` and `outside.ts` have the new fields, and the checks are in `fit/sizes.ts` and `fit/counts.ts`. `cook/outside` hands the sizes on, and `cook/cover` goes by the largest. `engine/brain`: `fixed.ts` places a share, `things.ts` takes the size at the date, and `plan.ts` says that a town is drawn as its globe is. With a reach, what stands in a town comes out of its mark. `docs/design.md`: "The picture, with six refinements", "How a person moves" and "Things, happenings and templates". `docs/glossary.md`. `docs/contract-gaps.md`. The roots of both tiny worlds, and the galaxy of the second.

## How it is tested

For gates 1, 2, 3 and 22.

- `tests/contract/bad` holds an example of each recipe that is now refused. The one for a ball is in `tests/contract/world.test.ts`.
- `tests/oracles/growth.ts` works out a size without a look at the contract, in exact fractions, and to 60 digits where it needs a power. Its test holds a world by hand.
- `tests/contract/growth.test.ts` holds 300 things for each way to grow, over some 50 years and over 13.8 billion. Each has each of its sizes at the date of that, goes one way between two of them, and agrees with the oracle to 13 digits. Only what grows in steps ever jumps.
- `tests/contract/powers.test.ts` holds 40,000 logarithms and powers to their last bit.
- `tests/brain/growth.test.ts` adds a swarm, a cloud, a flock and a village to both tiny worlds. On random dates all is as large as the oracle says, and lies where the oracle has it. How far the picture has come to a thing is the same on every date.
