# D-0069: How pages are fetched, taken in and asked for again

- Date: 28 December 2026
- Status: accepted. Its times come from a simulation, and the rig has to confirm them. [D-0165](0165-a-zoom-out-that-stays-sharp.md) lets a quick machine take in 2 MiB for a picture while the view moves
- Decided by: the agent that measures the engine
- Raised by: change 0010, whose page says what the loader has to do and leaves open how

## Decision

**Three parts share the work.**

- **The loader** lives in the worker of the engine. It takes pages from the order of [D-0066](0066-the-order-of-loading.md) while the gauge of [D-0067](0067-how-much-is-under-way.md) lets it, and it never waits.
- **A fetcher** runs in a worker of its own. It fetches a page, holds it against its name or its address, and unpacks it. There are several, and three is the number that the rig times. A page always goes to the same one.
- **A source** is the one interface to where pages come from. Today they are files under one address. Whatever takes the place of that later, nothing else has to know of it.

**A fetcher keeps the pages that it fetched, still packed,** and lets the one go first that was wanted longest ago. Together they keep the 80 MiB of the [limits](../limits.md).

**The page starts the fetchers,** and gives the worker of the engine a port to each. When that worker loses its chip and another takes its place ([D-0051](0051-when-the-chip-breaks-down.md)), the fetchers go on, and the new one gets ports of its own. So what a lost chip held comes back without the line.

**The loader hears of a page twice.** First that its last byte is here, which frees the line for another page. Then that it is unpacked. It is handed all that has come in one go, and asks for more only after that.

**What is held on the chip changes only before a picture is planned.** While the view moves, 1 MiB is taken in for one picture at most. At rest it is 4 MiB. A page of the directory is taken in at once, because nothing of it goes to the chip, and it names what to ask for next.

**So much may wait and no more:** 32 pages to be unpacked, and 32 MiB for a picture.

**When something goes wrong:**

| What happens | What the loader does |
|---|---|
| No answer comes, or the host is busy | It takes the line for dead until a page comes over it. Meanwhile it asks the fetchers for what they have kept, and tries the line with one page at a time: after 0.25 s, after 0.5 s, and then once a second. It tries at once where the view starts, stops or jumps |
| Nothing lies at an address of the directory, and no page that is held says that there is one | That is an answer. It tells the room, and does not ask again ([D-0043](0043-an-opened-link-fits-its-release.md)). If a page comes later that says so after all, the room lets go of the answer, and the page is asked for again at once |
| A page of content is not at the host, or one of the directory of which a page that is held says that it is there | It asks again after 0.5 s, then after twice as long each time, up to 30 s. No other page is held up |
| The browser has kept the word of the host that a page is not there | It asks the host itself before it believes that, because the host may have the page by now |
| A page is not what its name or address says, or cannot be read | It asks again at once, and has the browser pass over its own copy, which may be the wrong one. After that it waits as above |
| Nothing has come after 10 s | It gives the page up, and takes that for no answer. The next time it waits twice as long |
| A page comes after it was given up | Nobody looks at it |
| A page comes after the view has gone elsewhere, and finds no place | It is dropped. The fetcher still has it packed |
| The chip loses what it held | It asks for all of it again, and the fetchers have it packed. No line is needed |

**What says that a page of the directory is there.** Whatever tells of a thing says that the thing has a page. The outside of a map says that each of its six faces has one, in every piece of its dates. Below that, a grid on a quarter of a tile says that the tile has one. For what stands on the ground, the page of the tile over a tile says it, and so does the page of a quarter of it. `engine/brain/named.ts` holds the rule.

Of each page that does not come, the loader says why in plain words. A notice passes on what is wrong with the line ([D-0056](0056-the-page-says-what-it-waits-for.md)).

**Faults can be switched on while the engine runs.** They sit in the source, below every check, so an answer that is made wrong has to be found out like a real one. A line can be cut or silent. Answers can be late, changed, cut short or out of date, all of them or one in so many. A page can be missing at the host.

## Why

**More goes to the chip at rest,** because 1 MiB is four tiles, and a picture after a jump needs up to 144. These are the seconds until 95% of 60 random jumps with nothing held are sharp. They come from the simulation of D-0066 with the real loader and 5 ms to unpack a page, on a machine in the cloud.

| The line | Bytes of a tile | With 1 MiB a picture | With 4 MiB |
|---|---|---|---|
| 30 Mbit/s, 60 ms | 5 kB | 0.75 | 0.50 |
| 30 Mbit/s, 60 ms | 24 kB | 1.15 | 1.15 |
| 100 Mbit/s, 20 ms | 5 kB | 0.55 | 0.20 |
| 100 Mbit/s, 20 ms | 24 kB | 0.58 | 0.37 |
| 300 Mbit/s, 15 ms | 5 kB | 0.55 | 0.18 |
| 300 Mbit/s, 15 ms | 24 kB | 0.55 | 0.23 |

More than 4 MiB brings no more than 0.05 s. While the view moves the 1 MiB of the limits stands, because there a late picture is seen.

**It hears of a page twice,** because the line is free as soon as the last byte is here. Where unpacking takes 50 ms, which is its limit, a jump over the first of these lines with tiles of 12 kB is sharp after 0.80 s and not after 0.95. Where it takes 10 ms or less, the difference is 0.03 s at most.

**It hears of everything in one go,** because a page that is asked for between two others that have come seems to have shared the line with them, and then the gauge learns something wrong. Chrome hands over one message at a time from each port. So whoever gathers the news looks again until a look brings nothing more.

**What is kept comes over no line,** so a dead one does not hold it up. In the test every other page of a view was never here. The 72 that were kept are all back within 0.5 s. If each page had to be a try, every one that is missing would hold up the rest for up to a second.

## What it gives up

- At 1 ms for 1 MiB, which is the limit, a picture at rest spends 4 ms on taking tiles in. It may then come late, and nothing moves in it.
- The buffers that lie open for the chip hold 8 MiB, which is two such pictures. When they are full, pixels go by the slower call of the browser ([D-0063](0063-pixels-go-through-open-buffers.md)). The rig has not timed that yet.
- A page that is on the chip is held twice, because its fetcher keeps it packed.
- A host at another address that does not allow its pages to be timed teaches the gauge nothing. Then 200 kB are under way at once, whatever the line can bring.
- Nothing says which tiles of the coarsest level have a page for what stands on the ground, unless a page for a quarter is held. If the host says once by mistake that there is none, what stands there is missing for the rest of the visit, and the picture is told as settled.
- A line that goes silent, and does not say so, is known to be dead only after 10 s.
- Where a worker breaks down, its pages are only missed after 10 s, and they go to the same worker again.

## What it changes

[D-0051](0051-when-the-chip-breaks-down.md): a new worker of the engine still has to ask for its pages, and finds them packed. `docs/design.md`: "The parts of the engine" and "One engine worker". `docs/limits.md`: "The line". `docs/glossary.md`: "The engine". `docs/changes/0010-the-loader.md`. In the code: `engine/load`, and `tests/brain/ride.ts`, which now rides with the loader of the engine.

## How it is tested

- `tests/load/loader.test.ts`: over an imitated line, what is asked for and when, what is taken in for a picture, and each row of the table above. Once a line is back that was cut for up to a minute, all that is wanted comes as if it had never been away. In 30 random runs with a line that is cut and changes, and pages that are wrong or missing, all that is wanted is here soon after the last fault is over.
- `tests/brain/order.test.ts`: jumps, zooms and stops keep the marks of D-0066.
- `tests/load/fetcher.test.ts`: each fault that can be switched on is told of as what it is, for a page of content and one of the directory, and nothing wrong is kept.
- `tests/load/fetching.chip.test.ts`: in the pinned Chrome, against a host on the same machine, the fetchers bring 300 pages, and know of each whether it came over the line. An engine that takes the place of another finds all that they had kept, and the host hears nothing of it.
- `tests/brain/named.test.ts` and `tests/cook/entries.test.ts`: read out of all the pages of a cooked world, what the rule says of each address is so.
- `tests/run/faults.test.ts`: the host says once of each page of a visit that it is not there, also before the page comes that names it. No picture is told as settled before it is the true one.
- It belongs to gates 7, 8, 9 and 16.
