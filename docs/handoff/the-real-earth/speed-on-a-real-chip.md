# How fast the globe is on a real chip, and how to measure it

Taken on 28 and 29 December 2026 in the public page. For [the real Earth from above](../the-real-earth.md), and for whoever watches over speed.

## The numbers so far

The owner's MacBook Pro: Apple M4 Pro, macOS 15.6, the browser pane of the Claude app (Chromium 156). The pane was hidden, the
inner picture 1953 x 1529 (2.99 million pixels), the canvas 2284 x 1788. World one, by day, the chip kept busy. Milliseconds a
picture, mean and the 95th of a hundred. This is evidence and not a measure: the MacBook Pro isn't one of the two measure laptops.

| Width of the view (short side) | Before, engine `aa65b3e` | Now, engine `5a8835a` (D-0072) |
|---|---|---|
| 15,500 km, the whole globe | 2.20 / 2.31 | **1.55 / 1.67** |
| 9,000 km | 4.36 / 4.49 | **2.83 / 2.95** |
| 3,700 km | 5.10 / 5.22 | **2.95 / 3.04** |
| 1,300 km | 4.16 / 4.28 | **2.69 / 2.81** |
| 600 km | 4.18 / 4.29 | **2.03 / 2.17** |

The real Earth on the public page, engine `59b80bcf` (the big join), 28 December at 20:41 UTC, over New York on 22 September 2026
at 19:00 UTC, ink and colour. The picture is as large as the canvas now, 2284 x 1788 (4.08 million pixels, against 2.99 above).

| Width of the view | Mean / 95% |
|---|---|
| 15,500 km, the whole globe before the stars and the galaxy | 8.26 / 8.54 |
| 5,000 km | 3.99 / 4.12 |
| 1,300 km | 2.97 / 3.09 |
| 637 km, in ink | 1.61 / 1.71 |

The same views on the same evening, 21:14 to 21:21 UTC, with what came into main in between: the finer ground round New York (127,
engine `984cfab2`), then New York itself (123), the shaders that are built late and a quarter of the glow of the sky for each
picture (125, engine `2e62f9c6`), and the new page over the picture (122, engine `50edf8f4`).

| Width of the view | With 127 | With 123, 125 and 122 |
|---|---|---|
| 22,000 km, the first view | | 8.69 / 9.65 |
| 15,500 km | 8.05 / 8.17 | 8.11 / 8.41 |
| 5,000 km | 4.05 / 4.16 | 4.03 / 4.14 |
| 1,300 km | 3.31 / 3.43 | |
| 637 km, in ink | 1.92 / 2.04 | 2.00 / 2.14 |
| 100 km | 1.90 / 1.99 | |
| 12 km | 1.84 / 1.95 | |
| 9 km, the city half risen | | 8.01 / 8.10 |
| 5 km | | 5.99 / 6.10 |
| 3 km | | 6.56 / 6.63 |
| 1 km | | 5.42 / 5.51 |
- **The finer ground costs 0.3 ms** at 1,300 and at 637 km. Its new colours of the land are 0.03 to 0.08 of that. The rest is the
  finer tiles, which a chip reads less easily than large pixels that repeat.
- **A quarter of the glow of the sky doesn't show here.** The harness draws one standing plan again and again. Either the saving
  needs a view that moves, or it isn't there.
- **The city is dearest while it rises,** at 9 km, where the ball with its picture and the city are both drawn.
- **Opening the page**, from the start until the first picture and until it is settled: 0.4 and 1.2 s on a second visit, 1.4 to
  1.5 and 2.4 to 2.5 s on the first visit after a new version is published. Once, 26 s after version `984cfab2` was published,
  there was no picture after 8 s, and the page said that it still waited for the first page of the world. It didn't come back.
- **When a new version is published, the scripts of the old one are gone from the host.** What a page has loaded goes on. Whether
  an open page still gets the pieces of its world after that hasn't been tried.
- **The sky is the dear part now.** The more of it shows beside the globe, the slower the picture.
- **The first opening** right after that engine was published, with every shader new to the browser: settled within 0.6 s.
- **A chip that isn't kept busy** is told 10 to 50% too slow. At 3,700 km the older engine took 5.1 ms at full load, and 5.7 to
  7.8 ms at 60 pictures a second. Compare full load with full load only.
- **The engine's thread** at 26 pictures a second: 1.13 ms in the middle, 2.33 for 95%. Of that 0.2 ms is drawing.
- **The limit** is 13.5 ms for 95% at 1280 x 720 on the two measure laptops. A guess, not measured: an M1 is about 4 times slower
  than this chip, and an Intel chip inside a processor about 18 times.

## What costs time on it

- One reading of a 3D texture costs about 0.1 ms a picture at 3 million pixels. Clouds read 5 times, land 11, sea and ice 6.
- **An array that each pixel keeps and reads by a changing number is very slow** on Apple's chips: 1.44 of 5.09 ms. The same
  holds for a `const` array read by a changing number. Read lists from a storage or uniform buffer, or write them out.
- `pack4x8unorm` and its three sisters give wrong numbers when they go straight into a target of whole numbers. The check
  `chips` refuses them.
- A software chip shows none of this. It works out every look at every pixel, so what helps a real chip hardly helps there.

## How to measure

1. Open `https://omnia-zeta-six.vercel.app/omnia/` in the browser pane of the Claude app on that Mac.
2. Run the whole of [`harness.js.txt`](harness.js.txt) in the page with the pane's script tool. It answers `ready`.
3. Run `await __try('as it is', [], [15500000, 3700000])`. It opens the real Earth. For world one give `{ world: 'one' }` as the fourth argument. Each width takes about 5 seconds and gives mean, 95% and tiles.
4. A call of the script tool may last 45 seconds. Start longer rounds without waiting for them, and read `window.__runs` later.

- **Try an idea before you build it.** An edit is `[part of a shader's name, old text, new text]`, such as
  `__try('no clouds', [['balls.wgsl', 'old', 'new']], [3700000])`. The engine is started anew with the changed shader.
- **Shaders that are new to the browser:** set `window.__salt = '7'` first, with another number each time.
- **Other views:** the fourth argument takes `ground`, `date`, `chosen` or a whole `link`.
- **One picture at a time:** `await __ask({ paced: { every: 16.7, seconds: 3 } })`.

## What spoils a number

- A new version that goes live while you measure. The page can then no longer load its parts. Open it again.
- Two agents that measure on the Mac at once.
- The owner at work, or watching something. Ask before you open anything there: a window that comes to the front gets in the way.
- A hidden pane. Then macOS lets only about 26 pictures a second through, so nothing can be said about smoothness. Full load
  isn't touched by it, because it doesn't wait for the screen.
- The first 1.5 seconds. The harness leaves them out, because the clock of the chip rises during them.

## What the owner allowed there

the owner said on 28 December at 11:13 and 11:14 UTC that we should run our pages on this Mac ourselves. That covers our own
public pages in the browser pane of the Claude app. It doesn't cover files, settings, other programs or the owner's own browser.

## The check in the repository

`tests/draw/cost.chip.test.ts` weighs three views of the globe on the software chip against an unchanging piece of work, and
fails above the marks in `tests/draw/marks.json` (2.3, 5.5 and 4.2). D-0071 says how it was made. It catches a globe that gets
dearer in general. It doesn't catch what only Apple's chips find slow, so measure on the Mac after each change of a shader.

## The Earth of today and of deep time, 29 December 2026, 01:20 UTC

The public page at ccdfe2f6 on the MacBook Pro (M4 Pro, 2284 x 1788), the chip kept busy, with this harness. It draws one plan again and again, so the glow of the sky is worked out in whole each time. In a run of pictures only a part of it is ("a glow in parts"), so a picture that moves costs less than this where sky shows. Evidence, no measure.

| Date | 15,500 km: mean, 95%, tiles | 5,000 km: mean, 95%, tiles |
|---|---|---|
| Today | 7.62, 7.73, from above | 4.56, 4.69, from above |
| 20,000 years ago | 9.22, 9.33, 270 | 6.90, 7.00, 116 |
| 66 million years ago | 9.87, 9.96, 340 | 7.45, 7.55, 131 |
| 250 million years ago | 9.49, 9.64, 275 | 7.83, 7.98, 119 |

What the parts of today's globe cost at 15,500 km, each left out once: clouds 0.09 ms, air 0.29, the light on the ground 0.08, the look of the sea 0.24, the pattern finer than the map 0.04. So the globe itself is cheap by now, and most of the 7.6 ms is the glow of our own galaxy behind it.
