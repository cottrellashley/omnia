# Handoff: the real Earth from above

For whoever goes on with the Earth as it is seen from space and from the air: its map, its seas, its seasons, its ice ages and its deep past. As of 29 December 2026.

## What this work is

The Earth is where the two halves of Omnia meet. From above come the stars and the planets, and below lies New York. The owner wants it to look real from space, in ink and colour close to the ground, and as one smooth movement between the two. The owner also wants every date to look right, and the sea to be part of the ice in the ice ages.

## What works

| What | Where |
|---|---|
| The real Earth from space down to the air over New York: 39 km a pixel for the whole globe, finer level by level to 10 m round New York | `content/cosmos/earth.yaml` and `content/cosmos/earth/`, [D-0074](../decisions/0074-the-real-earth-from-above.md) and [D-0075](../decisions/0075-the-ground-round-new-york.md) |
| From natural to ink on the way down, between 1,911 and 637 km wide | [D-0070](../decisions/0070-the-picture-that-every-stage-fills.md) and [D-0140](../decisions/0140-ink-and-colour-on-the-ground.md) |
| Snow, leaves, frozen water and lamps by date and hour | [D-0076](../decisions/0076-the-ground-follows-the-date.md), `kit/shaders/by-date.wgsl` |
| How deep the sea is. Its floor shows where it is shallow, and lies dry when the sea falls | [D-0077](../decisions/0077-the-sea-tells-how-deep-and-how-clear-it-is.md), `engine/stages/surface/from-above.wgsl` |
| All ice ages of the last 3.3 million years, with frozen seas and colder winters | [D-0078](../decisions/0078-the-real-earth-goes-through-the-ice-ages.md), `engine/stages/surface/dated.wgsl` |
| The ground before today, spot by spot | [D-0221](../decisions/0221-the-ground-changes-spot-by-spot.md), by another agent |
| New York's rivers stay open from every height | [Its page in the log](../log/2026-12-29-new-yorks-rivers-from-far-away.md), `tests/content/new-york-from-above.test.ts` |
| The scripts that made the maps, and a way to change a map without the raw data | [`tools/earth`](../../tools/earth/README.md), `npm run unfold` |

## How it hangs together

- The globe is cut into six faces, and each face into tiles that halve in width from level to level. A **sheet** is a rectangle of tiles of one level, in one picture. Each has a colour with its shore, a ground with slopes, rivers and roads, and a third part, `times`, with all that changes with the date. [`tools/earth/README.md`](../../tools/earth/README.md) says what each number means.
- A sheet lies in the repository folded, a tenth as heavy as its picture. The cook cuts it into pages, and the chip lays the pages out again.
- The lists `ice` and `sea` in `earth.yaml` give the share of the most ice and the level of the sea by date. The numbers of a place say at which share it goes under ice, and how high the sun has to stand before its snow melts.
- Before 3.3 million years ago there is no picture from above. The Earth is then drawn from outlines that drift, in the recipes `lands`, `coasts`, `old-ice` and their like, with looks out of `kit/looks`.

## How to look and check

You need no graphics chip.

1. `npm run cook -- content/cosmos` takes three minutes and says how near each kind of page is to its limit.
2. `npm test -- tests/content/maps-from-above.test.ts tests/content/new-york-from-above.test.ts tests/content/ice.test.ts` asks the cooked Earth about real places: capitals lie on land, passes are high, seas freeze where they do, a ship gets up the Hudson.
3. `npm test -- tests/draw/by-date.chip.test.ts tests/draw/by-spot.chip.test.ts tests/kit/by-date.chip.test.ts` draws small pieces on a software chip.
4. Draw the page itself at some views and look at them: `npm run film -- --software --link "chosen=block:cosmos/earth&ground=-40,50&date=-7304714,38400000000000" --from 1.2e7 --to 3e6 --each 1`. The page on details beside this one tells of a quicker way to draw a list of views.

In a link, `date` is the days since 1 January 2000 and the nanoseconds of that day. Good dates to look at: `-7304714,38400000000000`, a winter 20,000 years ago with the most ice, by day over the Atlantic; `-7304546` for its summer; the ages while it melts, some 14,000 and 11,000 years ago; and today on 20 January and on 20 July. Good places: New York from 22,000 km to 60 km, the North Sea, the Bering Strait, Greenland at 72 N, the Yangtze's mouth.

**What holds the weight.** The 30 heaviest tiles of a level on one date must stay under 720 KB. New York's levels 9 to 11 stand at 711 to 717. So nothing can be added there without taking something away. `tools/earth/weigh.py` tells before a cook. One page of facts holds 256 KB, and that of the Earth is at 96.

## What is unfinished, in the order I would go on

1. **Look at it on a real chip.** The ice ages, the depth of the sea and the last round of maps have been seen on a software chip alone. How fast they are is not known. [The numbers so far and how to take them](the-real-earth/speed-on-a-real-chip.md) are from before them.
2. **Mountains for the lands of deep time.** Before 3.3 million years ago mountains are placed by noise. The heights of every age are known. The plan is below, and nothing of it is built.
3. **Small faults that are known:**
   - The way on foot from Holland to England opens some centuries too early, because the sea has one level for the whole Earth ([D-0078](../decisions/0078-the-real-earth-goes-through-the-ice-ages.md)).
   - Faint stripes lie over the Amazon, from the strips in which the satellite saw it.
   - New York's blocks are rather bright at 14 km by night.
   - A strip without snow runs up the Connecticut valley at 600 km in January.
   - How many lamps were lit in each year since 1880 is an estimate of ours.
4. **Never looked at closely:** the seasons on land that the sea took since; Canada's lakes in January; New York's past in February; the first of the ice ages, 2.6 million years ago.
5. **When a machine is too slow,** something has to give way. [A design for it](the-real-earth/what-gives-way.md) is there, and nothing is built.
6. **Coasts against the oracles** at 1,000 places, and the real engine in the measuring page. Both were planned and not begun.

### A plan for the old mountains

The heights are in the [PaleoDEMs of Scotese and Wright](https://zenodo.org/records/5460860) (CC BY 4.0), one map for each five million years over 540 million. `docs/sources.md` has them already, for how high each land lay.

1. **Data.** A map part gets a `relief` with sheets, like `picture`, at level 0 alone: six tiles an age, with the height as a root in one number and two slopes in the others. Each is dated with `life` and `takes`, as looks are ([D-0186](../decisions/0186-the-ground-from-above-by-date.md)). Some 33 ages are enough, which is about 200 small files.
2. **Engine.** `engine/brain/layers.ts` shows one more layer, as it does for `picture`. `engine/plan/plan.ts` carries it, and `engine/stages/surface/balls.ts` binds it.
3. **Shader.** In `balls.wgsl`, `add_layers` knows for each pixel the plate that covers most of it, and how that plate has turned since. The relief is read at the turned place. Its slopes go to `leans`, height brings rock and snow, and it takes the place of `chain` in `kit/looks/land.wgsl`.
4. **Watch** the times of 66 and 250 million years ago. They are the dearest views of the globe.

## What was tried and did not work

- **Snow by latitude alone, and lamps by the size of a town.** Both looked made up. Days of snow out of ERA5 and NASA's picture of the night made them right.
- **Withering as a colour that slides from green to red.** Dry land came out pink. Straw mixed into the green fits both seasons.
- **Finer rivers by drawing them more strongly.** Folding loses a channel narrower than two pixels, however strong it is told. 2.2 pixels wide holds everywhere.
- **Giving a sheet back what folding took from it.** It made the shores worse, and they became uneven.
- **Telling old lamps anew at hard shores.** The sheets grew six times as heavy. New York's `times` of 1650 to 1965 stay soft for that reason.
- **The heights of Terrain Tiles as the top of Greenland.** They tell of the rock under the ice there.
- **Whole-number results packed straight into a target.** Apple's chips write wrong numbers. The check `chips` refuses it now.
- **An array that each pixel reads by a changing number.** It took a third of the time of the globe on a real chip, and nothing on the software chip.

## Where the data comes from

[docs/sources.md](../sources.md) has the address, the terms and the use of each source, and `content/cosmos/earth.yaml` the credits that the page has to show. [`tools/earth/README.md`](../../tools/earth/README.md) says which script fetches which. Raw maps stay out of the repository.

## Optional boundaries and what they explain

Open Details, then Map layers. Select New Jersey state boundary. On the Earth, centre near 74.43° W and 40.12° N at 360 km across on 22 September 2026, in the afternoon there. The gold line traces the state including the waters off its coast. Go to 2024. The line should disappear, the choice should stay, and the wage comparison should change. A link keeps the layer, date and theme. Going back through January 1 at 05:00 UTC changes the rates at midnight in both places. The Census maps use the release calendar, with January 1 at 00:00 as their yearly cutoff.

- [D-0270](../decisions/0270-asking-for-a-map.md) explains why the view keeps moving and which dates are known.
- [The importer](../../tools/earth/boundary.py) compares all undirected edges of Census polygons from two years before it shares one outline. It keeps both harbour rings and simplifies the mainland in local metres. Its header gives the inputs. Regenerate the recipe with Python 3. The first trial uses New Jersey alone. No claim is made about a boundary before 2025 or after 2026.
- [The control](../../apps/omnia/layers.ts) takes its names from the opened release. [The notes](../../apps/omnia/knowledge.ts) read a separate file called `notes.json` under `top`, in a folder for the release and one for the layer, when present. The tile and engine code never reads that file. Each topic has dated periods with integer values, scope, source keys and optional explanations. A missing observation stays empty. Annual and monthly estimates are retrospective and retain their release dates.
- A geographic line can explain a comparison without supplying a per-address answer. The wages apply by workplace. Unemployment statistics count residents of a whole state. Never extend the New York City rate to all of New York. Never use today's map to assign past observations.
- For expansion, keep the number of subject names small. Select regions under one subject by tile and date. Store shared boundaries once and compare new regions independently of how their buildings are drawn. A separate menu entry for every state would not scale.
