# D-0004: At speed a thing shows a designed look, and nothing flashes

- Date: 28 December 2026
- Status: accepted. The first rule is what the owner asked for, and is listed as assumed until confirmed (D-0013, question 2). [D-0050](0050-what-a-journey-shows-between-two-stops.md) narrows the sixth: a stop is a jump only where it is opened by itself. [D-0190](0190-one-hour-and-one-day-at-speed.md) narrows the first and the fourth: at speed a view keeps one hour of the day and one day of the year, and what goes round beside it is a ring from 9 rounds a second on
- Decided by: the designer
- Raised by: review, blocking fix 8 (all three reviewers)

## Decision

Six rules replace the three of the first design.

1. **Each kind has a look for speed, made by rule from what the cook knows.** A track becomes a ring, brighter where the thing dwells. A turning thing becomes its average about its axis. Day and night become an even light. Many small changes become the summary of the level above. A happening shorter than one picture becomes a mark. A recipe may give a look of its own instead. The look for speed is a designed stand-in. It never shows light where none could be seen, and it is not promised to equal the true average.
2. **What repeats is worked out and never sent.** Orbits, spins, days and seasons state their rhythm, or the cook works it out. The engine compares the rhythm with the pace, which is arithmetic. No keys are stored for them.
3. **What does not repeat is read at a level in time that the line can bring.** The level read is the finest whose keys are no shorter than the time one picture covers, and which the line can bring at this pace within the limit on bytes a second. Between keys the chip blends.
4. **False motion is faded before it can lie.** Motion keeps its strength up to 0.3 of the pictures shown each second, and is gone above 0.5. At 60 pictures a second that is 18 and 30 cycles. At 30 it is 9 and 15.
5. **Nothing flashes.** A change of brightness over more than a quarter of the picture is faded into its average from 2 cycles a second and is gone by 3. For a person whose system asks for reduced motion, this holds at any size.
6. **A drag is a pace, and a jump starts afresh.** While the date is dragged, the pace is the rate of the drag. A click on the line of time, an opened link and a stop of a story are jumps. A jump averages nothing and keeps nothing from the picture before it.

A mark for a passed happening is shown while the date is within half a second of watching of it, at the pace in force. It follows from the date and the pace, and from no history.

## Why

The first design said the average is "of the finished look" and is also "prepared as levels in time". Those cannot both hold where a person can turn the view, because what hides what depends on the side seen. The research says so, and its third counterexample shows the size of the error: averages taken apart invent a glow.

The line could not carry the old rule either. One plain layer of 30 tiles at 16 KB, with a new key for every picture, needs about 29 MB a second against a limit of 2.4. One reviewer worked that sum and the designer repeated it.

The 18 and 30 cycles were a test for false motion. They are no rule for comfort. Over a town at ten days a second the whole picture would go light and dark ten times a second. The web's accessibility standard allows no more than three flashes a second over a large area.

The owner's message asked for less than a true average: "a 'time is moving too fast' visual", such as the cloud becoming "a sort of blur-ish thing until we catch up".

## What it gives up

A promise that every picture at speed equals a slow average of its span. That is kept only for fixtures with an exact answer.

## What it changes

`docs/design.md`: "When time runs too fast to show", promise 12, the new promise that nothing flashes. `docs/limits.md`: the two cut-offs and the rule on flashing.

## How it is tested

Gate 12 and gate 18. Four fixtures with exact answers: a wheel, an orbit, a lamp behind a door, smoke across a bright source, swept through 59, 60, 61 and 119 cycles a second, forward and backward. Day and night at a town at every pace from an hour a second to a year a second, under a flash meter. The meter also runs over every journey of the rig and every story the site ships.
