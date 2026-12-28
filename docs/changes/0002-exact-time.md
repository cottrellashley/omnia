# Change 0002: Exact time

- Milestone: 0
- Needs: change 1
- Needs the owner: no
- Gates it moves: 6 (time)

## Why

Whether a thing is there is settled exactly, at every scale of time from the first instants to today. Everything else stands on this.

## Build

In `contract/time`, with no use of any other folder.

- **A date**: a day number and the nanoseconds since the start of that day, as two whole numbers. A day is exactly 86,400 seconds. Where day 0 falls is data of a release, and the code holds no date of our own world.
- Order, equality, and the difference of two dates as a whole number of days and nanoseconds. Adding a span to a date.
- **A finer clock**: a name, the length of its tick as a fraction of a second, the date on the main line where its tick 0 falls, and the doubt of that date. Converting a tick of a clock to the main line, exactly where it lands on a whole nanosecond and with a stated rounding where it does not.
- **A date with a doubt**, as recipes give them: a year, a year with a doubt, a span, a full date. Each becomes one exact date and a doubt. A bare year becomes the middle of that year.
- **A calendar**: a named way to turn a date into words and back, for showing and for typing. A release names the one it uses. The first is the Gregorian calendar, carried back before its invention, with a year 0, anchored where the release says day 0 falls.
- **A pace**: how much of the block's time passes in one second of watching, and the time that one picture covers at a given count of pictures a second.
- **Small numbers for the chip**: the notch that a date has reached among the dates of a page, and the share that is gone between two of them. Decision note [D-0022](../decisions/0022-notches-and-addresses.md) put these in the place of offsets from an epoch.

## Tests

- Order and difference across day 0, across a change of day, and across the first day and the present instant of a made-up release.
- For 10,000 random dates over 13.8 billion years: to the calendar and back gives the same date.
- Every sum is exact: no test may pass by rounding. One test proves that a date built from a single decimal number of years would fail.
- A finer clock with a tick of 10^-43 s, and one with a tick of one second counted from a collision whose year has a doubt of a million years.
- A bare year, a year with a doubt, a span, and a wrong date that gets a plain message.

## Done when

- The tests pass, and the one command is green.
- Nothing outside `contract/time` and its tests changed.

## Do not

- Do not model leap seconds, or the kinds of clock time used in astronomy.
- Do not hold a date as one floating-point number anywhere, even in a test helper.

## Read first

[design.md](../design.md): "Exact time and the line of time". Decision note [D-0003](../decisions/0003-exact-time.md).
