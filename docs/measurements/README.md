# The numbers from the laptops

This folder holds the files of numbers that the rig writes on the two measure laptops. They are the only source of any claim of speed in this repository.

[Module scale](#module-scale) counts cooked pages and dependencies in synthetic worlds. It makes no claim of speed. **There are no laptop timing files yet.** The measuring page is ready, and neither measure laptop has run it.

## For the owner: how to run the measuring page

The page is at **https://omnia-zeta-six.vercel.app/rig/**. A run takes about eleven minutes, and nothing has to be installed. Do this on the M1 MacBook Air, and in the same way on the Windows laptop once you have named it.

1. Plug the laptop in. Unplug any other screen. Close every other program.
2. Open the link in Chrome, and close every other tab.
3. The page says what it sees of the laptop. Where it says in red that something is wrong, do what it says there and open the page again.
4. Write which laptop this is, such as "MacBook Air, M1, 8 GB", and press Start. The page fills the screen.
5. Leave the laptop alone until the page says "It has finished". For about the first minute the screen stays dark but for one line of words. After that you see plain shapes for about six minutes, and then two short films in the look of Omnia: a town, which is played twice, and the cloud of the Sun. After each film the page times the chip for about ten seconds more. The picture then stands still, or jumps from one place to another. That is meant to be so.
6. Press "Save the file". Give the file to the agent, in the chat.

Later, whenever it suits you, run it once more in the other browsers: Safari on the MacBook Air, Edge on the Windows laptop, and Firefox on both. That shows whether one of them behaves differently. Nothing waits for it.

If the page says that the numbers do not count, it gives the reason. Mend what it names, open the page again and press Start.

Nothing is sent anywhere by the page. The file stays on the laptop until you hand it over. It holds the name that you gave the laptop, the browser and its version, the graphics chip, the size of the screen, and the times that were read. The agent then puts it into this folder, which anybody can read.

## What goes here

| File | Holds |
|---|---|
| One file for each run of the rig that counts | The laptop, the browser, the chip and its limits, the date, the commit of the engine, and every number that the run read |
| A table of the hosting test | A cold range, a neighbouring range and a warm repeat on each candidate host |

A file is never edited by hand. A number is never copied from memory into another page: a page that states a measured number names the file it came from.

## For an agent

1. Put the file here unchanged, under the name that the page gave it. That is the day and the minute that the run began, by the clock of Greenwich, then the laptop and the browser.
2. Run `npm run numbers -- docs/measurements/<the file>`. It says which limits the run holds and which it misses, with the chip driven from a worker and from the page. It fails where one is missed from a worker. A test reads every file in this folder, and refuses one from a run that does not count.
3. Before you say what a number means, read "What it gives up" in [D-0019](../decisions/0019-the-rig.md). It lists what a run cannot tell.
4. If a limit is now measured, write a decision note that marks it as measured and names the file. If a limit is missed, say so in [../status.md](../status.md), and do not change the limit on your own.

Two words after the address of the page help when you build on it. `?size=tiny` makes everything small and short, and measures nothing. `?only=gas,journey` runs those steps alone. The steps are `filling`, `copies`, `gas`, `heights`, `sending`, `shaders`, `pixel`, `unpacking`, `ground`, `held`, `first`, `journey`, `town`, `town-enlarged`, `cloud` and `lost`.

## Module scale

30 December 2026 · Synthetic cook and planning check · macOS arm64, Node 22.20.0

At a whole-globe view, 119 separate moving ice fronts needed **557 pages**. With the same outlines and dates in one compatible layer the plan needed **31 pages**, or 84.6% fewer compressed bytes. The 500-front run also fit in one layer. Independent authors can share the cost of a map when their contributions agree on what it draws and when.

### Repeat the check

Run from the repository root after installing dependencies.

```sh
node --max-old-space-size=2048 tests/cook/scale-modules.ts
node --max-old-space-size=2048 tests/cook/scale-modules.ts --districts
```

The [fixture](../../tests/cook/scale-modules.ts) writes one file per contribution into a temporary copy of the small world in `tests/worlds/one`. It reads each through the command reader, uses the real cook and its proof with an in-memory shelf, then asks the engine for plans from the finished pages. Each run can reuse prior cooking steps. The check counts the surviving events and districts and verifies both sets of shape outlines. Every successful release passed the proof and every plan had zero outstanding needs. The control refused at 120 is recorded below.

Each cell gives **distinct pages / compressed bytes**. Whole release counts every cooked page. A view counts its plan’s directory and content dependencies once, skipping empty addresses without a file. The planner has the full release available. These figures exclude speculative requests, browser caching, retries and transport overhead. They say nothing about frame rate or visual equivalence.

### Events and ice

| Added content | Whole release | Near | Far | Globe |
|---|---:|---:|---:|---:|
| Base world | 3,159 / 4,225,942 | 8 / 26,115 | 8 / 25,984 | 26 / 71,193 |
| 500 events | 3,169 / 4,257,074 | 8 / 26,115 | 8 / 25,984 | 26 / 71,193 |
| 119 fronts, separate | 5,345 / 5,555,802 | 124 / 210,832 | 8 / 144,895 | 557 / 502,814 |
| 119 fronts, together | 3,188 / 4,281,895 | 10 / 32,490 | 8 / 27,389 | 31 / 77,404 |
| 500 fronts, together | 3,195 / 4,375,726 | 10 / 37,783 | 8 / 27,652 | 31 / 80,055 |

All views use the fixture’s opening date and a 1280 × 720 window. Near covers 10 km at 4.95° W, 24.05° N. Far covers the same width at 110° E, 30° S, away from every addition. Globe covers 22,000 km at 12° E, 30° N. The width here is the shorter dimension of the view.

- Each event adds one named moment at a place. Name and time indexes grew from 2 / 1,096 to 12 / 32,228. That accounts for all 31,132 added bytes. No search or time index query was active in these views.
- Each front is a four-corner outline that shrinks between 1900 and 2000. The centres lie on a regular grid 0.7° apart. All share the same carrier, material, detail of 5 km and observation dates. The [cook](../../cook/map/batches.ts) can prove separation across the interval and draw them in one layer.
- For the separate control, the fixture removes the surface declaration from the expanded test layers. This globe has no typical ground, so no local ground rules depend on the declaration. The control at 119 produced 119 maps. At 120 the shared first page for the system needed 128.7 KiB against the existing 128 KiB limit. This threshold depends on the shapes, world and compression. A different set of dates, overlapping outlines or incompatible materials can still force separate layers.

### Districts

| Districts | Whole release | Parcel | Far | Globe |
|---|---:|---:|---:|---:|
| 0 | 3,170 / 4,227,681 | 8 / 26,115 | 8 / 25,984 | 26 / 71,193 |
| 1 | 3,222 / 4,250,425 | 17 / 31,801 | 8 / 26,338 | 26 / 71,547 |
| 64 | 5,874 / 5,467,024 | 17 / 33,710 | 8 / 28,247 | 26 / 73,456 |
| 500 | 24,471 / 14,956,248 | 17 / 45,447 | 8 / 39,984 | 26 / 85,193 |

These runs add eleven simple materials even in the district baseline. Each 400 m district holds one plot, one street and one tree. All the plots refer to the same building style in a shared asset dictionary. Parcel covers 250 m at 5° W, 24° N, centred on the first district. Adding the other districts changes the bytes on shared pages. The small local example tests the cost of registering many places. A city with thousands of lots, multiple historical surveys and complex terrain needs its own test.

The 500 districts added 21,301 pages and 10,728,567 compressed bytes, averaging 504 bytes per additional page. The [site builder](../../tools/build/worlds.ts) reads each file to compute a release revision. Check the cost of publishing many small files before extrapolating from the byte totals alone.

### Limits to watch

The [name and time indexes](../../cook/directory/indexes.ts) currently allow 128 entries per piece and 1,024 further pieces, at most 131,200 entries per index. Each searchable word can add a separate name entry. The [first page](../../cook/outside/page.ts) includes coarse looks for the children of a body. When local additions have many independent dates, watch its size and the cost of opening a distant view, even when local geometry never comes into view.

## What a street view asks for

30 December 2026 · Node 22.20.0 on macOS arm64 · Synthetic cook and planner exercise

Run `node tests/cook/city-plans.ts` from the repository root. The [script](../../tests/cook/city-plans.ts) uses an in-memory shelf and a 1280 × 720 view. It counts distinct dependencies on the shelf, then hides only the object pages (stays) to test what the planner requests. The rest of the data remains available. A request here is a planner need. This exercise does not time loading or draw a picture.

| 2026 view width | New York | London | Rome |
|---|---:|---:|---:|
| 250 m | 1 / 532 | 2 / 739 | 1 / 334 |
| 50 km | 0 / 0 | 0 / 0 | 0 / 0 |
| 22,000 km | 0 / 0 | 0 / 0 | 0 / 0 |

Each pair gives requested object pages and their compressed bytes in the three-district world. Other pages are still required. Years in the test use the same calendar as the recipes. In New York, 1949 and 1950 use the same object page with a different state selected. Restoring the object pages and planning in reverse order reproduced the complete plans.

| Districts added | Whole release, pages | Control view, pages | Control view, compressed bytes |
|---|---:|---:|---:|
| None | 3,170 | 8 | 25,984 |
| New York | 3,180 | 8 | 26,328 |
| All three | 3,208 | 8 | 26,458 |

The control covers 250 m at 110° E, 30° S in 2026. Its dependencies grow by 474 bytes even though it asks for no object pages. Of the increase, 335 bytes come from the planet’s shared list of children (923 to 1,258 bytes, two entries to five), 77 from its system and 65 from the root directory. The outermost page shrinks by three bytes. The tile directory, tile, climate and galaxy page have the same sizes. The JSON includes the breakdown for each view.

The [separate 500-district experiment](#districts) uses different content and a different control width. It also shows why counting pages alone misses the cost of shared data. Neither exercise predicts the cost of a full city.
