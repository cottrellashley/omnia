# D-0246: The sky stays as bright while days go by

- Date: 29 December 2026
- Status: accepted. The owner asked every agent to act as it sees fit. The numbers are proposals, and no measure laptop has tried them
- Decided by: the agent that builds the way from the universe to the satellite view
- Raised by: the agent that watches how each scale joins the next. Over the Earth, at two hours a second, the sky behind the globe flared up once in every night, which is every 12 seconds of watching

## Decision

**While days go by over a globe, the sky behind it stays as bright all day.** It is as bright as the light of the whole day lets it be, and no longer goes by that of the hour. This comes in between a day in 60 seconds of watching and a day in 30.

**At rest, and at a slower pace, nothing changes.** The stars come out behind the night side of a globe, and grow faint beside its day side. That is how a camera sees it, and an eye that has the time to get used to the dark.

**The mean is that of the lit share of the globe,** over one turn of the lamp about the axis of the ground. That share follows from the date, so the same view gives the same picture.

**It counts for the ground that holds still under the eye,** and comes in from the width at which that ground comes in front, in full at half of it. Further out the globe turns, the lamp stands still over it, and the light stays the same all day.

**Where time slows down into an end of the release, the sky goes over to that of its last hour,** in the same seconds as the light does.

## Why

- **No eye gets used to the dark in six seconds.** In our own block the stars behind the Earth at a width of 22,000 km were 1.9 times as bright at midnight as at noon, and twice as bright with the Moon away. Now they stay within 2% all day.
- **What flares up draws the eye.** A person who lets time run over New York looks at the night that comes over the city, and not at the sky.
- **Not the hour of speed.** From 1.5 days a second on the light stands at one hour, and the sky could go by that. Between a day a second and that pace the light swings to and fro, and the sky would tremble with it. The mean holds at every pace, and nothing goes over a second time.

## What it gives up

- From a day in 30 seconds on nobody sees the stars come out as night falls over a globe. A pace of ten minutes a second shows it.
- Where another lit ball passes close by, the sky still goes by the light of that.

## What it changes

- `docs/limits.md`: one row under "Fast time, and flashing". `docs/design.md`: "When time runs too fast to show".
- In the code: `engine/brain/rounds.ts` says how far a picture goes by the whole day, and `engine/brain/points.ts` works out its light.

## How it is tested

`tests/content/even-sky.test.ts`, on our own block, behind the Earth, Mars and Saturn. The sky is as bright at every hour, and as in the mean over a day at rest. At a day in more than a minute it is that of the hour. It never jumps, not as time speeds up, nor as the globe comes in front, nor as time slows down into the present.
