# D-0232: Another pace comes in by and by, and the light with it

- Date: 29 December 2026
- Status: accepted. The owner asked the agents to choose, and may still say otherwise. The numbers are proposals, and no measure laptop has tried them
- Decided by: the agent that watches how each scale and each moment joins the next
- Raised by: a film of time that starts over a globe of ice. The light went from night to afternoon within one picture

## Decision

By [D-0190](0190-one-hour-and-one-day-at-speed.md) a picture at speed keeps one hour of the day and one day of the year, and what goes round beside it is a ring. At rest all of that is as it is on the date. So whoever starts time, stops it or sets another pace asks for a picture that is lit from another side. This note says how it gets there.

**1. The light swings over, and time waits for it.** All that goes round is shown by the pace before and by the new one, each for a share. The share of the new one grows from nothing to all. Meanwhile the date keeps the slower of the two paces. So for a faster pace the light swings first, and then time speeds up. For a slower one time slows down first, and then the light swings.

**2. It takes half a second for half of the way round, and less for less.** Whatever has furthest to go counts: the light over the ground, the body on its orbit, or a ring that comes in. What goes on by itself in that time counts as more of the way. Where nothing has to go anywhere, as among the galaxies, it takes no time at all.

**3. It sets out by the shorter way, and keeps to it.** The Sun itself goes on meanwhile and may come to the far side. The picture then does not turn back. Where somebody sets a third pace amid that, the light sets out from where the first two show it together.

**4. The flow of another thing comes in the same way.** A zoom may lead from the flow of one thing into that of another. The pace then goes over within a second, as if somebody had set it. Close to an end of time it takes less: no longer than time would take to that end at the pace before. So a slower flow never comes too late.

**5. The hour of speed comes and goes with its ground.** A body may go through a change that leaves it without a stable surface, or gives it one, as the Earth does at the great impact ([D-0048](0048-how-a-ball-changes-with-time.md)). Over that change the light goes over from where the stars have it to that hour, or back. So it does between two phases of different size, which have their grounds in front from different widths on.

**6. The season comes back before the present.** At speed a ground shows its whole year at once ([D-0076](0076-the-ground-follows-the-date.md)). Where time slows down into an end of the release, the snow and the leaves of that day come by and by, as the lamp goes to where it stands on it.

A pause still ends on a date that looks the same (D-0190), so there nothing has to swing. Where time has only just begun to run, that date may lie too far off for its speed. Then time stops where it is within half a second, and the light swings back.

A view holds the paces that it is shown by while they change, with the share of each and the date on which it came in. So a picture still follows from its view and its window alone. A link leaves them out.

## Why

**Why not by the speed of each picture.** It was so, and that was the fault. Time that starts goes from nothing to a million years a second within a second. It passes the few paces at which the light comes to a stand within the first picture. A slower start does not help, because the paces that people watch are a million million times apart.

**Why the date waits.** At any speed between the two the light would go round many times on its way, and flicker.

**Why the hour has to follow the ground.** It counted from the width alone. So whoever watched the young Earth from afar while time raced saw its light go round by up to half a turn in one picture, a thousand years after the great impact.

**What it did.** A film was made of the Earth 722 million years ago, as time starts at three million years a second, with a look every tenth of a second. Before, the light of the whole picture went over within one tenth, by a step of 30 of 255. Now it swings over in four, by 13, 16, 13 and 5.

In a test, a person sets three paces one after the other over a ground, each at any moment. In both tiny worlds together these were some 53,000 pictures, at 60 a second. The light never goes more than 16 degrees in one picture, where it goes up to 6 by itself. Each picture by its own speed gave up to 172.

## What it gives up

- After a press on "play", time begins to run up to half a second later.
- While the light swings, it stands at an hour that is neither that of the date nor that of the speed. The line of time tells the date.
- At a pace that stays between 1 and 1.5 rounds a second, the light goes on hurrying through the far side once a round, as D-0190 says.

## What it changes

- `docs/design.md`: "How a person moves" and "When time runs too fast to show". `docs/limits.md`: "A change of pace". [D-0027](0027-each-thing-has-a-flow-of-time.md) gave up that the pace jumps between two flows. It no longer does.
- In the code: `engine/brain/changing.ts` is new and says how long a change takes. `clock.ts` counts it, `rounds.ts` and `racing.ts` show it, and `engine/run/going.ts` sets it off. `contract/view.ts` has `roundsBy`.

## How it is tested

- `tests/brain/changing.test.ts`, on both tiny worlds: the light never flips, however often and however quickly somebody sets another pace. The same holds for a body on its orbit and for a ring. Time keeps the slower pace meanwhile.
- `tests/brain/racing.test.ts`: nothing jumps where a ground comes or goes by the date, over the body itself and over a thing on it, whether time stands, creeps or races.
- `tests/brain/ground-by-date.test.ts`: over the two seconds before the present the season of that day comes back evenly.
- `tests/brain/clock.test.ts` holds the date of every picture against sums that are made half a picture at a time.
- `tests/run/going.test.ts`: on a long zoom out, no picture covers much more or less time than the one before it, and time never runs into its end.
- Gate 12 and gate 18.
