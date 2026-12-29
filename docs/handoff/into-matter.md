# Going on with the ways into matter

For whoever builds here next, with nothing but this repository. A person zooms on past the last tile of a ground, and goes into the ice, the sea, the stone, the wall or the leaf that lies there, down to its atoms and the last diagrams. The owner said of the way into a leaf: "The animation for zooming into leaves is SO AWESOME." They want one like it for whatever anybody can zoom into, at every place and in every age.

The plan of it is [change 16](../changes/0016-into-matter.md), which also lists every step of the ways. This page says how to go on.

## What works

- Every place on every ball leads down, at any date, and so does every wall, roof, street and plant of New York. What lies under the middle of the picture decides which way it is.
- 24 materials lead down to the end of the ruler. Pond water, ice, sea water, bare rock, granite, brick, a leaf, steel, copper, glass, wood and cloth have ways of their own. The others join one of these further down.
- A surface gives way to its first sample without a jump, in the colour and the light that it had.
- 123 samples lie in `content/matter`. The largest page is `wood/cells` with 117 KiB, of 128 that are allowed.

Nobody has timed the newest ways on a laptop. The rig on the two measure laptops gives those numbers ([status.md](../status.md)).

## Where things are

| You want | Look at |
|---|---|
| All that a recipe of a sample may say | The comments in `contract/forms.ts` and `contract/specimens.ts` |
| Which first sample each material and each of its states has | `content/matter/materials.yaml`, and the first lines of `sea-water.yaml` |
| The patterns on a surface | The list in `kit/looks/matter/matter.ts`. The WGSL beside it draws them |
| From a recipe to a page | `cook/specimen/` |
| When a sample opens, and how a surface hands over to it | `engine/brain/matter.ts`, `contract/way-down.ts` |
| Which material lies under the middle | `engine/brain/under.ts` for grounds and balls, `engine/brain/within.ts` for what stands on them |
| What draws a sample | `engine/stages/specimen/`: `forms.wgsl` for what is solid, `clear.wgsl` for skins and glass, `dots.wgsl` for clouds, `lamp.wgsl` for the light |
| The programs that wrote the newest recipes | `tools/matter/`. [Its page](../../tools/matter/README.md) says how to run them |

A cover of the ground, a layer of a ball or a look of a wall names its material, and nothing else. Which material a cover of the old Earth names stands in `content/cosmos/typical.yaml`. These words are right for new recipes: `sea-water` for the sea, `water` for a pond or a river, `water` with the state `frozen` for ice, `rock` for bare rock, `sand`, `gravel`, `earth`, `turf`, `leaf`, `wood`.

## Look at a way, and check it

```
npm run way -- water --state frozen
npm run way -- rock --from 1e-4 --to 1e-8 --each 2 --into film/way/rock
npm run way -- brick --faces=0,-1,0 --from 0.3
npm test -- tests/kit/looks tests/specimen tests/cook/content-of-matter.test.ts tests/content/made-of.test.ts
```

The first three draw a way on the software chip and lay the pictures on a sheet. They cook no world, so a change to a recipe shows within a minute. With `--each 6` they also name each place where something comes or goes at once. The tests say whether every page fits, whether a way has a gap, and whether two solids share a face, which would flicker. Whoever changes a word in `content/cosmos` also runs `npm run check -- content/cosmos`.

## How to make a new way

1. Name what one sees at each size, from the block down to something that has a way already. Search for sources first. A step without a true thing in it is left out.
2. Write each step as a specimen in `content/matter/<name>.yaml`, with a program where there are more than a few forms. `tools/matter/rock/make.py` is a good one to begin from.
3. Give the material a state with its first sample, in `materials.yaml` or at the top of the new file.
4. Let the last own step lead on with `next` to a sample that is there: `block:matter/granite/quartz` for stone and sand, `block:matter/water/molecule` for water, `block:matter/brick/haematite` for whatever is red with rust, `block:matter/shared/core` for an atom.
5. Add a lump of it to `tests/worlds/matter/release.yaml`, and its name to the list in `tests/cook/content-of-matter.test.ts`. Name it where it lies in `content/cosmos`, with a place in `tests/content/made-of.test.ts`.
6. Look at the whole way at 40 widths or more, beside the leaf (`npm run way -- leaf`).

### What makes a way good

The leaf is the measure. It does seven things, and each new way does them too.

1. **Each step shows one thing that has a name**, whole, in the middle, with room round it. It is an object, and no texture, cloud or field of crumbs.
2. **It is crisp**, with clear edges, strong light and shade, and a rich colour of its own. Nothing is pale or hazy.
3. **It is cut open or clear**, so that its outside and its inside show at once.
4. **The next thing is seen before it opens**, small and whole, at the pin, in its true place and colour. So each step is 8 to 20 times smaller than the one before, and at most 60 times where nature has nothing between.
5. **Colours go on from step to step.** The whole way has one family of colours, and the space round one step goes over into that of the next.
6. **It is true.** Sizes, counts and shapes come from sources. The comment says what was arranged by eye, and such evidence is `sure: example`.
7. **Something moves**, calmly, on the beat of 12 s.

### What a maker trips over

- The first sample reaches 0.44 m at most. The next one reaches an eighth of the one before it at most, and about a 2,025th at least. It begins to show when the picture is 45 of its reaches wide, and hides the outer one at 2.2.
- A block that is cut out of the ground says so with `top` and `surface`. The wash of that surface has to be the colour that the ground has in the picture from above.
- A page holds 16,384 rows, 32 pieces, 16 clouds, 64 surfaces, 8,192 corners and 16,384 triangles, and a solid 32 flat sides. A good pattern on a simple solid costs a page nothing, and is often worth more than a thousand forms.
- A visitor comes from the side `[-90, 45]`. The best side of everything faces south and up.
- Dense things need `in the way: makes way` or `is cut`, or a cut face of their own. Otherwise the eye ends up inside a solid, and that vanishes in one picture. One solid alone may have a little `clear` instead, such as 0.1. It looks the same from afar, and thins out before the eye. That costs more to draw, so do not give it to a shell of many pieces.
- Every function in `kit/looks/matter/*.wgsl` has a name that no other file there has. No list that is `const` in a shader is read with a changing number, because two makers of chips get that wrong.
- The cook may only use sums that every machine rounds alike. `Math.sqrt` is one, and `Math.sin`, `Math.hypot` and `**` with a fraction are not (`tests/cook/same-bits.test.ts`).

## Ways that are still to be made

They stand in the order in which visitors would meet them. Each line is an idea with sizes to check, and no source has been looked up for it.

| Way | Where it is met | Its steps, with the reach of each |
|---|---|---|
| The floor of a wood | The commonest cover for the last 387 million years. It leads into `earth` today | Litter with bark, needles and threads of fungus, 9 cm. A springtail, 2.5 mm. Its skin, 0.1 mm. The comb of grains on it, 2 µm. Chitin in turning layers, 80 nm. Its chains, 4 nm |
| Dune sand | Deserts and beaches. They lead into an older block of sand | Ripples, slanting layers and a beetle, 8 cm. Grains like gems, 2 mm. One frosted grain, cut open, 0.3 mm. Its red skin, 12 µm. Then `brick/haematite` |
| Snow | Poles, mountains and winters. They lead into old ice | A slab in layers, 8 cm. Flakes of many forms, 5 mm. One star, 1.6 mm. The tip of an arm with a frozen drop, 0.15 mm. The bacterium that snow grows on, 6 µm. Then `ice/frame` |
| Lava | The young Earth and Io. `rock` has the state `molten`, and nobody has made a sample for it | A glowing block, 10 cm. A crystal of olivine. A drop of melt caught in it. Crystals like feathers. The atoms of the melt, 2.5 nm |
| Mud | Marshes and river mouths, which lead into `turf` | A block of mud, 10 cm. A seed shrimp or a water bear. A bacterium with a chain of magnets, 3 µm. One magnet. Its lattice. Iron |
| Dust of the Moon | The Moon leads into gneiss today, which has too many colours for it | A block of dust, 8 cm. A bead of orange glass, 0.4 mm. A crater on it, 20 µm. Its rim with balls of iron, 0.3 µm. The lattice of iron, which would serve steel too |
| Dust of Mars | The same | A block with round "blueberries", 8 cm. One of them, cut open, 3 mm. Then `brick/haematite` |

After these come the clouds of the large planets, the hot gas of a star, salt, coral, and a beach of shells. `gas` and `plasma` lead nowhere. So a star says "not made yet" at each width below its surface, and one way into hot gas would fill all of them.

## What is not good enough yet

| What | Where | What would mend it |
|---|---|---|
| From 520 million years ago on, the sea leads to what lives in it today. Krill, diatoms and shells of chalk came much later than that | `content/matter/sea-water.yaml` | A state of its own for the seas between, as `early` is one for those before |
| Ice from 0.6 to 0.2 mm is the emptiest step | `ice/ash` | A thing between the bubble and the shard |
| Rock between 3 µm and 0.3 µm shows bands and little else. The step is 148 times | `rock/track` to `rock/scar` | One step between them |
| The core of the uranium atom is a haze near 1 pm | `rock/uranium-core` | |
| Needles in the brick look like sticks | `brick/threads` | |
| Nothing moves in the steps of earth and turf | `earth.yaml`, `turf.yaml` | |
| The shade round a block that comes out of its wall ends with a hard edge, 1.35 widths from the middle | `engine/stages/specimen` | |
| Labels (`words`) reach the page of a material, and nobody draws them yet | `apps/omnia` | |
| The grain of a wall shows past the corner of a house | `engine/stages/specimen/shown.wgsl` | |
| Copies that make way do so for a visitor from one side only | `kit/templates` and `forms.wgsl` | |
| Ground in the shade of a hill goes from a cool grey to black on the way in, between 2 m and 1 m. It shows most where there is no air, and under a low Sun | `engine/brain/matter.ts`, `engine/shared/light.wgsl` | The eye could let in more light by what falls on the very spot, and not by how high the lamp stands |

Some sources were written down from memory or from an abstract, and somebody should open them again: the authors of `tracks-not-etched` and `scars-in-zircon`, whose volumes and pages are right, the volumes and pages in `sea-deep.yaml`, the licences of three sources in `brick-within.yaml`, and the numbers for the forces in glass.

## Speed

- Each sample has pipelines that know only its own patterns ([D-0119](../decisions/0119-a-sample-is-drawn-with-no-more-than-it-has.md)), and flat-sided solids are drawn as triangles. That made drawing several times faster on the software chip.
- All patterns are one text of 430 KB, and the browser reads it twice at the start. Making one module of the two would halve that. Taking the comments out when the page is built, or a module for each sample with only what it needs, would save more. The second costs some milliseconds in the middle of a zoom.
- The patterns that cost the most are `icy`, `bubbly`, `briny` and `chambered`.

## Decisions, and what was tried

- [D-0110](../decisions/0110-what-a-thing-is-made-of.md) to [D-0119](../decisions/0119-a-sample-is-drawn-with-no-more-than-it-has.md): what a thing is made of, and how a surface hands over. [D-0211](../decisions/0211-what-lies-under-the-middle.md): what a ground is made of. [D-0260](../decisions/0260-a-ball-leads-down-everywhere.md): what a ball is made of, anywhere. [D-0261](../decisions/0261-what-the-bare-earth-leads-through.md): ice, the sea, rock and brick.
- A field of grains in place of one thing was tried for the first brick, the first ice and the first sand. It read as grey crumbs in a haze, and all but the sand are gone.
- Two solids with one face flickered. So layers that end together end a little apart.
- To ask for each pixel which sides of a solid it lies behind was several times slower than to draw the solid as triangles. That was timed on the software chip alone.
- What lies under the middle in the ice ages stands in `content/cosmos/ground-of-the-ice-ages.json`, as maps with `shown: never`. They are the older outlines, and coarser than the picture that one sees: ice in the mountains of Siberia and Tibet leads into earth, and half of the shelves that fell dry still lead into the sea. The record of the known ground (`contract/known-ground.ts`) tells for each half degree how much ice covers it. Typical ground that is laid by that record comes before the maps, and mends both.
