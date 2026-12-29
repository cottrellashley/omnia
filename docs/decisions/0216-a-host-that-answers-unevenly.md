# D-0216: A host that takes another time for each page

- Date: 29 December 2026
- Status: accepted. Its numbers come from a model of the line, and no measure laptop took part
- Decided by: the agent that keeps the way fast
- Raised by: a ride over the public page, where each file took another time. The public page was not held back by it, as a later look at that ride showed

## Decision

[D-0067](0067-how-much-is-under-way.md) stays as it is for a host that takes the same time for each page. **Where the host takes another time for each, the gauge goes by many pages, and not by one.**

- **It knows such a host by the order in which the pages come.** Over an even host they come in the order in which they were asked for. The host is uneven once more than half of the last 32 pages came after one that was asked for later. The gauge goes back to the first rule as soon as that is no longer so.
- **The round trip is then the usual time of a page that waits for no other**, and not the shortest. A page waits for no other if it had at most 40 kB under way with it, its own bytes among them. Of the last 32 such pages the gauge takes the time that a quarter of them kept to.
- **How long the pages take is told in the same way.** Of the last 32 pages that say something of the line it takes the time that a quarter of them kept to, against that round trip. Each page that comes speaks with that number, and not with its own time.
- A page that found the line free never speaks for less than is allowed.
- When what is allowed has halved, up to 40 kB may still be asked for while the gauge waits for the line to be empty.

All these numbers are proposals.

## Why

**The public page lies on such a host.** It sends 1,352 small files on the way in to New York. From the owner's Mac one took 130 ms in the middle, 303 ms for 95 of 100, and 631 at most. The way itself takes a small part of that. The rest is the host, and it is another time for each file.

**In a model the first rule takes that for a full line.** It holds each page against the fastest one that ever came. So nearly every page seems to have waited, and each tells the gauge to ask for less. In the end two or three pages are under way on a line that has room for a hundred.

**The public page itself was never so badly off.** On the owner's Mac, with the first rule, up to 148 files were on their way at once, and all 1,352 of the way in came. 36 of 100 pictures lacked a piece, and it was 35 of 100 with the pages on the machine itself. So the model is harsher than that host was, and nobody knows why. The new rule guards against a host as the model has it. On the public page it changes nothing that a visitor would see.

These are both rules in a model of the line, with pages of 1.5 to 16.5 kB. A zoom asks for 2.4 MB a second in it, or for all that the line can bring where that is less. The host takes a time of its own for each page. The first number is its middle, and in the third column the slowest 5 of 100 take more than three times as long. Each number is the middle of 12 runs, and says how much of what was asked for came.

| The line | An even host, before and now | 20 ms, a little uneven | 100 ms, as uneven as the public page |
|---|---|---|---|
| 8 Mbit/s, 120 ms | 98%, 98% | 98%, 98% | 60%, 97% |
| 15 Mbit/s, 40 ms | 99%, 99% | 99%, 99% | 21%, 97% |
| 30 Mbit/s, 60 ms | 99%, 99% | 99%, 99% | 20%, 98% |
| 100 Mbit/s, 20 ms | 101%, 101% | 101%, 101% | 15%, 99% |
| 300 Mbit/s, 15 ms | 101%, 101% | 101%, 101% | 14%, 99% |

**What a visitor sees of it.** The real brain and the real loader went the way in to New York, at one power of ten a second, over a modelled line of 100 Mbit/s with a round trip of 20 ms and such a host.

| | Before | Now |
|---|---|---|
| Files that came on the way | 264 | 1,420 |
| Ground that is drawn at least half a level too coarse | 75% | 2% |
| Ground that is drawn at least one and a half levels too coarse | 31% | None |

The column "now" also has [D-0224](0224-what-stands-on-a-ground-comes-early.md), which asks for houses earlier.

**Two simpler rules failed.** With the mean in place of the quarter, a few pages that came late by chance made the gauge ask for ever less, or for ever more. A rule that held how far the times lie apart against their mean could not tell an uneven host from a line whose queue was filling. The order of the pages can.

## What it gives up

- **On a slow line with such a host, a page that is wanted at once waits longer.** With 8 Mbit/s and 120 ms it is 382 ms in the middle, and it was 241 while two fifths of the line stood idle.
- With a host that takes 150 ms in the middle, and for some pages a second, the gauge still fills only 88 to 97% of the line.
- A line that loses many packets may look like an uneven host, because its pages come in another order too. The gauge then asks for more than the first rule would. It was not tried on such a line.
- The model has one kind of unevenness, and the public page did not suffer from it as the model does.

## What it changes

[D-0067](0067-how-much-is-under-way.md), which points here. `docs/limits.md`: "The line". In the code: `engine/load/gauge.ts`.

## How it is tested

- `tests/load/gauge.test.ts`: over four lines and two uneven hosts, at least 85% of what a zoom asks for comes, and the usual page takes less than three times as long as it must. An uneven host is told from an even one. With the rule of D-0067 alone, five of these tests fail. All its older tests stand as they were.
- It belongs to gates 7 and 16.
