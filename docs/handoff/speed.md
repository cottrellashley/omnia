# Handoff: how fast Omnia is

Written on 29 December 2026 for whoever makes Omnia faster next. You need only this repository and a computer with a graphics chip.

The owner asked that somebody "must always be looking for how it is slow and it needs to be optimized", on the whole way from the Big Bang to an atom in a wall of New York, with time running as well. The way of working was: ride the whole way on a real chip, take the worst place first, find its cause, mend it, and ride again. [slowest.md](../slowest.md) keeps the bar, the worst places and what was mended. Keep it true.

## What works

- **A ground page sends building rows only through the last building or bridge.** A page of trees and roads sends none. [The test of mixed pages](../../tests/kit/building/page.test.ts) keeps every face at the right row. Count the bytes sent separately from file sizes and fixed slots on the chip.
- **The way down and back comes at 89 to 120 pictures a second** on the owner's MacBook Pro (M4 Pro, a window of 3,600 x 1,926), even beside another program that takes a third of the chip. With time running it is 94 to 120. On the public page, over the owner's line, the first picture comes after 0.3 s and is sharp after 1.1. It is 1.5 and 2.7 s where the browser has to build its shaders first.
- **Pixels and pictures give way by rules that hold** ([D-0215](../decisions/0215-a-few-pixels-before-the-pictures.md), `engine/run/ease.ts`, and [limits.md](../limits.md), "What gives way").
- **The first picture waits for little** ([D-0166](../decisions/0166-the-first-picture-waits-for-a-globe-alone.md)): the page asks for all that it rests on in one go, and the browser gets one shader at a time.
- **The chip's memory is made by need** ([D-0168](../decisions/0168-room-by-need.md)): 399 MiB in space, 517 in New York, 679 inside a wall. The bar is 512.
- **The order of loading is worked out in short pieces** ([D-0160](../decisions/0160-the-order-of-loading-in-parts.md)), so that no picture waits for it.

## What is open, the worst first

1. **The longest gaps, 30 to 37 ms, come 4 to 12 cm from a wall,** where a picture takes 12 ms of the chip. The wall with its town and the sample in it are both drawn there: `engine/stages/ground` and `engine/specimen`. A wall that is covered by its sample does not have to be drawn, and the town behind a wall that fills the picture does not either. Nobody has built that yet. Of the land only what shows is drawn ([D-0201](../decisions/0201-the-land-is-a-net.md)). Of the houses, their shadows and the cover of the ground every piece goes to the chip that lies on any page of the picture: 32,000, 46,000 and 107,000 of them at 25 cm of brick.
2. **Beside another program half of the way back out still comes at 60 a second.** Each fall comes at the town, from 1.5 to 3 km, where a picture takes the chip longest (6.5 ms in the middle). To draw the town in less is worth more than another rule. The streets paint each pixel two to three times over at 4 to 12 km, which costs 1.2 ms.
3. **The engine's own thread takes 3 to 4 ms for a picture over New York,** and 2 is the bar. What is left is the plan itself: `staysAsked` and `pagesOn` in `engine/brain/standing.ts` take a third of it, and `globeRead` in `engine/brain/globe.ts` a quarter.
4. **About 40 of 100 pictures lack a page on the way in from 7,000 km to 1.7 km,** also with the pages on the machine itself. In a model only 2 of 100 pieces of the ground are half a level too coarse, so little of it is seen. A million years a second at 22,000 km lacks one in 23 to 27.
5. **Inside a wall 167 MiB too much are held.** The 14 pictures in `engine/stages/specimen/pictures.ts` take 53 bytes for each pixel. `whole` can lie in `facings`: both are `rgba16float`, and nobody reads `facings` once the light is made. That gives back 8 of the 53, and takes three lines in `stage.ts`. It is not built.
6. **A picture is sharp only 0.7 to 0.8 s after the first one,** on the public page as on the machine itself, though nothing comes over the line for the last 650 ms of that. Part of it is the soft coming in of new land. What the rest is, nobody has looked into.
7. **One shader takes the browser about a second to build** on the first visit after a change (`light` of a sample, and those that bake the clouds).
8. **After the jump by a link to a width of 5 km the ride was told of no picture,** in three rides of seven. The next jump worked each time. The ride waits 250 ms and then takes a page that shows nothing new for one at rest. So either the first picture came later than that, or none came. Two of the three rides were of the public page. Begin with a link to 5 km right after a jump to 30 December 2026.
9. **No measure laptop has run the rig.** So all numbers of [limits.md](../limits.md) are still proposals. An M1 is estimated to be four times slower than the chip that was ridden.

## Unfinished work that is not in the engine

**A new thing between two others leaves the picture as it was** (R45, the second half of [D-0028](../decisions/0028-a-thing-between-two-others.md)). The code is written and had its tests, but never came into `main`, because the way to New York went first. It lies here as [a patch](a-thing-between-two-others.txt) of 36 files, made on commit `b29f02e4` of 28 December. It alters the plan, the way round the chosen thing, the light and the shares of things in `engine/brain`, and adds three files there with their tests. What it alters has changed a lot since, so expect to join them by hand:

```
git worktree add ../between b29f02e4
cd ../between
git apply ../omnia/docs/handoff/a-thing-between-two-others.txt
```

Commit there on a branch, and then merge the newest `main` into it. Delete the patch in the pull request that brings the change in.

## How to measure

| What | How | What it is good for |
|---|---|---|
| A ride | `npm ci`, `npm run cook -- content/cosmos`, then `npm run ride -- --into <file>`. It takes about 4 minutes, in your own Chrome, in a window of its own that nobody touches | The truth. Ride twice: one ride alone misleads |
| Where a ride stutters | `npm run ride -- --trace <file>` | Long pieces of work in the browser, and the functions that fill the engine's own thread |
| The engine's own thread | `node tests/models/thread.ts --from 20000 --to 200`, with `--engine ../other-tree` for another version | Any change of the brain or the loader, without a chip. Run both versions at the same time, a few times, and give the root of each by `--engine`: the tree that the model itself stands in comes out 0.2 ms slower than another one. With `node --cpu-prof` a profile says which functions take the time |
| The rules by which pixels give way | `node tests/models/chip.ts` | Any change of `engine/run/ease.ts`. It imitates a chip that saves power, with five kinds of other programs on it. Then ride |
| One picture on a chip | `npm run ride` tells the chip's own times by width, and `tests/draw/marks.json` holds the work of the software chip | What a shader costs |

**Look at what else runs before you believe a ride.** Another program on the owner's Mac took up to 414 ms of the chip in each second. It was the app with the browser pane in which a page of Omnia stood open, so part of that may have been Omnia itself. On a Mac, `ioreg -r -c AGXAccelerator` or the Activity Monitor ("GPU history") shows it. A ride on a quiet machine is 20 to 40 pictures a second better.

**A ride opens a window of Chrome in front of all others.** So ask before you ride on a computer that somebody sits at. The owner has asked for no more windows until told otherwise.

**Before a pull request:** `npm run verify`. The tests that belong to speed are `tests/run/ease.test.ts`, `tests/load/loader.test.ts`, `tests/brain/speed.test.ts`, `tests/draw/cost.chip.test.ts` and `tests/draw/first.chip.test.ts`. The last is near its limit of 60 s on a slow machine.

## What was learned, and what was tried in vain

- **A chip that saves power looks like a slow one.** An Apple chip slows down until a picture takes nearly as long as it stands. So a time near the limit means nothing by itself. Only a pile of waiting pictures or many slow ones in a row do.
- **Another program makes two or three pictures slow in a row, and never four.** That is why four in a row decide. The middle one of five, three of five and four of five were tried. The first two are too quick to give up, and the last one is a picture too late in the test of a chip that is truly too slow.
- **To call a stretch "easier" at 0.9 of its time in place of 0.85** made the size of the picture change 51 times in a test where 12 are allowed.
- **More than six late pictures of 16, as for slow ones,** let a chip at its edge stutter. Late ones keep their mark of four.
- **Any shader that is built while somebody zooms stops the pictures.** Chrome reads all shaders that it was given in one go, on the thread that hands the pictures to the chip. So give it one at a time, and long before it is needed.
- **A large buffer or texture that is made on the way costs a gap** of 15 to 30 ms. Make it before, one with each picture (D-0168).
- **Numbers over `--line` from before 29 December are void.** The imitated host asked for six files at a time and told the engine wrong times.
- **To test a tile against the edge of the ground before looking at its corners** saved nothing in `engine/brain/tiles.ts`.
- **The line is not what is slow on the way in to New York.** With the pages on the machine itself just as many pictures lack a page.
- **A pause of 40 to 90 ms right after the first picture is no stall.** The view rests, and waits for the map of the clouds.
