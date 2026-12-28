# D-0141: The day from noon to noon, a zero in doubt, and what a lean is counted from

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It adds two forms to those of [D-0017](0017-places-up-and-tiles.md)
- Decided by: the agent that builds change 0019
- Raised by: three gaps in [contract-gaps.md](../contract-gaps.md). Each of them put a sun or a moon in the wrong part of the sky, and nothing was said

## Decision

**A recipe may give the day of a ground, from noon to noon.** It says how long that day is, and names one noon. That is an instant at which the lamp stands over longitude 0.

```yaml
turn: { day: 24 hours, noon: 2000-01-01 12:00 }
```

The other form stays, `{ period, zero }`, for a ground that is measured against the stars. A day becomes such a period and such a zero as the world is read. So the cook, the brain and the oracles know one form only.

- **The lamp.** Go up from the ground, and begin with the body itself. The first thing that goes round a lamp counts: one whose parent is a lamp, or has one in its middle. A body is a lamp where it gives light in any of its phases. The year is the period of that orbit.
- **The period.** In one year the ground turns once more than there are days. Where its up points away from that of the orbit, it turns once less. The period is the nearest whole nanosecond.
- **The zero.** It follows from where the lamp stands at the noon that the recipe names.
- **What is refused.** A day where nothing goes round a lamp, because no noon comes there. A day for which the ground would have to turn backward, or keep still.

**A zero may be in doubt by a 36th of its period, and by no more.** That is 10 degrees of the way round. It holds for the `zero` of an orbit, of a turn and of the arms of a disc, and for a `noon`. So a bare day is enough for an orbit of 18 days or more, and a bare year for one of 19 years or more. The message names the instant in the middle of what was given. An author who is content with it can write that.

**A lean says what it is counted from, wherever that is not plain.** The word is `against`.

```yaml
place:
  orbit:
    radius: 3.844e8
    period: 27.321661 days
    zero: 2000-01-06 18:14
    lean: { by: 5.1, toward: 90, against: orbit }
frame:
  lean: { by: 6.7, toward: -90, against: orbit }
```

| The lean of | `against: axes` | `against: orbit` |
|---|---|---|
| An orbit | The axes of what it goes round | The orbit of what it goes round |
| A frame | The axes of the parent | The orbit of the thing itself |

- The longitude that it leans toward is counted along the same. An orbit has its longitude 0 where it starts, and its longitude 90 a quarter of the way round.
- The check asks for the word where the axes and the orbit do not lie along each other. Where they do, both say the same, and the word can be left out.
- `against: orbit` is refused where there is no orbit to count from.
- The world keeps the word. Two leans, one after the other, are not one lean.

## Why

**A period against the stars is hard to give well enough.** That of the first tiny world had six digits, 23.9345 hours. At noon its sun stood over longitude -1.5 on 21 June 2000, and over -153.9 on that day of the year 1000. To stay within a degree for so long, a period needs nine digits. And whoever writes `period: 24 hours` has noon at midnight half a year later. A day of 24 hours is what people know, and it is exact.

**The lamp still strays, and it has to.** It goes along a circle that lies askew over the ground. So it runs ahead of the clock in one part of the year, and behind it in another. Take the angle between the two. The tangent of its half, squared, is the sine of the most that the lamp strays. For the 23.4 degrees of the first tiny world that is 2.46 degrees either way.

**A date in doubt is a place in doubt.** With `zero: 2000` that sun stood over latitude 4.1 late in June, and not over 23.4. The limit of 10 degrees is a choice, and no measurement stands behind it. It lets an orbit that takes millions of years start at a year.

**Sources give leans both ways.** The moon of the first tiny world was meant to go round at 5.1 degrees to the orbit of its planet. Its recipe gave 28.6 degrees from the axes of the planet, and toward the wrong side. So the moon went round at 52 degrees to that orbit, and nothing was said. Whoever has to say what a lean is counted from sees that there are two.

**Every machine has to come to the same.** Pages are named by what they hold. So the period is a quotient of whole numbers, and the angle of the lamp is closed in on by halving, with the sines that all else uses. `Math.atan2` may give another last digit on another machine.

These were left alone:

- **Letting the brain know the day.** It would then have two forms to hold to one truth, and would need the year of another thing to turn a ground.
- **Letting a lean count from an orbit wherever there is one.** Recipes that were sound would have changed without a word.

## What it gives up

- Noon is not at twelve on every day. At the noon that a recipe names, the lamp stands over longitude 0 exactly. A whole number of days later it can stand up to 4.9 degrees from there, for a ground that leans by 23.4. That is 20 minutes. Where the recipe names a noon at the height of summer or of winter, it is half of that at most.
- The noon of a moon is that of its planet, as if it lay in the middle of it. For a moon as far out as ours that is wrong by at most 0.15 degrees.
- Where a ground turns more slowly than it goes round its lamp, and the same way, the lamp rises in the west. No day can say that. Such a recipe gives the period and the zero.
- An orbit can still start up to 10 degrees from where it should, and nothing says so.
- The leans of planets have one more word wherever their system leans against the disc of its galaxy.

## What it changes

- `contract/places.ts` has the new words, and `contract/things.ts` what a recipe says of a frame. `contract/turns.ts` works out the turn, and `contract/fit/frames.ts` has the checks.
- What the brain had of axes is in `contract/axes.ts` now, because the contract needs it as well. The brain takes it from there.
- `docs/design.md`: "Three frames". `docs/glossary.md`: a lean, noon and a day. `docs/contract-gaps.md`: three rows are gone.
- In the first tiny world the home planet has a day, its moon goes round where it was meant to and turns one face to it, and the giant says what it counts from. In the second, the leans say so too. A zero that was in doubt is written out as the instant that it was taken for. The names of the pages that hold the turns and the leans have changed.

## How it is tested

For gates 1 and 2, which rest on the same places.

- `tests/contract/days.test.ts` has three turns by hand. In 300 grounds drawn by lot the lamp stands over longitude 0 at the noon that is named, to a billionth of a degree. At other noons within a million days it strays as far as is said above, and no further. In the first tiny world the sun stands where it should at twelve in June and December, in 2000 and in the year 1000.
- `tests/oracles/pin.test.ts` has both forms of a lean by hand. `tests/brain/leans.test.ts` holds the brain against the oracle in 150 worlds in which everything leans.
- `tests/contract/bad` holds each refusal.
