# D-0147: What goes round ever faster or ever slower

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds one form to those of [D-0017](0017-places-up-and-tiles.md) and [D-0141](0141-days-zeros-and-leans.md)
- Decided by: the agent that builds change 0019
- Raised by: a gap in [contract-gaps.md](../contract-gaps.md). The Moon was once ten times as close as today and has drifted off ever since, the day of the young Earth had some five hours, and the giant planets have moved. An orbit was one circle at one speed for ever, and so was a turn

## Decision

**An orbit and a turn may have keys.** Each key has a date, and says all that the plain form says. The zero is given once, beside the keys, and so is the lean.

```yaml
place:
  orbit:
    keys:
      - { date: -4519000000, radius: 23927690, period: 10.2 hours }
      - { date: -2460000000, radius: 320079040, period: 20.86 days }
      - { date: -10000, radius: 383397800, period: 27.321661 days }
    zero: 2000-01-06 18:14
frame:
  turn:
    keys: [{ date: -4519000000, day: 5 hours }, { date: -10000, day: 24 hours }]
    noon: 2000-01-01 12:00
```

- **Between two keys the radius goes over evenly with the date, and so does the number of rounds in a day.** Before the first key all is as on the first, and after the last as on that.
- **How far round something has come is a plain sum**, from the zero to the date. While a speed goes over evenly, the way is that at the middle of two speeds. So nothing jumps, at a key or anywhere, and each date gives one answer whichever way led there.
- **The sum is made in whole numbers**, of nanoseconds and of parts of a turn. 2^96 parts make one turn. The angle is rounded once, at the end. Every machine comes to the same.
- **A day from noon to noon may have keys too.** It becomes a turn against the stars as the world is read, as D-0141 has it. The year of its orbit may change as well. So the turn gets a key on each date on which either has one, and between two of those the sum of both goes over evenly. The lamp stands over longitude 0 at the noon that is named.
- **The zero may be in doubt by a 36th of the period that holds on its date.**
- **What follows from the width of a view goes by the furthest that a thing ever lies out.** That is how the middle of a picture slides on the way in, and which page a thing lies in. So no view slides because an orbit grows. The line of an orbit, and the way that a mark comes out of the one in its middle, go by the date.
- **What is refused.** A list with one key, a key that says the same as those beside it, keys out of order, and a key that counts on no date of its thing. An orbit by keys has to lie within the reach of its parent at each of its keys as well.

## Why

**The rate goes over evenly, and not the period.** Then the way is a sum of products, exact in whole numbers. If the period went over evenly, the way would be a logarithm. After four billion years it has 10^12 turns, and an ordinary number has no digits left for the part of a turn that is seen.

**One zero for all keys.** With a zero in each key, the thing would jump at every key, because no author can give the angle of a body billions of years ago to a degree.

**What is true today stays exact.** After its last key an orbit goes on as a plain one does. So the last key belongs before all that people have dated.

These were left alone:

- **A law of growth, such as "with its age".** The Moon follows none. The pull of the tides changed with the shape of the seas. More keys tell it as closely as anybody knows it.
- **A lean by date.** No source of the first worlds gives one.

## What it gives up

- Where something stood on its round billions of years ago is not known to anybody. The engine draws it where the sum says, and does not say that this is a guess.
- The radius and the period are given apart. Nothing asks whether a body can go round so far out in that time.
- The day reaches back from its last key. With the last key in 1700, the sun of the first tiny world stood 8.7 degrees from noon at twelve in the year 1000. With a last key at -10000 it stands right in every year that a calendar counts.
- A moon that always shows one side needs the same keys in its orbit and in its turn.

## What it changes

- `contract/places.ts` has the forms and `contract/turns.ts` the sums: `degreesRound`, `periodAt`, `radiusAt` and `distancesOf`. `contract/fit/counts.ts` and `contract/fit/sizes.ts` have the checks.
- `cook/outside/sizes.ts`, `engine/brain/fixed.ts`, `engine/brain/round.ts` and `engine/brain/things.ts` ask for the radius at a date, or for the furthest.
- `docs/design.md`: "Three frames". `docs/glossary.md`: a key. `docs/contract-gaps.md`: one row is shorter.
- In the first tiny world the moon drifts off from the collision on, and the days of its planet have grown from 6 hours to 24.

## How it is tested

For gates 1 and 2, which rest on the same places.

- `tests/contract/rounds.test.ts` has one orbit by hand, and the Moon of the example with all its keys: nothing jumps at any of them, and after the last it goes on as a plain orbit. In 400 orbits drawn by lot, with keys from minutes to billions of years apart, it agrees with a slow sum in exact fractions to a billionth of a degree.
- `tests/contract/days.test.ts` draws grounds whose days change, whose years change, and both. At the named noon the lamp stands over longitude 0 to a billionth of a degree. On other dates it is where the days since then say, as near as D-0141 allows.
- `tests/brain/leans.test.ts` holds the brain against the oracle in the same worlds, and all tests of the brain run with the moon that drifts off.
- `tests/contract/bad` holds each refusal.
