# D-0230: Today runs at its own pace, and keeps to a small part of the line of time

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. The numbers are proposals
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a film of the first view, in which somebody lets time run

## Decision

**1. The flow of each thing has slowed down to its pace of today where the last year of the release begins.** So on the day of the first view, and on any other day of that year, time runs at the pace at which the thing is best watched today: two hours a second over the Earth, one over Jupiter, ten days for the whole Solar System.

**2. What comes after a flow has slowed down to its last pace has at most a sixteenth of the line of time.** Within it, each second of watching still has the same room, and so it is in all that comes before. More steps with that same pace may follow. They say how time runs from close by ([D-0231](0231-the-closer-the-slower.md)), and the line goes by the paces from afar.

## Why

**The pace of today was never seen.** Between two steps the pace changes evenly with the date ([D-0027](0027-each-thing-has-a-flow-of-time.md)). All 21 flows of the Solar System had their last step where 2026 ends. Then a hundred days before that end the Earth still runs at 59 days a second, whatever its last step says. That was the first view. Whoever let time run there saw the seasons race by for eight seconds. Then day and night flashed, with the Milky Way flaring up behind the Earth, and time was over.

**Why today has less room.** At two hours a second the year 2026 takes 73 minutes to watch, and the four and a half billion years before it take nine. By the old rule that one year would fill nine tenths of the line of the Earth.

**Why not by a sum that squeezes all slow stretches.** The day of the great impact, or the first second after the Bang, are slow because they are worth it. Only the last stretch goes on for as long as the release happens to last.

## What it gives up

- On the last sixteenth of a line, a drag goes further in time for each second of watching than elsewhere.
- Whoever comes from the past into today sees time slow down over some seconds, and once or twice day and night go by quickly.
- When the present of the release moves on, the last steps have to move too. A test says so.

## What it changes

[design.md](../design.md): "The line of time". [time-and-scale.md](../time-and-scale.md): the table of paces. In the code: the last steps in `content/cosmos/solar-system.yaml`, and `apps/omnia/ages.ts`.

## How it is tested

- `tests/content/first-view.test.ts`: at the date of the first view, each thing that has a flow runs at the last pace that its recipe gives.
- `tests/omnia/ages.test.ts`: on the line of a planet whose last year runs by the hour, that year has a sixteenth, each day in it has the same room, and so has each second of watching before it. The same holds where time runs slower from close by in that year.
- `tests/content/first-view.test.ts`: on the line of each thing of our own block, the ages before 2026 have more than nine tenths.
