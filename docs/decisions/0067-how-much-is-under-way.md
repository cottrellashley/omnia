# D-0067: How much is under way at once

- Date: 28 December 2026
- Status: accepted. Its numbers come from one machine in the cloud. No laptop and no real line took part. [D-0216](0216-a-host-that-answers-unevenly.md) adds a rule for a host that takes another time for each page
- Decided by: the agent that measures the engine
- Raised by: [D-0066](0066-the-order-of-loading.md), which left open how the loader finds out what a line can bring

## Decision

**The loader learns how many bytes may be under way from the pages that come.** `Gauge` in `engine/load/gauge.ts` does it. The loader tells it of each page that it asks for and of each that comes, and asks it whether one more may be asked for.

- **Each page tells how much should have been under way for it to take four thirds of a round trip.** That is the bytes that were under way when it was asked for, times four thirds, over the round trips that it took.
- A page that took no more than 1.25 round trips found the line free. It tells one and a half times the bytes that were under way.
- What is allowed is the moving mean of what the pages tell. A page counts by its bytes, against all that is allowed. One that tells less than is allowed counts half.
- A page tells nothing if less than half of what is allowed was under way with it.
- **The round trip is the shortest time that a page took.** A page that had the line to itself sets it anew. When what is allowed has halved since then, the loader asks for nothing more until all is here, so that the next page has the line to itself.
- At first 200 kB may be under way, and a page is taken to need 100 ms.
- A page that the browser still had, or that failed, tells nothing. The loader sees in the browser's own record of a request whether it went over the line.

The gauge also tells how long a page will take that is asked for now. The order of D-0066 looks that far ahead.

## Why

With too little under way, the line stands idle. With too much, a page that is wanted at once waits behind all the others. Worse, the queue in front of the line runs over. Packets are lost, the line stands still for about two round trips, and then everything comes in one flood.

**No one number serves every line.** The best fixed number for the line of the limits is 285 kB. These are both, in the pinned Chrome, on lines slowed on a machine in the cloud, with one connection of HTTP/2 and pages of 24 kB. The waits are those of the middle case.

| The line | Full with | Used by 285 kB | By the gauge | A page wanted at once waits, with 285 kB | With the gauge | A whole picture after a jump, with 285 kB | With the gauge |
|---|---|---|---|---|---|---|---|
| 8 Mbit/s, 120 ms | 120 kB | 76% | 81% | 351 ms | 206 ms | 4.2 s | 3.5 s |
| 15 Mbit/s, 40 ms | 75 kB | 96% | 96% | 164 ms | 86 ms | 1.8 s | 1.8 s |
| 30 Mbit/s, 60 ms | 225 kB | 96% | 96% | 83 ms | 97 ms | 1.0 s | 1.0 s |
| 100 Mbit/s, 20 ms | 250 kB | 94% | 96% | 25 ms | 34 ms | 0.3 s | 0.3 s |
| 100 Mbit/s, 100 ms | 1,250 kB | 22% | 96% | 119 ms | 141 ms | 1.3 s | 0.6 s |
| 300 Mbit/s, 15 ms | 563 kB | 45% | 95% | 18 ms | 24 ms | 0.2 s | 0.1 s |

On the first line 285 kB also lost 390 packets in two jumps and four seconds of loading, and the gauge lost none.

**What a visitor sees of it**, in the simulation of D-0066 with the same pages. At 15 Mbit/s and 40 ms, 21% of the pictures of a zoom out after a jump had a place that was not true with 285 kB, and 2.5% with the gauge. At 100 Mbit/s and 100 ms, 95% of stops were sharp after 1.23 s with 285 kB, and after 0.65 s with the gauge. On eight lines the gauge did about as well as a loader that was told the line beforehand. It did so too when packets came unevenly, late or not at all.

**A first rule failed, and shows what to beware of.** It took the best rate at which pages had come, times the shortest round trip. In the simulation it was as good as knowing the line. In Chrome it let 900 to 2,000 kB be under way where 300 were right. After a lost packet everything comes in one flood, and each page of a flood seems to have come over a much faster line. So this rule goes by how long a page took, and never by how fast it came.

## What it gives up

- After a sudden change from 100 to 5 Mbit/s, pages took one to two and a half seconds for five seconds. What was asked for before the change has to come first. A rule that shrinks faster was worse whenever a host was late with a few pages.
- On a line of 100 Mbit/s whose queue holds only 10 ms, packets are lost and 70% of the line is used.
- On a line with a long way it takes some round trips until enough is allowed. At 100 Mbit/s and 100 ms the first picture is whole after 1.3 s, and later ones after 0.6 s.
- At 5 Mbit/s two or three heavy pages fill all that is allowed, and in the simulation up to a tenth of the line stands idle.
- The lab had one kind of host and no radio. The numbers in the rule may have to change once the rig or the engine runs over real lines.

## What it changes

`docs/design.md`: "The parts of the engine". `docs/limits.md`: "The line". `docs/glossary.md`: "The engine". `docs/changes/0010-the-loader.md`. In the code: `engine/load/gauge.ts`, and the small loader of `tests/brain/ride.ts`, which no longer knows its line.

## How it is tested

- `tests/load/gauge.test.ts`: on nine lines, from 5 to 300 Mbit/s and from 10 to 200 ms, the gauge fills the line and no page waits long. It does so again soon after the line has changed. A line that stands still and then brings everything at once is not taken for a fast one. Pages that the browser still had change nothing.
- `tests/brain/order.test.ts`: with the gauge in place of a known line, jumps, zooms and stops keep the marks they had.
- It belongs to gates 7 and 16.
