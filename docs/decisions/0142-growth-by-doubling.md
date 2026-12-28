# D-0142: Growth by doubling, and a way of its own from each size to the next

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to [D-0143](0143-how-a-thing-grows.md)
- Decided by: the agent that builds change 0019
- Raised by: the first instants of our own universe. In inflation it doubled again and again, each time in as short a time. After that it grew with its age. One rule for all sizes could not tell both

## Decision

**A thing may grow `by doubling`.** From one size to the next each doubling then takes the same time. Where the next size is the smaller one, each halving does.

**A size may say by itself how it goes on to the next one.** The `grows` of the whole list holds for all sizes that say nothing.

```yaml
reach:
  grows: with its age
  sizes:
    - { metres: 3.4e-28, grows: by doubling }
    - { after: 10^-32 seconds, metres: 0.034 }
    - { after: 10^-9 seconds, metres: 2.28e12 }
```

**These are refused,** because they count for nothing ([D-0042](0042-what-counts-for-nothing-is-refused.md)):

| The slip | Why |
|---|---|
| A way for the last size | Nothing comes after it |
| A way that is the one of the whole list | It says nothing new |
| A way for each size but the last | The one of the whole list would hold for none |

## Why

**Inflation is told in one line.** With the rule `with its age` it would take a size for each few doublings, and there were 87 of them in a row. Even then the picture would swell in jerks, because a power of the age is steep right after each size and flat before the next.

**It needs no age.** What grows with its age has no size at its start. What grows by doubling has one, so the universe has a size on its very first instant, and a picture of the Bang shows it.

**It is of use for more.** A crowd, a crystal and a town in its boom grow so for a while, and by another rule after it.

These were left alone:

- **A speed of growth in the recipe,** such as so many doublings in a second. Two sizes give it, and sizes are what the sources tell.
- **A rule that eases from one way to the other.** Where two ways meet, the size is the same, and the speed may change at once. In inflation it did.

## What it gives up

Nothing known.

## What it changes

`contract/growth.ts`, `contract/fit/counts.ts`, [D-0143](0143-how-a-thing-grows.md), and "The scales above, one by one" in `docs/design.md`. Our own universe in `content/cosmos` begins with it. The pages of worlds that do not use it stay as they are.

## How it is tested

- `tests/contract/growth.test.ts` holds each way, and lists with several of them, against an oracle that works in exact fractions. `tests/oracles/growth.test.ts` holds that oracle against sums made by hand.
- `tests/brain/growth.test.ts` draws a thing that grows by doubling, and what lies at a share of it.
- `tests/contract/bad/things.yaml` has one recipe for each slip.
