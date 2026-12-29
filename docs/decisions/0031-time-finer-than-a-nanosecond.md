# D-0031: Time finer than a nanosecond

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds to [D-0003](0003-exact-time.md) and [D-0015](0015-exact-time-in-words-and-numbers.md)
- Decided by: the owner, that time flows very slowly at the start of the universe, because inflation happens in a fraction of a second (R41). The agent that builds change 0019, how a date and a pace say so
- Raised by: a gap in [contract-gaps.md](../contract-gaps.md). A date was a whole number of nanoseconds, and inflation was over 10^-32 of a second after the Bang. So the first picture after the Bang came too late for it, and no flow could begin before it

## Decision

**A date may go on after its nanoseconds.** It then holds what has gone of the next nanosecond, as the digits after a point, and up to 45 of them. So the finest step of time is 10^-54 of a second. The shortest time that physics knows, 5.4 × 10^-44 of a second, has 54,000 million of them.

| Where | How it stands there |
|---|---|
| In the code | `{ day: 0, nanoseconds: 7, finer: '25' }`. It ends in no 0, so each date is written in one way only |
| In words | `0120-03-09 00:00:00.00000000725`. The seconds may have up to 54 digits after the point |
| In a link | `date=0,7.25` |

A date without such digits is what it was before, and nearly every date is one. The order goes by the day, then by the nanoseconds, then by the digits.

**A length of time may be written with a power of ten:** `10^-36 seconds`, or `3 x 10^-36 seconds`. So a flow can begin with inflation, and two steps are enough from there to 300 million years:

```yaml
flow:
  - { pace: 10^-36 seconds }
  - { after: 300000000 years, pace: 300000000 years }
```

**A size of what grows may say how long after the start it comes,** with `after`, as a step of the flow does. So nobody writes the first instants as dates with 36 digits. Such a size is known no better than the start is.

```yaml
reach:
  grows: with its age
  sizes:
    - { after: 10^-36 seconds, metres: 6.0e-26 }
    - { after: 10^-32 seconds, metres: 7 }
    - { after: 1 second, metres: 8.6e16 }
```

**What lasts for less than a thousandth of a second is reckoned to the finest step.** From there on a sum is rounded down to the nanosecond, as D-0015 has it. A date that has gone on for so long does without its finer digits. Nobody sees them any more, and no run drags 45 digits through a billion years.

**The two sides of an instant lie one finest step apart,** and no longer a nanosecond. So a date can stand before, on and after a change that comes 10^-36 of a second after the Bang.

**A tick of a finer clock falls on a date of its own.** One of 10^-43 of a second after the Bang is a date like any other now. The clock stays, because it says what the time is counted from, and what is in doubt.

Two things stay as coarse as they were:

- **What comes round takes a nanosecond at least,** and its period is told in whole ones. Something faster is refused, with the advice to let it keep still.
- **What is on a ground starts and ends on a whole nanosecond.** The pages of a ground hold whole ones, and no house was ever built in less.

**A moment still lasts for one nanosecond.** In the first instants that is long. A happening there says from when to when it lasts, with a `life`.

## Why

**The age of the universe goes through equal powers of ten in equal times of watching.** From 10^-36 of a second to the first nanosecond a run by the flow takes 62 s. That stretch was missing whole, and it holds inflation, the first matter, and the parting of the forces.

**Why not a clock and a tick in the view,** as the list of gaps had proposed. Then a date would have two forms. To tell which of two comes first, each place in the engine would need the clock of the one and its place on the main line. With digits there is one form, and one order.

**Why digits as text.** One decimal number holds 15 digits, and a sum of two such numbers can lose all of them. Text of digits is exact, stands in a page as it is, can be read by a person, and has the right order as it stands.

**Why not one large whole number for all of a date.** JSON holds none, and a sum with one takes many times as long as with two plain numbers. Every picture compares thousands of dates.

## What it gives up

A date with digits costs more in each sum. No thing that was in the block before has one.

## What it changes

- `contract/time`: dates, spans, words, clocks, flows, and how a run goes by them. `contract/link.ts`: how a link writes a date.
- `engine/brain/clock.ts`, `flow.ts` and `time.ts` reckon in the finest steps. `cook/map` and `cook/cover` tell apart two dates in one nanosecond.
- [D-0003](0003-exact-time.md), [D-0015](0015-exact-time-in-words-and-numbers.md), [D-0027](0027-each-thing-has-a-flow-of-time.md) and [D-0143](0143-how-a-thing-grows.md). `docs/design.md`: "Exact time and the line of time". `docs/vision.md`, `docs/time-and-scale.md` and `docs/glossary.md`. `docs/contract-gaps.md`: two rows are gone.
- The flow of the first tiny world begins at 10^-36 of a second.
- In the first thousandth of a second the buttons of the page for a faster and a slower pace go through nine more steps, from 10^-36 to 10^-12 seconds in each second of watching.

## How it is tested

This is part of gate 6.

- `tests/contract/time/dates.test.ts` compares order, differences and sums with plain arithmetic on one whole number, for 10,000 dates with up to 45 digits more. Half of the pairs lie in one nanosecond.
- `tests/contract/time/flow.test.ts` draws flows by lot that begin between 10^-36 of a second and a thousandth in each second of watching. A run agrees with one in small steps, and comes back to where it was.
- `tests/brain/flow.test.ts`: right after the start of the first tiny world, a run comes as far as the rule says, to 12 digits. `tests/brain/clock.test.ts` does the same for paces that somebody sets.
- 10,000 views go to a link and back, and half of them have such a date.
- `tests/contract/bad` holds each refusal.
