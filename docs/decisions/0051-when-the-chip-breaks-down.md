# D-0051: What follows when the chip fails, breaks down or refuses

- Date: 28 December 2026
- Status: accepted. It adds to [D-0018](0018-the-chip-layer.md): there a new chip was all that a lost one needed. By [D-0069](0069-how-pages-are-fetched-and-taken-in.md) the workers that fetch go on, and a new worker finds its pages there
- Decided by: the agent that searches for faults
- Raised by: a search for faults in the chip layer, before the actions of change 0011 and the loader of change 0010 are built on it. After a breakdown, an engine in a worker told the page that it had a new chip, and never drew again

## Decision

**A lost chip and a breakdown are two things.** When a chip is lost, everything that was made on it is gone, and nothing else. In a breakdown the process of the browser that drives the chip ends, as when a driver hangs or is replaced. Chrome then gives a worker no refresh any more, and its canvas stays empty, also with a new chip. An engine that draws from the page loses only its chip.

**After every loss that a worker tells of, the page starts anew.** It cannot tell a breakdown from a mere loss, and these steps are right for both:

1. End the worker.
2. Put a fresh canvas in the place of the old one. A canvas that was handed over cannot be handed over again.
3. Start another worker on it, in the same way as the first.
4. Hand it the view that stood, and then the actions that came meanwhile.

An engine in the page opens another chip by itself, and nothing more is to be done.

**What the page is told:**

| What happens | The notice |
|---|---|
| The first chip cannot be had | `missing`, at once. It is asked for again, so `open` may follow |
| The chip is lost | `lost`. Another is asked for, with pauses that grow from 0.05 to 2 seconds |
| No other comes for about 5 seconds | `missing`, once. It is asked for until there is one, or until the engine is closed |
| Something cannot be built because the chip was just lost | `lost`. The engine waits 0.2 seconds for word of a loss before it calls a failure a mistake of its own |
| Something cannot be built on a sound chip | `misused`, once |

**A picture that breaks, or that the chip refuses, does not trouble the next.** It has no times. It takes no timers from the pictures after it, and what was sent for it is not sent again.

**A pool refuses what the chip would refuse too late:**

| What it is given | What it does |
|---|---|
| A slot that it does not have | It refuses, with its name and the count of its slots |
| Depths, as the format of a pool | The type check refuses it. WebGPU lets a pass draw depths, and lets nobody write them |
| Bytes for a buffer that fill no whole word of four | It takes them, with zeros behind them |
| Fewer bytes than a slot of a buffer holds | It takes them, and the rest of the slot stays as it was. Whoever draws from it must know how much was written |

## Why

**The breakdown.** It was brought about on the software chip, in the full Chrome 159 and in its headless shell. The worker told `lost` and then `open`, drew six or seven more pictures, and never another. A page with none of our code did the same. A fresh canvas handed to the same worker showed pictures again, and still no refresh came to it. So the worker has to be new as well. From the page the ball came back by itself.

**A breakdown while the chip is being opened.** In six tries of six the first request failed and the next one gave a chip. The engine used to ask once, and the page stayed empty.

**A driver that stays away.** The engine asked 25 times in 43 seconds, and the page heard nothing of it.

**A slot too many.** The chip refuses a whole piece of work for one wrong copy in it. One write to slot 8 of a pool of 8 lost every other tile that was sent for the same picture. One write to a slot that is no number stopped every later picture as well. A pool with no slot left gives nothing back, so a loader that does not look would do just that.

**Whole slots only** was tried as a rule for buffers, and dropped. Shapes differ in length, and each would send a full slot on the path of a picture.

## What it gives up

- A new worker holds nothing, so its pages are asked for again. What the browser kept in its own store does not come over the line twice.
- After a mere loss the worker need not have been ended. The page does it all the same, because it cannot tell.
- **Only the easier loss is proved outside one test.** The fault of the rig and gate 19 take the chip away and nothing else. A page cannot bring a breakdown about, so the rig cannot, and no laptop has had one. Safari, Edge and Firefox were not tried.
- A picture that breaks or is refused leaves the canvas black until the next one, because the browser empties a canvas as soon as it is asked for its texture.
- Where the chip has no memory left, or its driver fails inside, the page hears `misused`. WebGPU tells that by the same event as a mistake of ours. Neither could be brought about on the software chip.
- A pool does not know whom a slot belongs to. The loader has to drop a page that comes too late.

## What it changes

`docs/design.md`: "One engine worker", and how promise 19 is tested. The pages of changes 0010 and 0012. `docs/glossary.md`: a breakdown. In the code: `keep.ts`, `pools.ts`, `sending.ts` and `timers.ts` in `engine/gpu`, and `breakDown` in `tools/browser`. The rig gives no number for a first picture that the chip refused.

`engine/act` does the four steps, in change 0011. The page of the ball in `tests/gpu/ball` shows them.

## How it is tested

- `tests/gpu/ball.chip.test.ts`, on the software chip: the graphics process of a browser is ended, and the ball comes back the same to the last bit, from the worker and from the page.
- `tests/gpu/keep.test.ts`, with a browser that is made up: every row of the table of notices, and that nothing is asked for once the engine is closed.
- `tests/gpu/pools.test.ts`, `tests/gpu/sending.test.ts` and `tests/gpu/timers.test.ts`, with a chip that is made up: what a pool refuses, and that a refused picture leaves the next ones alone.
- `tests/rig/rig.chip.test.ts`: a first picture that the chip refuses gives no number.
- It belongs to gate 19.
