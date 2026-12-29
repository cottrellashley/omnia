# Handing on: lighter shaders and shorter checks

Written on 29 December 2026, for an agent that has nothing but this repository. [CONTRIBUTING.md](../../CONTRIBUTING.md), "The software chip", tells the first half of the reasons. No number here was measured on a laptop. All are from the software chip, on four processors of a machine in the cloud.

## Why a shader takes so long to build

A chip has no functions. Whatever a shader asks for in five places is written out five times when it is built. That is so on the software chip and on Apple's. So the time to build a shader follows from its length with everything written out, and on the software chip the time to draw does as well. A visitor waits for the same work, behind the first pictures.

`docs/handoff/tools/shaders-one-by-one.ts.txt` builds each shader of the engine by itself and says how long that takes. `docs/handoff/tools/weight-of-code.py.txt` says how long its code gets, and which part makes it so.

| Shader | Built in | Its code, once | With everything written out |
|---|---|---|---|
| Buildings, close by | 5.5 s | 27,000 words | 378,000 words |
| Buildings | 4.1 s | | |
| The eight forms of the balls | 1.8 to 2.5 s each | 24,000 | 112,000 |
| All 64 together, one after another | 37 s | | |

## Done

Pull request 212 left out of the light of a globe what ink and colour need and light as a camera has it does not. It ends each loop at its last turn, and draws all worlds of one file of tests on one page. The two shares that draw went from 380 and 303 seconds to 312 and 185.

**On 29 December the globe was a quarter too heavy for some of GitHub's machines,** and four finished pull requests stood red by that alone. Most of its time went into work whose result nobody used. What was mended, with the time of a picture from 1,300 km in plain passes, which is how `tests/draw/cost.chip.test.ts` counts:

| | Before | After |
|---|---|---|
| The ground (`engine/stages/surface/balls.wgsl`) | 3.4 | 2.2 |
| The light (`engine/shared/light.wgsl`) | 1.6 | 1.1 |
| The whole picture, middle of 40 | 4.5 | 3.3 |

- The loops over the layers, over the sheets of a layer and over the parts of a tile stand inside each other, and each had its test at its head. A software chip goes through the body of such a loop once more than it counts. With two layers of one sheet each that is six readings in place of two. Now each ends at its foot.
- What reads a sheet at an outline, the noise of a ragged coast, and the whole light of a spot each stood in two places, the second for the few pixels on an edge. Now the two are turns of one loop. A laptop gains by a shorter shader, and the software chip by leaving the second turn out nearly everywhere.

**What each part takes,** found by leaving it out: the looks of the layers 1.5, the second reading at an outline 0.5, the light as a camera sees it 0.35, the light as a drawing has it 0.75, the air 0.35, the noise of a coast 0.3 and the clouds 0.3. `docs/handoff/tools/weight-of-the-globe.test.ts.txt` takes nine readings of a version, and `weight-of-each-pass.test.ts.txt` says what each pass takes. Two versions have to be weighed right after each other, with nothing else running.

**On a real chip an `if` spares the side that is not taken, and a `select` never does.** So write no `select` where one side is dear. On the software chip neither spares anything, and only a loop that ends early does.

## Next: each part of a wall written once

The ten sorts of wall each ask for the same large parts, and each part asks for its form from afar and its form close by. So the shops at the foot of a house are there five times, a block of stone 59 times and the bricks eleven times. The shader should get about eight times shorter. Every sum stays as it is, so no picture changes.

`docs/handoff/tools/walls-first-part.patch.txt` is the first file, `kit/looks/walls.wgsl`, written anew and not yet built. `git apply` takes it. What is left:

1. In `kit/looks/buildings.ts`, write `sort_of_wall(sort, on) -> Sort` in the place of `wall_of`. It asks `plain_wall` and its nine sisters, which now tell in numbers what a sort has. `wall_of` stands in the patch and lays the parts in one place each.
2. In `walls-windows.wgsl`, `walls-close.wgsl`, `walls-street.wgsl`, `shops.wgsl` and `stairs.wgsl`, let each part ask for each of its two forms in one place:

   ```
   let close = close_to(on);
   var flat = wall;
   var deep = wall;
   if close < 1 { flat = with_flat_windows(...); }
   if close > 0 { deep = with_deep_windows(...); }
   return mixed(flat, deep, close);
   ```

   Let `mixed` give back `far` where the share is 0 and `close` where it is 1. Then the shader for walls from afar loses all that is only for close by. Work out `lamplight` once for both forms, and lay the blinds of cloth once, after them.
3. Let `with_block` stand in a loop: over the five stones of a window, the four blocks of the ledge, the five of a shop, and the two of a thing on a roof. Choose the block with a `switch`. An array that is read by a changing number is slow on the software chip.
4. Do the same for the roofs: `bare_roof` once before the sorts, and `with_things` once after them, for the plain ones and those of gravel.
5. In `engine/stages/ground/buildings.wgsl`, let a wall without windows go the same way as the others, as the sort `PLAIN`. The rows of houses on a block, which pull request 195 brings, call `wall_with_floors` a second time. Join the two calls.

**How to prove it.** `docs/handoff/tools/walls-in-numbers.ts.txt` asks for every sort of wall and roof at some 600 places and keeps the numbers. Run it before and after, and `walls-compare.py.txt` says where the two differ. Then the photographs, `tests/kit`, and those of `tests/draw` that draw a town.

## Then: the globe

A look of the ground stands in `engine/stages/surface/balls.wgsl` three times, because `skin_of` is asked for in three places. `land_under` is there nine times and the craters thirteen times. The shader is built in eight forms, so each saving counts eight times.

## Then: the checks

| Share | Longest file in it | What could help |
|---|---|---|
| `visits` | `tests/omnia/site.chip.test.ts`, 140 s | Fewer pages opened. Each one builds all shaders again, because Chrome does not share them between pages |
| `pictures` | `tests/specimen/wall.chip.test.ts`, 135 s | One page for the walls, as `tests/draw/kept.ts` does for the worlds |
| `cook` | `tests/cook/offered.test.ts`, 248 s, and `record.test.ts`, 175 s | Houses that are kept from one build to the next |
| `brain` | `tests/brain/lost.test.ts`, 169 s, and `under.test.ts`, 155 s | A cheaper `planOf`: a turned view works out four times what stands on what |

## What did not work

- **More shares.** GitHub runs 20 machines at a time for the whole repository, so with ten pull requests open a new share only makes the line longer.
- **Two tests that draw, side by side on one machine.** One of them alone uses three to four processors.
- **Shaders kept between pages.** Chrome builds them anew for each page, and for each device.
- **`loop` with its question at the end,** in the place of `for`. It goes through its body once even where there is nothing to do. A `for` that ends with `if next + 1 == many { break; }` is right.
- **Timing a whole cook to compare two versions.** Two runs of the same version differ by 15 to 35 parts in 100. Compare stage by stage, or on GitHub.
