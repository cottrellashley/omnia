# Handing on: the ground from close by

Written on 29 December 2026, for an agent that has nothing but this repository. Read [AGENTS.md](../../AGENTS.md) first.

This page has two topics: the looks of natural ground, such as ice and the floor of a wood, and the drawn city. Whoever wants to know how a place gets its ground on a date reads the page on typical ground in this folder.

## What works

| Piece | Where it is | Why it is so |
|---|---|---|
| Nineteen natural grounds, the open sea among them. Each has something new to show at every width, from 5 km down to a hand | `kit/looks/wilds`, their names in `kit/looks/grounds.ts`, and who lies where in `content/cosmos/typical.yaml` | [D-0228](../decisions/0228-natural-ground-is-laid-out-of-prints.md), [look.md](../look.md#natural-ground) |
| The land where New York stands, from 24,500 BC to 1624: ice, then stones, mud and tundra, then woods with their floor. It goes from 6 km down to a fallen leaf and on into the soil | `content/new-york/before` | [How it came about](../log/2026-12-29-old-new-york-in-natural-grounds.md) |
| Houses with walls, roofs and windows, streets, parks, bridges, shadows and ink | `engine/stages/ground`, `engine/shared`, `kit/templates`, `kit/looks` | [Change 0020](../changes/0020-the-near-ground-drawn.md) names a note for each part |
| The Statue of Liberty and 14 other landmarks, built by hand out of plain parts | `content/new-york/statue.yaml` and `landmarks.yaml` | [The landmarks](../log/2026-12-29-the-landmarks-of-new-york.md), [the statue](../log/2026-12-29-into-the-copper-of-the-statue.md) |

No laptop has timed any of it.

## What comes next, the most important first

1. **Natural ground on the globe.** The engine makes its pages for every place and date, by [the core and made ground](the-core-and-made-ground.md). So go to places and dates that nobody has described, and look at each width. The colours on the list in `kit/looks/grounds.ts` are what shows until a shader is built, so a seam there means that a colour is wrong.
2. **Coasts.** They are half built and wait for the owner's word: see [below](#coasts-begun-and-paused).
3. **The looks that are missing.** Ideas that were thought through, and not built:

| Look | From afar to close by |
|---|---|
| A bar in a river | Wet and dry sand in long curved lines. The look `blown sand` is the dry one, far from any river |
| Lava | Ropes and slabs, black with red in the splits while it is young, with lichen when it is old |

4. **Boulders and blocks of ice that stand there.** They belong into `CROWDS` in `kit/looks/crowds.ts`, and their faces into `kit/templates/crowd`. That list has room for 64, and 51 are taken. In `typical.yaml` they are things of the sort `stone` or `ice block`.
5. **The cost of the floors of a wood and of the open sea.** They are the heaviest looks, by the estimate in D-0228. The sea fills whole pictures and covers most of the globe, so its cost counts more often. A reading of plates that no pixel sees could be left out.

For the city: a view of a town in the rig, and a test on the software chip that reads ground, shadows and lines back, are still owed to change 0020. Seen and not mended: at the Brooklyn end of Brooklyn Bridge the map's own ramps of stone are flat white shapes. Small bridges and viaducts have no deck of their own yet. Some houses have a loud red or blue from the map. `tools/gather/calm.py` softens such colours in finished files, and no step calls it.

## Coasts, begun and paused

On the globe of today, woods and desert go on up to the water. No coast has a beach.

**What is in `main`.** A recipe can say what lies along its shores, in strips ([D-0267](../decisions/0267-strips-along-a-shore.md)). It is tested, and no recipe uses it.

**What is on the branch `claude/project-thread-m1j4ic` and unfinished.** One commit on top of `main`, "Begin the look of a beach, and lay beaches along the shores of today":

- One new file among the looks holds two grounds. `beach` is dry sand with weed, shells, driftwood and the feet of gulls. `wet sand` has the film of each last wave with its rim of foam, small channels, ripples, shells and coils of worms.
- Sand and foam were cut out of `dry-ground.wgsl` and `open-sea.wgsl` into files of their own, so that they are the same everywhere.
- `content/cosmos/typical.yaml` gets a sandy, a stony and a muddy shore, and each kind of ground on land names one.

Both looks were drawn by themselves once. No world was cooked with that recipe, nobody has seen a coast with it, and its tests have not run.

**What is left, in this order:**

1. Draw both looks: `node tests/kit/wilds/sheet.ts "wet sand" sheet.jpg`. Wet sand was good from 60 m down. On dry sand great stones lie as in a desert: leave out the last lines of `sand_on` there. Its lines of weed hardly show in a picture 20 to 250 m wide, and the red shells are too loud.
2. Draw sand, dry earth, low bushes and the open sea, and see that they are as they were.
3. Cook with `npm run cook -- content/cosmos`, which took six minutes here. Then look at three coasts with `tools/prove/look.ts`, from 9 km down to 2 m: Brazil at 39.03 W and 14.0 S, Portugal at 8.80 W and 38.3 N, Namibia at 14.45 E and 23.4 S. Do fields, villages and trees keep off the beach? How do the ink of the shore and the strokes of the water sit beside it? The widths and the shares are in the recipe.
4. Put the colours from afar on the list, run the tests of the looks, and add both to the table in [look.md](../look.md#natural-ground).
5. **Surf.** The kind `sea` gets a shore of its own, whose strips lie in the water. Its look needs a `gloss` from 0.7 on, to count as water. `coversOfWinter` in `kit/templates/typical/here.ts` and `OPEN_WATER` in `kit/looks/grounds.ts` have to know it too, or it stays open while the sea round it freezes.
6. **Coasts that are not straight.** In a picture 9 km wide the shore of today runs straight from one pixel of the picture of the Earth to the next, with corners. The shaders of the globe and `kit/templates/typical/pictured.ts` would both have to bend it by the same small noise.

## How to add a natural ground

1. Write `kit/looks/wilds/<name>.wgsl` with the one function `wild(spot) -> Ground`. Take `wild-grass.wgsl` as the example, because it is the shortest. What several looks need is in `shared.wgsl`.
2. Add its name to `GROUNDS` in `kit/looks/grounds.ts` with `isWild: true`, and its code to `WILD_CODES` in `kit/looks/cover.ts`. Two that differ a little share a file, with a line before it that says which it is.
3. Look at it by itself, in about 25 s: `node tests/kit/wilds/sheet.ts "<name>" sheet.jpg`. The command also says its colour from afar. Put that colour on the list.
4. Look at it in the whole engine: `node tests/draw/wilds/sheet.ts sheet.jpg "<name>:1000@0,0" "<name>:12@0,0"`. Water shows its true look only here.
5. Give it to the kinds where it belongs, in `content/cosmos/typical.yaml`, and make the `waves` of that kind broader if the look has hills of its own.
6. Run `npx vitest run --no-file-parallelism --testTimeout=180000 tests/kit/wilds.chip.test.ts tests/draw/wilds.chip.test.ts -t "<name>"`. Both files take every natural ground from the list by themselves.
7. Ask what it costs: `sh tests/kit/wilds/m1/set-up.sh` once, then `node tests/kit/wilds/m1/weigh.ts "<name>"`. That is an estimate from Mesa's open driver for the chip of the slower measure laptop, and never a measurement.

## What a look has to keep

- **Every size goes over into its mean** before it gets smaller than two pixels. Otherwise it flickers, and the ground changes its colour while somebody zooms.
- **`leans` is how fast the ground rises** to the east and to the north. What falls away toward the edge of a plate leans against `plate.way`. With the sign the wrong way round everything is lit from below.
- **`gloss` above 0.3 is water to the ink.** It paints its own long strokes over that. So water between floes gets 0.7, and a pool that keeps its own colour gets 0.29 at most. The strokes keep their size on the screen at every zoom.
- **From 0.7 on it is open water, and there `ink` means something else:** how much of the look shows through those strokes. With 0 the strokes hide all of it, and with 1 they are gone. `open-sea.wgsl` goes from the one to the other between 5,000 m and 1,500 m on a screen of 720 pixels. Beside a shore the engine lays the strokes over it again (`land.wgsl`).
- **Snow is what is light and a little blue**, such as 0.80, 0.855, 0.91 as shown on the screen. The pass of light gives that a soft shade of its own (`like_snow` in `kit/shaders/drawn.wgsl`).
- **Plants need dull colours.** The light makes a colour about twice as strong. Keep the smallest of the three numbers at about half of the largest.
- **`at` begins again after 6,144 m, and `close` after 96 m.** What is finer than a metre reads `close`, or the numbers of the chip run out.
- **Whatever is wider than about 300 m reads `vast_hills`, `vast_ridges`, `vast_waves` or `far_on_print`** in `shared.wgsl`. These begin again only after 98,304 m. With `at` alone the same pond stands twice in a picture from 5 km up.
- **A thing that stands on a plate is whole only within `room`,** the last number of `middle_at`.
- **Grounds that lie in patches beside each other share what lies on them.** `dry-land.wgsl` gives stones, sand, earth and bushes the same hills, beds and stones, so no line shows between two patches.
- **How many things stand somewhere may change only slowly across one of them.** Otherwise the look cuts it down to thin points. If it changes quickly, ask at the middle of the plate, as `blocks_of_size_on` does. Letting the ground close slowly over a thing does not work: one sees through it as through glass.
- **All pieces of a shader share their names.** A look and `kit/shaders/drawn.wgsl` may not both have a `SNOW`. The engine builds the two apart and says nothing, and the test in the kit fails.
- WGSL keeps the words `of`, `from` and `shared` for itself.
- **A name on the list becomes a constant in every shader,** such as `WET_SAND`. So no colour in a look may be called by the name of a ground.
- **What lies under trees shows their crowns from afar.** A tree is drawn from about three pixels on. Before that only the ground is there, and a brown wood would turn green at once. `crowns_over` in `forest-floor.wgsl` does it, and `far_bushes_on` in `dry-ground.wgsl`. It takes seven halvings of the view for a wood and three for bushes, because the test allows ten steps of colour to each.

## What did not work

- **All looks in one shader.** It took 28 s to build on the software chip. Now each has its own.
- **Patterns worked out anew for each pixel.** They cost about twice as much as the prints.
- **Numbers in a list that each pixel reads by another index.** On Apple's chips that is slow, so the looks have none.
- **What `pack4x8unorm` and its like give, straight into a target of whole numbers.** Apple's compiler loses it and says nothing ([how it was found](../log/2026-12-28-the-globe-on-a-real-chip.md)). A check refuses them now.
- **One print of grains laid beside itself.** The eye finds the net at once. Each lay now gives its grains other numbers.

## Good to know

- The recipes in `content/new-york/before` are made by `near.py` and `ice.py` in `docs/handoff/time/new-york-before`. These two still give the ground the looks of a town. Run [natural.py](time/new-york-before/natural.py) after them: it names the natural grounds.
- To look at a place in the days of the ice by daylight, try several hours. The clock of the deep past does not keep to ours: at noon in New York by today's clock it was night in 21,000 BC.
- The tests that draw need the machine for themselves. With anything beside them they run out of time.
- A page tells the corners of a cover in steps of 3 cm. So each tile goes over its edge by a little more than half of one (`overACut` in `kit/templates/typical/page.ts`). A thin dark line that runs straight up or straight across a ground is a crack between two tiles. The ball shows through it, and the pen draws a line along it.
- At a jump of the date a chosen ball may come to be all at once, and then a view a few radii wide jumps by hundreds of pixels ([D-0090](../decisions/0090-space-is-seen-in-perspective.md)). It was found by chance in the tiny worlds and is not mended.
- The bare ground of New York without its houses and woods came from the 3D Elevation Program of the U.S. Geological Survey, tiles n41w074 and n41w075 at a third of an arc second. It is in the public domain. `tools/gather/bare.py` says in which form it takes the heights, as whole tenths of a metre in one grid.
- The real city comes from open maps under the Open Database Licence. Only the folder `content/new-york` may hold recipes made of them ([D-0210](../decisions/0210-a-map-that-is-free-to-take.md)).
