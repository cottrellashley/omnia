# D-0234: A date picked by hand shows the ground by daylight

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a look at 12 old dates on the line of time. On 4 of them the Earth was a black ball

## Decision

**1. The page says how exactly a date is meant.** Beside the date it gives a doubt: how far off the one that is meant may lie, either way.

| Who picks a date | How far off it may lie |
|---|---|
| By a click or a drag on the line of time, or a key on it | The time that one pixel of the line holds |
| By the name of a moment | The doubt that its recipe gives |
| By the name of an age | Half of its length |
| By the name of a thing that is gone today | Half of the time in which it was there |
| By typing a year or a day | Half of that year or day |
| By the name of a town in the search ([D-0268](0268-towns-can-be-looked-for.md)) | A day |
| By an end of the line, the present, a link, or typing an hour | Not at all |

No doubt counts for more than a thousand years, because the page tells the date in words and those should stay.

**2. The view goes to the date near by that looks as time at speed does.** By [D-0190](0190-one-hour-and-one-day-at-speed.md) that is an afternoon under the eye, or at the place that the eye is about to fly to, on the same day of the year at each date. Only what goes round within twice the doubt is moved. So the view comes hardly further from the date than the doubt. Where somebody can pick an hour, that hour is shown.

## Why

**An hour that nobody has picked is a random one.** One pixel on the line of the Earth holds some millions of years, and that is a thousand million days. So half of all clicks led into the night, and a drag along the line made the light flicker from pixel to pixel. Of 172 dates spread evenly along that line, 65 were dark under the eye. Of the 22 that were picked on it since, none is. The darkest of them lies in the days after the great impact, where a pixel holds less than a day.

**Why not the hour of the view before.** Whoever looks at the night side would then see a black ball through all ages. Time that runs goes to the afternoon as well, so a date is lit alike whether somebody runs to it or picks it.

**Why not an hour in the recipe of each moment.** Which hour is day depends on where the eye is. No recipe knows that.

**Why the engine finds it, and not the page.** To know when it is afternoon somebody has to know how everything goes round. The brain does, and time that comes to rest already asks it the same.

## What it gives up

- The mark on the line can stand up to a pixel beside the hand.
- Where one pixel holds less than some 16 hours, the light goes round under a hand that drags.
- To see a night of long ago, somebody has to type the hour, or let time run slowly from there.
- The index of names does not hold the doubt of a moment. The page has it from what took place in the block. Should a release ever hold more moments than are sent with it, those beyond would be gone to on the very instant that their recipe gives.

## What it changes

- [design.md](../design.md): "The line of time", and the sixth rule under "When time runs too fast to show". [vision.md](../vision.md): "Time at every scale".
- In the code: `engine/brain/near.ts` is new, and the action `date` may carry a `doubt`. In the page `apps/omnia/meant.ts` is new, and says how exactly each date is meant.

## How it is tested

- `tests/brain/landing.test.ts`: over a planet like Mercury, a date with a doubt comes to the afternoon wherever its day is short enough. It lies hardly further off than the doubt, never outside the release, and never on an end that was not picked. With a small doubt it is that very instant.
- `tests/run/wire.test.ts`: the run goes there as well, among 10,000 random actions.
- `tests/omnia/meant.test.ts`, `ages.test.ts` and `find.test.ts`: what the page says of each date.
- Gate 18, for a hand that drags.
