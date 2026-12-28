# D-0019: The rig, its ten numbers, and what it cannot tell

- Date: 28 December 2026
- Status: accepted. No laptop has run it yet
- Decided by: the agent that built change 0005
- Raised by: change 0005, which asks for the number of each trial before any laptop has run it

## Decision

### Ten numbers that mean "change the design"

Each was written down before any laptop ran its trial. They are proposals, and none is measured. [limits.md](../limits.md) says for each what changes in the design beyond it.

| Trial | The number | Where it comes from |
|---|---|---|
| Filling pixels | 2.5 ms, for 95% | The smallest share that ink and the final picture have in any of the four journeys |
| Drawing many copies | 2.5 ms, for 95% | Half of the share of surfaces in a town, which is 5.0 ms, because copies are drawn a second time for the shadow that the lamp throws |
| Reading bricks of gas | 5.5 ms, for 95% | The share of gas in the journey from a disc of gas to an impact |
| Reading heights | 2.4 ms, for 95% | Half of the share of surfaces from a globe to a town, which is 4.8 ms. The rest of it goes to what stands on the ground. The design counts 87 tiles in view when a level first comes |
| Sending tiles to the chip | 1 ms, for 95% | Half of the 2 ms that the brain has for one picture, in the same thread. The research puts the most to send at about 1 MiB for each picture |
| Building shaders from cold | 1,000 ms, for 95% | A first useful picture has 3 s. The line takes about 1.1 s of it, and this is about half of the rest |
| Reading back one pixel | 50 ms, for 95% | The limit from an input to a change that is seen |
| Unpacking in a worker | 50 ms, for 95% | The sum on the page of limits for a thing that grows in view, which has 50 ms to unpack and hand over |
| Drawing while the page is held | 33.4 ms, for every picture | The limit for the longest gap |
| A first picture from cold | 1,500 ms, for 95% | What the line leaves of the 3 s, with some room for unpacking |

The engine draws from a worker, so only the numbers of the worker decide. Those of the page stand beside them to compare with.

### One page that runs itself

The rig is one page. It runs each trial twice, once with the chip driven from a worker and once from the page. Then it plays a journey and takes the chip away, both twice as well. These are 24 steps. Each has a canvas, a thread and a chip of its own, and the laptop rests for a second before it. A step that fails is told in plain words, and stops no other. A full run is reckoned at about six minutes, and no laptop has been timed at it yet.

The journey goes over a field of plain shapes. One picture of it holds the ground, the copies, the gas and the last pass of the trials together. With each trial at its number that comes to about 13.8 ms, and the limit for the chip is 13.5 ms. So the journey shows how much room the limits leave. It decides nothing alone, because it draws nothing in the final look.

### How each thing is read

| What | How |
|---|---|
| The work of the chip | By its timer. A chip with little to do slows itself down, and Chrome rounds the timer to 0.1 ms. So the work is done again and again in one picture until it fills about 12 ms, and the time is shared out |
| Whether the timer is right | The same work is timed by the clock of the thread, with the chip kept busy. Where the two do not agree, the trial gives no number |
| Whether anything was drawn | The picture is read back, and most of its pixels must hold something. One pass must take about its share of the whole, or the chip has left some of the work out |
| When a picture was shown | It is worked out, because no browser tells it of a canvas. It is the first refresh of the screen after the chip was done with the picture, and never two pictures at one refresh |
| Whose fault a gap is | The engine's, where its own work round the gap was too long for one picture. Otherwise it is put down to the system. The file counts all gaps, and lists the longest hundred of each cause with where the time went |
| The answer to an input | From an input to the first picture that shows it. The inputs are made up, in a thread of their own, at uneven times |
| Shaders from cold | Each shader holds a random number that it uses, so neither the browser nor the driver has built it before |
| A first picture from cold | A page of its own is opened up to 20 times. The time that its files were on their way is taken out, so the number is the same on a slow line |

The limits for the time from one picture to the next, and for the longest gap, get 1% of room. No screen refreshes at exactly 60 times a second.

### When a run counts

A run counts as a measure only when all of this holds. Otherwise the page and the tool say what was wrong, and call no limit held or missed.

- The browser says that the chip is no software chip.
- The run was a full one, and the page was built from a commit.
- The laptop was plugged in, the page stayed in sight, and the window kept its size and filled the screen.
- The screen showed 58 to 66 pictures a second, from the start of the run to its end.

### The file, and the tool that reads it

A run ends in one file of JSON, in a form with a name and a version. A file of an older version is refused with a plain message. `npm run numbers -- <file>` reads one and holds it against the limits. It fails where the worker misses a limit or has no number for it, and where the run does not count. A test refuses any file in `docs/measurements` that is not from a run that counts.

## Why

- A wrong number is worse than none, because the plan would be built on it. So whatever can be checked against a second reading is checked, and a doubt gives no number.
- A driver may leave out what nobody sees, and a browser may answer a wrong time. Both look like a fast laptop.
- A number written after the run would bend toward what was measured.
- One page that runs by itself asks least of the owner, who opens a link, waits and saves one file.

## What it gives up

These are the things that a run cannot tell. Whoever reads a file has to know them.

- **At which refresh a picture truly came.** Chrome says how soon words on a page are seen, and the rig takes the same for every picture. A canvas may need one refresh more or less. So the answer to an input can be wrong by about 17 ms, in the same direction for every picture. The times between pictures are not touched by this.
- **That a held page changed its picture.** The trial shows that the worker went on drawing while the page was held. That the browser went on showing it has to be seen by eye, in the films of change 0006.
- **What a laptop does when it is hot.** A trial lasts some seconds, and the plain journey one minute. The journeys of 20 minutes come later.
- **What one pass costs alone.** The number is what a pass adds to a chip that is busy.
- **What a hand feels.** An input starts in the page here. The time from the finger to the page is not in the number.
- **What the journey costs at 2560 x 1600.** Its last pass is drawn at the size that the browser has for the page, which on a Mac is often larger than the screen itself. The file gives that size. The trial of filling pixels always draws 2560 x 1600.
- **Who else was at work.** A gap that the engine did not cause is put down to the system. The rig cannot say which program it was.
- **What the browser does with tiles later.** The time of sending is what it costs the thread of the engine. What the browser and the chip do with the tiles after that is not in it.
- **A browser that has just been started.** "Cold" is cold for the page and its shaders. The browser is running already.
- **Some browsers.** Where one offers no timer, the four trials of the chip say "not offered". Where one does not say whether its chip is a software one, no run counts.

## What it changes

`docs/limits.md`: "The ten trials", and `limits/limits.json` with them. `docs/plan.md`: a row for `tools/numbers`, which may use `apps/rig`, and "Milestone 0". `docs/design.md`: "One engine worker". `docs/measurements/README.md`: the steps for the owner. `docs/glossary.md`. In the code: `apps/rig`, `tools/numbers`, more kinds of pools in `engine/gpu/pools.ts`, and what the chip offers in `engine/gpu/chip.ts`.

## How it is tested

- `tests/rig/rig.chip.test.ts` runs the published form of the page to its end on the software chip, and reads its file back. It runs it again with no chip in the page, with no timer, and with a line on which each file comes 0.7 s late.
- The readings are tested on a made-up laptop whose every time is known: pictures, gaps, answers, rounding, a chip that skips work and a timer that is wrong.
- `tests/rig/judge.test.ts` plants a bad number for each limit in turn, and sees that this one is missed and no other.
- `tests/limits.test.ts` holds the number of each trial to the limit that it comes from.
- Gate 16 rests on this instrument. It passes only by runs on the two measure laptops.
