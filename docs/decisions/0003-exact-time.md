# D-0003: Exact time as a day number and nanoseconds

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. It may change before version 1 is frozen at the end of milestone 1. [D-0015](0015-exact-time-in-words-and-numbers.md) adds how a date is written, rounded and refused. [D-0022](0022-notches-and-addresses.md) replaces how dates reach the chip. [D-0031](0031-time-finer-than-a-nanosecond.md) lets a date go on after its nanoseconds
- Decided by: the designer
- Raised by: review, blocking fix 7. The three reviewers differ: two ask for one uniform line, one for whole ticks in named stretches

## Decision

**The main line.** A date is two whole numbers: a day number, and the nanoseconds since the start of that day. In the first instants of something it has more digits after those (D-0031).

| Part | Rule |
|---|---|
| A day | Exactly 86,400 seconds of uniform time. It is a count, and no calendar day |
| Day 0 | Where it falls is data of the release. For our world it starts at 00:00 on 1 January 2000 |
| The nanoseconds | From 0 to 86,399,999,999,999 |
| Order | By day, then by nanoseconds, then by the digits after them. No date is ever held as one decimal number |

Both numbers are exact in a plain JavaScript number. The age of the universe, 13.8 billion years, is about 5.04 × 10^12 days, and one day is 8.64 × 10^13 nanoseconds. Both are far below 2^53, which is about 9.0 × 10^15.

**Finer clocks.** A happening that needs steps shorter than a nanosecond, or steps counted from its own start, carries a clock of its own: a name, the length of its tick as a fraction, and the date on the main line where its tick 0 falls. The first instants after the Bang and the hours of a collision are of this sort. Where the place of tick 0 on the main line is uncertain, the clock says so with a doubt, and the view shows both facts: the exact time inside the happening, and the doubt of the year.

**Dates in recipes.** An author may write a date as loosely as the source gives it: a year, a year with a doubt, a span. The cook turns each into one exact date for deciding what is there, and keeps the doubt beside it as evidence. A bare year becomes the middle of that year, with a doubt of half a year. A recipe may give the best date itself.

**The calendar.** A calendar is a named way of showing a date, and a release names the one it uses. The first is the Gregorian calendar, carried back before its invention, with a year 0. A made-up world may name another. Leap seconds are not modelled: the main line is taken as equal to clock time on the Earth.

**Today.** A release names its present instant. Nothing in the block is later than that, and a link saved at "now" holds the date itself.

**On the chip.** The chip never sees a full date. It gets small numbers counted from an epoch of its page, in the units of that page. One 32-bit number for the age of the universe could not tell apart two dates less than 1,024 years from each other.

## Why

Change 2 builds exact time, and the design gave no tick, no size of number and no list of stretches. A single uniform line removes most of the joins between stretches, and the tests of those joins. One floating-point number of seconds would be too coarse near the age of the universe, where its steps are 64 s apart. One 64-bit whole number of nanoseconds spans only about 584 years. Two whole numbers avoid both.

## What it gives up

Leap seconds, and the difference of about a minute between the kinds of clock time used in astronomy, are ignored.

## What it changes

`docs/design.md`: "Exact time and the line of time", and the bullet on time in "One surface, from orbit to a street". `contract/time` in change 2.

## How it is tested

Gate 6. Dates one tick before, on and after every start and end. Day arithmetic across day 0, across the first day of the block and across the release's present instant. A round trip through the calendar for 10,000 random dates. A finer clock whose place on the main line has a doubt.
