# D-0015: How exact time is written, rounded and refused

- Date: 28 December 2026
- Status: accepted, for version 0 of the contract. [D-0022](0022-notches-and-addresses.md) replaces how dates reach the chip. [D-0031](0031-time-finer-than-a-nanosecond.md) has a finer step for what lasts less than a thousandth of a second
- Decided by: the agent that built change 0002
- Raised by: change 0002, which leaves open how a date is written, which way part of a nanosecond is rounded, and what a doubt in years is worth

## Decision

**One rule of rounding.** What falls between two nanoseconds is rounded down, to the start of the nanosecond that it falls in, before day 0 as well as after. A sum that lasts for less than a thousandth of a second is rounded down to the finest step instead (D-0031). Only three sums can need it: a tick of a finer clock, the middle of a loose date, and the time that some pictures cover. A tick also says whether its date is exact. Every other sum is exact, or is refused with a message.

**A date in words.** The Gregorian calendar writes the year first, as in `0120-03-09 14:30:05.25`, with a minus before the years that come before year 0. It writes a year with at least four digits, and reads one with fewer. The time, the day and the month can be left out, in that order.

**What loose words become.**

| A recipe gives | The exact date | The doubt, either way |
|---|---|---|
| A year, a month or a day | Its middle | Half its length |
| A day with a time | That instant | None |
| A year with a doubt | The middle of that year | So many years of 365.2425 days, the mean length in this calendar |
| A span | Its middle. The span holds the whole of its last year, month or day | Half its length |
| A span with its best date | The best date | As far as the farther end of the span |

**The length of a tick** is a fraction of a second in words, such as `1/1000` or `1/10^43`. Ticks are counted by a whole number of any size.

**A pace may run back,** as a drag of the line of time does. The date of a picture is worked out from the count of pictures at this pace, and never by adding one picture to the last. So a second's worth of pictures covers the pace exactly, however long it runs.

**A stretch of time holds its first instant and not its end.** Where one thing ends as another begins, exactly one of the two is there.

**On the chip,** a date is a whole number of units from the epoch of its page, and no more than 16,777,216 of them either way. A date further off, or between two units, is refused.

**No year beyond 10 trillion is read.** Up to there, every count of days is exact.

## Why

- Rounding to the nearest nanosecond would place some ticks at an instant that has not come yet. Rounding toward day 0 would change its direction there.
- With the year first, words cannot be misread. Some people read 09.03.120 as the ninth of March, and others as the third of September.
- A plain number in JavaScript holds neither a thousandth nor 10^-43 exactly.
- A 32-bit number holds every whole number up to 16,777,216, and only some beyond it. If a count beyond it were let through where it happens to be exact, a page would pass or fail by luck.

## What it gives up

- The calendar has a year 0, so a source's 44 BC is the year -43. An author has to know this, and no other way of writing a date is read. How the site words a date for a visitor is question 25 in [open-questions.md](../open-questions.md).
- A doubt is the same on both sides. A source that is less sure on one side gets the wider doubt on both.
- A doubt beside a year is in whole years. For anything finer, a recipe gives a span.

## What it changes

`contract/time`. `docs/design.md`: "Exact time and the line of time". `docs/glossary.md`: a span, a stretch, a doubt, a finer clock and a calendar. `docs/open-questions.md`: question 25.

## How it is tested

The tests in `tests/contract/time` are the part of gate 6 that change 0002 owes.

- Order, sums and differences are compared with plain arithmetic on one whole number of any size, for 10,000 random dates over 13.8 billion years.
- The calendar is compared with a walk through 800 years, one day at a time, and with counts of days that others have published. The 10,000 dates go to the calendar and back.
- One test shows that a date held as one decimal number of years does not come back.
