# Omnia engine: the build plan

[Omnia is the vision](why-omnia.md). This plan orders work on its engine. The [knowledge handoff](handoff/knowledge.md) covers the website, Views, the Mind and Stories. Their needs inform the public controls from the start. A milestone for an engine capability is separate from a decision on which city, subject or lesson should come next.

Revised on 28 December 2026, after three independent reviews. Every limit in it is a proposal until a laptop has measured it. It sets an order and the test that ends each step, and gives no dates.

Build one thin thread through the whole engine first, then make one stage rich at a time. From the first day, every asset enters through the recipes that a stranger will later use, and every decision is tested without a graphics chip. Speed is claimed only from real laptops, and the look is tried in motion before any limit is set.

This plan follows [design.md](design.md). The pass marks are in [gates.md](gates.md), the limits in [limits.md](limits.md), the next pieces of work in [changes/](changes/README.md), and where the build stands in [status.md](status.md).

## What the engine is for

A guided tour is a script using the same public controls as any caller. The site, a harness and an agent can each initiate it. The authored data described later is one option for accompanying a tour. No tour storage in the website is required ([R77](requirements.md#how-the-parts-serve-the-goal)).

The engine exists so that everyone after it can forget the mechanics and think only about data and assets. Seven goals say what that means, and each has a test that decides whether it is met.

| Goal | What it asks of the engine | The test |
|---|---|---|
| It just works for whoever makes an asset | They describe a subject they know, through a template, or fill in a part of one of eleven kinds. Levels, tiles, loading, light, the look and the crossings are not theirs to think about | A stranger adds one subject from each template and one bare part of each kind. Nothing under `engine/` changes |
| Time and scale are always smooth | Input never waits. There is always something true to draw. Detail gives way, and smoothness does not. When time races, a thing shows a look made for speed, and nothing flashes | Journeys with faults switched on show no empty, frozen or cut picture, inside the limits on the measure laptops |
| Any scale, at any date | Every width is open at every date, from the smallest up to the whole as it was then, and any date opens directly. Where nothing is known, typical ground is shown and marked | The cook's check of date and scale passes. 10,000 random views agree with the oracle |
| One universe | One date, one look, and crossings that match in scale and in time | Equal plans by three routes to one view. Both sides of every sort of crossing are compared |
| All of human knowledge can join | Data from strangers meets by place and time, each with its source and its rights | Two unrelated sets, added by recipe, appear together and keep their sources |
| Things can be built on top | Pages, Views and Stories can use the public state and controls. The engine remains independent of the subject | Once the common controls exist, add a cue in Pages, a View and a Story without changing the engine |
| Nothing is special to the engine | The engine knows kinds and never particular things. Any thing or happening can be added, changed or taken out as content | No id from the block and no number of our world is in the code. A second, made-up world runs unchanged. Adding a happening rebuilds exactly the pages that the cook predicts |

Three constraints are fixed and the plan relies on them. A person only zooms, turns two angles and moves the date. The ground is always seen at one fixed tilt. Only certain things can be chosen.

## What smooth means

Smooth is a measured property. [limits.md](limits.md) holds every limit on it, how each is measured, and a column for each measure laptop. The limits cover the pictures that arrive on time, the time from one picture to the next, the longest gap, the answer to an input, the work of the chip, what is held, and what the line brings. None is measured yet.

The same page says what gives way when load rises, in which order, and what never does (assumed: question 7). A laptop that cannot hold the limits gets a named lower quality that it can hold, reported as a result of its own.

## The milestones

Milestone 0 builds what will tell us whether the engine is right, fast and beautiful. Milestone 1 builds every part plainly and proves the joins, in three parts. Each milestone after it makes one part rich.

| Milestone | What is built | It ends when |
|---|---|---|
| 0. The instruments | The repository and its checks, exact time, the contract at version 0, the oracles, the chip layer, the rig and its trials, the look tried in motion, the photographs | Both laptops have reported. The owner has approved the stills and the two films. The limits file is written from the numbers |
| 1a. One join | A mark in a system that grows into a globe, at two dates, in two tiny worlds | Equal plans by three routes. The parent stands alone. One crossing in scale and one in time pass their marks |
| 1b. Down | The turn to the fixed tilt, one inked tile of a town, typical ground, water, one stone to the last diagram | Every doubling from a system down has a picture, going in and coming out. The strokes hold still |
| 1c. Time, and the rest | Lives that come and go, the looks for speed, Deep space and the top of the ruler, the notices and actions in full, the bench | Every doubling of the ruler has a picture. The five exits listed under milestone 1, and the contract frozen at version 1 |
| 2. The Earth from orbit | The far levels of the Surface stage, the line of time and examples of Pages, Views and Stories | Any date since the birth of the Earth opens directly and runs smoothly |
| 3. Up and out | The System and Deep space stages, and two happenings made to the full standard | A person goes out to the whole ruler and back, at any date, and no crossing fails its mark |
| 4. Down to a street | The near levels, and one town through its years | The town is watched as it grows, within the room, on both laptops |
| 5. Everywhere | The library of specimens, and typical ground for every kind of cover | The check of "always" passes for the whole block, and nothing in it is "not made yet" |
| 6. Open to all | The guide, the templates and the bench, for strangers | A stranger adds one subject from each template and one bare part of each kind |

A part does not claim its exit before its numbers are in from both laptops. The build does not stop for them. The changes of a part are written and begun as soon as the part before it is built. If a number comes back bad, what it blames is mended before more is built on that ([D-0052](decisions/0052-the-build-goes-on.md)). Milestones 2 to 4 may start before milestone 1 has ended, each in its own half of the engine. Milestones 5 and 6 may not.

The first honest dates come at the end of part 1a, when one of every part has been built once.

### Two halves and the join

The engine is made smooth in two halves, side by side, and then they are connected (R48, R49). [D-0030](decisions/0030-two-halves-that-meet.md) gives the reasons.

| Half | From, and down to | Parts and milestones | Its first contents |
|---|---|---|---|
| The upper half | The observable universe, down to the satellite view of the Earth | 1a, the sky of 1c, 2 and 3 | The Solar System as it is, with the real Earth |
| The lower half | The satellite view, down to a plane's view, an eagle's view, one thing close up, its material, and the last diagram | 1b, the lives of 1c, and 4 | All of New York. The rest of the Earth is there as it is seen from orbit |

- **The join is the satellite view,** between a width of 1,900 and of 640 km over the Earth (proposed). Both halves draw it: it is the last picture of the one and the first of the other.
- **Each half opens on its own** and is made smooth on its own. Then the join is proved as every crossing is, by `tools/prove` and the mark of gate 4.
- **What both share is one:** the contract, the cook, the plan, the brain, the loader, the chip layer, and the picture that every stage fills.

The first trial opens **the whole Earth at satellite scale** and goes down to building materials in **one neighbourhood of New York** (R50, R51). A visitor can set the year anywhere before flying to the city. [D-0107](decisions/0107-from-survey-to-material.md) says what still draws outside the shared picture. The tests of the join and the goal of all New York remain in place.

## Four rules for building it well

1. **Every decision runs without a graphics chip.** What is chosen, where the pin is, which frame is in front, which level and which tiles, how far a crossing has gone, what is let into memory: all of it is plain functions in the brain. Each is tested against a slow and obviously right version of itself, or, where no such version exists, against properties that must always hold. The chip side only carries out a plan. The agents who build the engine have no graphics chip, so this is also what lets them prove their own work.
2. **Every asset comes in by the front door.** The tiny worlds are made only from recipes, through the cook, and no id from the block appears in the code. A second, made-up world is cooked and tested beside the first from the first cooked page, so that the engine cannot lean on either. Whatever is awkward for the builders will be impossible for a stranger.
3. **Every claim of speed comes from the rig.** A page plays scripted journeys on real laptops and writes the numbers into the repository. The limits live in one file, which the brain and the rig both read.
4. **The shared words are few, and change by a written decision.** The contract is at version 0 while the thread is built, and changes by a short note. Version 1 is frozen at the end of milestone 1. From then on a change arrives with its reason, its tests, and what it does to recipes that already exist.

## The repository

The table includes planned folders. The first reader and lessons live in [`apps/omnia/pages`](handoff/pages.md). The `top/` entry describes the intended home for authored data.

The repository gets one folder for each part of the design, and a test keeps the lines between them. Decision notes [D-0007](decisions/0007-folders-and-threads.md), [D-0014](decisions/0014-the-one-command.md), [D-0018](decisions/0018-the-chip-layer.md), [D-0019](decisions/0019-the-rig.md), [D-0020](decisions/0020-where-the-pages-are-published.md), [D-0045](decisions/0045-what-the-one-command-lets-through.md), [D-0053](decisions/0053-one-door.md) and [D-0054](decisions/0054-the-engine-is-joined.md) give the reasons.

| Folder | Holds | May use |
|---|---|---|
| `contract/` | The shared words: the release, the view, exact time, things, happenings, parts, effects, descent, a journey, the directory and the header of a page, evidence. Checks that answer in plain words | Nothing of ours |
| `limits/` | The limits as numbers that code reads, made from [limits.md](limits.md). Data and no code | Nothing |
| `kit/` | `shaders`: parts of shaders. `looks`: the standard looks that recipes name. `templates`: what turns a subject into parts. `typical.ts`: the rule that chooses typical ground | `contract` |
| `cook/` | From recipes and sources to pages: check, expand templates, cut, reduce, join, name, prove cover | `contract`, `kit`, `limits` |
| `engine/act` | The commands, the questions and the notices. The only door for a page | `contract`, and `engine/run/worker.ts` and `engine/load/fetcher/worker.ts` as the addresses of new workers |
| `engine/plan` | The plan of a picture: the format between the brain and the chip side | `contract` |
| `engine/brain` | From a view to a plan | `contract`, `limits`, `engine/plan` |
| `engine/gpu` | A thin layer on WebGPU: the device, pools, passes and their timers | Nothing of ours |
| `engine/load` | Fetch, check, unpack, the fixed room, whole swaps | `contract`, `limits`, `kit`, `engine/gpu`, `engine/plan` |
| `engine/stages` | Deep space, System, Surface, Specimen | `contract`, `kit`, `engine/gpu`, `engine/plan` |
| `engine/shared` | Light, clear things in order, the look, tone | `contract`, `kit`, `engine/gpu`, `engine/plan` |
| `engine/draw` | Carries a plan out: a plan goes in, a picture comes out | `engine/gpu`, `engine/stages`, `engine/shared`, `engine/plan` |
| `engine/run` | The loop, the clock and the wiring, inside the worker | Every folder under `engine/`, `contract`, `limits` |
| `content/` | The block itself: recipes, sources, frames. Data and no code | `contract` |
| `top/` | What is told on top of the block, as data: cues, lenses and stories | `contract` |
| `apps/omnia` | The site, and what is built on top | `engine/act`, `contract`, `limits`, `top` |
| `apps/bench` | One asset alone | `engine`, `contract`, `limits` |
| `apps/rig` | The measuring page | `engine`, `contract`, `limits`, `apps/look` |
| `apps/look` | The look tried in motion: two films, a globe and a sky. It is thrown away once the engine draws the look, so only the measuring page may use it | `engine/act`, `engine/gpu`, `engine/run`, `limits` |
| `tools/browser` | The pinned Chrome on its software chip, with our own pages to open in it, and the machine's own Chrome | Nothing of ours |
| `tools/atlas` | Verifies geographic contributions and extracts their small visit directory at build time | `contract`, `engine/brain`, `apps/omnia`, `content`, `tools/gather` |
| `tools/build` | Builds the pages that are published and cooks the worlds that they open, and serves them on this machine as the host does | `cook`, `tools/prove` |
| `tools/film` | Draws a way through Omnia picture by picture on the page itself, and says where one does not go over evenly into the next. It can also do on the page what a hand does, and keep pictures | `contract`, `tools/browser`, `tools/build` |
| `tools/gather` | Turns open map data of a place into recipes: its heights, what covers it, and its buildings. It names no place, and is written in Python | Nothing of ours |
| `tools/bodies` | Turns the open maps of whole planets and moons into recipes, with their pictures from above in sheets. Written in Python | Nothing of ours |
| `tools/climate` | Turns a model of past climates and records of today's weather into the climate of the Earth by date. Written in Python | Nothing of ours |
| `tools/earth` | The scripts that made the Earth as seen from above: its colours, shores and slopes, and its snow, ice, seas and lamps by date. They were written for this one job. Written in Python | `content` |
| `tools/merge` | Merges a pull request into `main` when its turn has come, and otherwise says what it waits for | Nothing of ours |
| `tools/matter` | The programs that wrote some recipes of matter, one folder for each. Written in Python | Nothing of ours |
| `tools/numbers` | Reads a file of numbers from the rig, and says which limits it holds | `apps/rig` |
| `tools/past` | Works out what stood in a region before today, from the map of today, dated facts and a way of building. It names no place | `contract` |
| `tools/prove` | Draws both sides of a crossing, runs the laws that need a picture, draws any place on any day, and lays folded sheets out again | `cook`, `engine`, `kit`, `contract`, `limits`, `tools/browser` |
| `tools/ride` | Takes the page along the whole way in a real browser, and says how it felt | `tools/browser`, `tools/build`, `apps/rig`, `engine` |
| `tools/stars` | Turns a catalogue of the stars that an eye sees into their places, their ways and their light. Written in Python | Nothing of ours |
| `tools/stills` | Draws views of a world into pictures, without building the page | `cook`, `engine`, `contract`, `tools/prove` |
| `tools/verify` | The one command and its checks | `tools/browser` |
| `tests/` | The oracles, the list of photographed views, the faults, the two tiny worlds, and the gates as a file that tests read | Everything |
| `docs/` | This plan, the decisions, the numbers from laptops | Nothing, and it may name any file |

Six lines are held by a test from the first change.

1. Content never uses the engine, and never refers to what is told on top of it.
2. A stage never uses another stage.
3. The brain never touches the chip.
4. The site, and everything built on top, reaches the engine only through `act`.
5. The cook never uses the engine. Only `tools/prove` joins them.
6. Only `engine/run` joins the parts of the engine. `engine/act` starts the workers of `engine/run` and `engine/load` by their addresses, and never imports them.

The brain, the loader's swaps and the chip side live in one worker, which draws to a canvas that the page hands over. The same code can run in the page, for a browser that cannot draw from a worker.

Tools that read the world's data may be written in any language: a simulation in C++, plates of the Earth in Python. Each hands the cook plain files in an agreed form, and the cook itself reads nothing else.

The tools are TypeScript in strict mode, Biome for the style of the code, Vitest for the tests, and `yaml` to read recipes. Vite serves and builds the pages, and Playwright drives the Chrome that draws the pictures. Vercel publishes the pages from `main` ([D-0020](decisions/0020-where-the-pages-are-published.md)). Shaders are plain WGSL files, and a small step that joins them is still proposed. All sit behind the one command, so any of them can be swapped without touching the rest. The versions of the cook's tools, and of the browser that draws the pictures, are pinned.

## Milestone 0: the instruments

Before the engine, build what will tell us whether the engine is right, fast and beautiful. Changes 1 to 7 are this milestone.

| Work | Delivers | Proved by |
|---|---|---|
| Repository and checks | Strict TypeScript, and one command that runs style, types and tests. The test of the six folder lines. The scan for ids from the block and for numbers of our world. The limits as one file that code reads, made from [limits.md](limits.md). A check of the links in `docs/` | The command fails on a planted fault of each sort |
| Exact time | A date as a day number and nanoseconds, finer clocks, the calendar, and dates with a doubt | Every start and end one tick before, on and after. Day arithmetic across day 0, the first day of the block and the present instant |
| The contract, version 0 | The release, the view with its frames, things, happenings, parts, effects, descent, a journey, the directory and the header of a page, evidence with rights. The first records of both tiny worlds | Every wrong recipe in a folder of bad examples gets a plain message, with its line |
| The oracles | Slow, plain versions of what the brain and the cook decide: what exists at a date, what a view is about at a date, the pin and the eye in high precision, the picture of a view, what a click, a drag, a zoom and another date do to a view, what a journey shows between two stops, which pieces of date and scale are covered, and which tiles a view needs | They agree with cases worked by hand |
| The chip layer | The device in its worker, pools, the fixed list of passes, each with a timer, and one lit ball. The same code runs in the page | One picture on the software chip, inside the one command |
| The rig | A page that reports the chip and its limits, plays a journey, times every pass and the whole picture, and writes one file of numbers. It runs every trial in the page and in a worker. It is published at a link, which [measurements/README.md](measurements/README.md) gives | A file from each measure laptop lies in `docs/measurements` |
| Eleven trials on plain shapes | Filling pixels. Drawing many copies. Reading bricks of gas. Reading heights. Sending tiles to the chip. Building a set of shaders from cold. Reading back one pixel of identities. Unpacking in a worker. Unpacking the ground of a whole picture. Drawing while the page's thread is held for a second. A first picture from cold | Each has a number, written before any laptop ran it, that means "change the design" ([limits.md](limits.md), "The trials") |
| The look, on paper | Stills and the written rules: a globe, a town at the fixed tilt, and what lies between them ([look.md](look.md)). Any tool may make them | The owner approves them. The look of the ground is chosen ([D-0140](decisions/0140-ink-and-colour-on-the-ground.md)) |
| The look, moving | Two throwaway WebGPU pages, run through the rig: a town, and the cloud of the Sun. The town shows the look before ink and colour, and is now a load for the chip and no more | On a measure laptop the owner approves the cloud, and the way down in ink and colour. The marks for strokes are met inside the limit for one picture |
| The photographs | A list of views. Each is drawn settled on a software chip and compared with its last picture. They are drawn small at every change, and at full size on a measure laptop at the end of each part | A planted shift of one pixel is caught, and so is a planted change of one step in 8 bits |
| Hosting | A cold range, a neighbouring range and a warm repeat, from two regions, on each candidate host. What the origin was charged for. Whether each browser's own cache serves the same range again | A table of results in `docs/measurements`, and a decision note. This test waits on the owner to name the candidate hosts. It has no change of its own yet, does not hold up the exit of milestone 0, and must be done before milestone 2 |

**The moving town** is one hand-made piece of town, about 200 m square, in the final look, with light, shadow and ink. It zooms from 2 km to 50 m across, through at least three changes of level, with tiles withheld for one second. It drags the date across the birth and the end of one building, moves a low Sun across the town, and dissolves one wall into its stone. It runs twice on each laptop: enlarged from 1280 x 720, and with ink and names at the screen's own size.

**The cloud of the Sun** is drawn at rest and at speed.

The four plain trials of the first plan stay, as calibration. The limits file is written from the two films, because plain shapes say nothing about what the final look costs. If the town cannot hold the limits, the look changes at once, before more is built round it.

The rig drives itself, so it runs in any browser by opening a link. It times each pass with the browser's own timer where one is offered, and the whole picture as well, because on some chips passes overlap and their sum is not the time of a picture. Chrome rounds the timer to 0.1 ms unless a developer flag is set, so a trial does its work many times in one picture and shares the time out. [D-0019](decisions/0019-the-rig.md) says how each thing is read, and what the rig cannot tell.

The photographs prove that a picture is right, and say nothing of speed. One pinned version of headless Chrome draws WebGPU on a software chip, behind flags that Chrome labels unsafe ([D-0018](decisions/0018-the-chip-layer.md)). Each stack has last pictures of its own, and a picture has to be the same as the last one of its stack to the last bit ([D-0021](decisions/0021-the-photographs.md)). A second route is kept in reserve.

**It ends when** both laptops have reported, the owner has approved the stills and the two films, the limits file is written from the numbers, and the one command is green.

## Milestone 1: one thread through everything

Build all of the engine in its plainest form, on a tiny world that crosses every stage. The joins are the largest risk, so they are proved before any stage is made rich. Decision note [D-0011](decisions/0011-milestone-1-in-three.md) gives the reasons for its three parts.

The tiny world holds our part of the universe with a labelled diagram at each end of the ruler, one galaxy as a mark, and the Solar System from cloud to planets with one modelled collision. On the Earth it holds one coast at two dates, one tile of a town at two dates with things that appear, change and vanish between them, and one place with no data of its own. Below that it holds water, and one stone followed down to the last diagram.

Its data may be made up, and is marked so, because the tiny world tests the engine and not the facts. The collision can be the Earth-Moon collision already built, brought in as content through its recipe, with none of the old code (assumed: question 15).

A second tiny world stands beside it from the first cooked page. It differs in structure and not only in names: two suns, another radius and length of day, a main body with no water and no life, a body with rings, a ruler with other ends, another epoch, a town on a pole, a happening one tick long, one that splits a thing and one that merges two, and names in other scripts. It must pass the same tests with no change in the engine. Somebody who does not build the engine should write it.

By the end of milestone 1 the two tiny worlds hold one of every row of the design's three tables: kinds against stages, crossings in scale, and crossings in time.

### Part 1a: one join

Changes 8 to 13 are this part.

| Work | Delivers | Proved by |
|---|---|---|
| The cook, plain | A map on a globe cut into tiles, levels and pages, for both worlds. Each child reduced to the outside that its parent holds. The directory and the indexes. The proof that date and scale are covered | A planted hole, one tick long and one step of zoom wide, is found. The same inputs give the same names twice |
| The brain | The chosen thing and its pin at any date. The tree by date. Places in 64-bit numbers, measured from the eye. The frames and their conversion. The level and the tiles for a view, and the level in time for its pace. How far a crossing has gone. What is let into the fixed room. One plan for each picture | 10,000 random changes of date, choice and width, against the oracles. Nothing is lost and nothing is swapped |
| The loader | Pages fetched by name and checked by hash. The fixed room, as a table of slots. Whole swaps. Faults that can be switched on. The rule against waiting, as a check in the one command | A dead line, a wrong or cut-short answer, a late answer and a lost device leave no hole and nothing from another age |
| The actions and a plain page | Open a view, zoom, turn, choose, set the date and the pace. The notices of the view, of what is settled, and of the state of what is chosen | The page uses nothing but `act`. A slow listener delays no picture |
| The Surface stage, far levels | Tiles of a globe at two dates, with a first look | The photographs |
| The System stage and the first crossings | Balls on tracks. A mark that grows into the globe and back, with the change of frame. One crossing in time | `tools/prove` draws both sides and compares them against the pass mark |

**It ends when** every gate that [gates.md](gates.md) lists for part 1a passes, on both tiny worlds. Gate 16 passes on both laptops, on plain content and on synthetic content at the full proposed weight.

### Part 1b: down

| Work | Delivers | Proved by |
|---|---|---|
| The turn to the tilt, and one near tile | Heights, cover and props, inked by bands. The heading of a region, and the rule near a pole, where the town of the second tiny world stands | The strokes hold still through a change of band (gate 20). Photographs at two hours of one day show the shadows turned with the light. Photographs of the edge of the tile, at each width from its first to its last, show no square round it |
| Typical ground | One place with no data of its own, filled by rule and marked. What is under a pixel is told, with its source or its mark | A sweep from a system down, once settled, finds no empty picture and no tile stretched beyond four times its size (gate 3). 1,000 random pixels each have a source or a mark (gate 17) |
| The recipe of a material | A record of its own: its outside in bands of width, the samples under it, and what it is at each date, such as water that freezes | A material that no recipe describes is refused. One lake is water at one date and ice at another |
| A first swarm | Many small things of one kind on typical ground, placed by rule. Recipes can use the kind from then on | Ten times as many things ask the chip for no more draws |
| Water and one stone | The Specimen stage. The crossings from the ground into a sample, between samples, and into the last diagrams | Every doubling from a system down has a picture, going in and coming out. Both sides of each new crossing match (gate 4) |
| The way back out | The place that was kept | From orbit into the stone, a change of date, and out again arrives at the same spot on the same wall |
| One decision | Whether the three stages that turn freely are one program | A decision note |
| Two journeys for the rig | "A globe to a town" and "The ground into a specimen", with synthetic content at the full proposed weight | Both laptops play them (gate 16) |

**It ends when** every gate that [gates.md](gates.md) lists for part 1b passes, and both laptops have reported. Every doubling from the system down to the last diagram then has a picture, going in and coming out, and late tiles leave no hole.

### Part 1c: time, and the rest

| Work | Delivers | Proved by |
|---|---|---|
| Lives | Entries in bands by the length of their lives. A made-up town of 100,000 lives | Dragging the date through its busiest century fetches only the short bands (gate 15) |
| The prepared happening and the looks for speed | The collision, read at the level in time that suits the pace. Rings, one hour of the day and marks at speed | Gates 12 and 18, with the four fixtures and the flash meter. Gate 5 with the flash of the collision, while the pages of the planet are withheld |
| Effects | One recipe that acts on the ground or the disc of another: a crater in a map, and a gap in a disc | Adding a happening and taking it out change exactly the pages that the cook predicts (gate 14) |
| The library chooses | Pieces that say where they suit: climate, way of building, use, material and years. Layers of the ground that say what goes for a place at a date. One rule that draws from what suits, and keeps typical things off roads and out of the water ([D-0029](decisions/0029-the-laws-are-authored-once.md)) | A town of another climate and age, which no recipe was written for, gets pieces that suit. An old house keeps its face while the town round it is built anew. Pieces in another order give the same houses |
| A set of data | Rows with a time and a source, and a place where there is one, shown when a view asks for them | Two sets from two sources lie on one globe, and each row tells its own source |
| The records that are still missing | Templates. What was corrected, removed or withdrawn. A place that changes by date. [contract-gaps.md](contract-gaps.md) lists them, with all else that the contract lacks | Each stands in a tiny world, and each has a wrong recipe in the folder of bad examples |
| Deep space and the top of the ruler | Marks, a swarm of stars and one cloud, up to the diagram at the top. The body with rings, in the second tiny world. The remaining crossings in scale, and the remaining crossings in time | Gate 4 for every row of both tables. A sweep of the whole ruler finds a picture at every doubling, going in and coming out (gate 3) |
| The notices and actions in full | A journey, layers, marks, the questions, and the notices that the design lists. At most 40 names, drawn by the page | Gates 10 and 11 in full, and gate 13 in plain form |
| Two more journeys for the rig | "A disc of gas to an impact" and "A town through its history", with synthetic content at the full proposed weight | Both laptops play all four (gate 16) |
| The bench | One asset alone at its place and date, swept through width, date and pace, with what it costs | Every asset of both tiny worlds opens in it |
| A small stranger's test | An agent that has not read the engine adds a happening, a building and a set of data to a tiny world | Nothing under `engine/` changes |

**It ends when** every gate that [gates.md](gates.md) lists for part 1c passes, and five things hold on both measure laptops.

1. For 1,000 random settled views, three routes to each give equal plans: travel and then set the date, set the date and then travel, and open the link.
2. The Solar System runs through named stretches of its life with every page of the Earth withheld. At a million years a second it shows rings and a mark for the collision, inside the limits. The whole life at that pace would take 76 minutes, so the stretches are named.
3. Nothing is lost when the zoom, the date and a late tile all change together.
4. The numbers are inside the limits file, with synthetic content at the full proposed weight. Nothing has given way but what [limits.md](limits.md) names under "What gives way, and in what order". A laptop that cannot hold the last of those steps means the design changes.
5. The second world passes the same tests with no change in the engine, and so does the first with its collision taken out.

The crossings in time are filmed, the small stranger's test has passed, and every gap in [contract-gaps.md](contract-gaps.md) is closed, or put off by a decision note that says why it can wait. The contract is then frozen at version 1.

## Milestones 2 to 6: one stage made rich at a time

After the thread holds, each milestone makes one part of it rich, opens the recipes for the kinds and templates it uses, and ends on a test. A kind or a template is opened when its recipe is complete, written up, and tried by somebody who did not build it.

The things named in these milestones are first contents, chosen to prove a stage. None of them is known to the engine, and any of them can be swapped for another.

| Milestone | Made rich | Recipes opened | It ends when |
|---|---|---|---|
| 2. The Earth from orbit | The far levels of the Surface stage. Histories laid over each other: land carried on its plates, ice that grows, borders that jump. Where animals lived, dinosaurs among them, and the first civilisations. The line of time in full. Names, by the system that a note has chosen. Prove the core with a Spotlight cue in Pages, a View of evolution and a Story. Audio can follow | A map on a globe. A set of data. The templates for a coast and a route | Any date since the birth of the Earth opens directly and runs inside the limits, with the site on top. Two unrelated sets show together, each with its source and its rights. The Spotlight cue, the lens and the Story needed no change in the engine |
| 3. Up and out | The System and Deep space stages. Two happenings made to the full standard: the cloud of the Sun, and the birth of the Moon. The labelled diagrams at the top of the ruler. The look at speed for bodies, swarms, clouds and prepared happenings. A black hole, with its bending of light | A body, a swarm, a cloud, lines, a clip. The template for an impact | A person goes out to the whole ruler and back at any date, and no crossing fails its pass mark. The owner calls both happenings stunning, at rest and at speed |
| 4. Down to a street | The near levels: heights, cover, props, bands drawn as a map-maker draws them, and shadows. One town through its years, with buildings that come and go, and a neighbouring town that vanishes | Ground. A prop. The templates for a river, a road and a building | The town is watched as it grows, within the room, on both laptops. Dragging the date through its busiest century fetches only the short bands. Inked lines hold still through a change of band. The owner finds that each band of the town reads well at its own width |
| 5. Everywhere | The library of specimens, for living kinds and for materials, down to the rungs they share. Typical ground for every kind of cover and age. A change of state at the scale of a specimen: ice that melts | A specimen | The check of "always" passes for the whole block, and nothing in it is "not made yet" |
| 6. Open to all | The guide to recipes and templates, the bench for everybody, the recorder of stories, every message in plain words, the path of a review, a sealed frame for a stranger's program | Everything, written up | A stranger adds one subject from each template and one bare part of each kind, among them a river, a happening of their own choosing, a correction to a source, and two unrelated sets of data. A stranger also makes a story with music, words and pictures, and it plays. Nothing under `engine/` changes |

From milestone 2 the plan records, for every asset, the hours it took, its bytes, and the pages that one edit renames. Each of the three has a limit by the end of that milestone, because the real size and time of a cook first show there.

After milestone 6 the work is breadth: New York through its years, more bodies, more specimens, more sets of data. If a stranger needs something that no kind gives, a new kind is added by a written decision, with its tests.

## The author's side

The engine is finished when the people who fill it never have to learn it. Five kinds of people add to Omnia, and the plan gives each a line they do not cross.

| Who | Brings | Never thinks about |
|---|---|---|
| Somebody with data | Rows with a time and a source, a place where there is one, the rights, and a recipe for the set | Tiles, the index, how it is drawn |
| Somebody who knows a subject | What they know of a river, a building or an impact, through its template: where and when, how sure, the sources and the rights | Which kinds it becomes |
| Somebody who makes an asset | A model, the numbers that vary, phases with their dates, what each part is made of, and a recipe | The tilt, levels, loading, light, shadows, the look, crossings |
| Somebody who builds on top | A subject and its links, a sourced View or a Story with stops, explanations and optional audio with the rights to use it | How the engine knows what is on screen, moves the view or loads ahead |
| The builders of the engine | A new kind, a new template or a new look, with its tests | Nothing is hidden from them |

A look is written by the builders. A stranger brings numbers and patterns for a look that exists, and no shader code, until looks are opened through review (assumed: question 13).

Four commands are the whole of what an author uses.

| Command | Does |
|---|---|
| `check` | Reads a recipe and says what is wrong, in plain words, with the line |
| `preview` | Shows the asset on the bench, at its place and date, swept through width, date and pace, with what it costs. On a machine with no graphics chip it returns stills from the software chip, slowly |
| `cook` | Builds only what changed. A partial cook gives exactly what a clean cook gives |
| `prove` | Runs the laws: cover of date and scale, both sides of each crossing, and the limits as counts of bytes, tiles and steps |

Every cook makes a new release. A link names its release, and the site opens it in the newest one (assumed: question 6).

## How the work is done

The engine will be written mostly by agents, so the rules are few and are checked by machine wherever that is possible. [AGENTS.md](../AGENTS.md) holds the rules an agent follows in a session.

- **One folder, one small change.** An agent changes one part, behind its interface and its oracle.
- **A change says what it proves.** It carries its tests, the photographs it altered and why, and a decision note if it touches the contract, a limit or a gate.
- **The limits are one file.** Milliseconds for each pass, bytes for each room, bytes a second on the line. The brain lets work in by it, and the rig fails by it.
- **The frame never waits.** A rule in the checks forbids waiting on the network, on a shader or on the chip anywhere on the path of a picture. The check is called `waits`, and it reads all the code under `engine/`. A run with data and shaders made slow backs the rule, because reading code cannot find every wait.
- **Every fault found becomes a view on the list.** The plan of the picture that went wrong is saved and drawn again in a test.

The agents' machines have no graphics chip, so each kind of proof has a place where it runs.

| Proof | Runs on | When |
|---|---|---|
| Decisions agree with the oracles | Any machine | Every change |
| Pictures are right | Headless Chrome on a software chip, drawn small | Every change |
| Pictures are right on a real chip | The two measure laptops, through the rig | The end of each part |
| Speed and smoothness | The two measure laptops, through the rig | Any change that claims speed, and the end of each part |
| Beauty | The owner, looking at the chosen views on a measure laptop | The end of each milestone |

The owner comes in at four points: naming the Windows laptop, running the rig on both laptops, judging the look, and answering the questions in [open-questions.md](open-questions.md). [measurements/README.md](measurements/README.md) gives the steps for running the rig.

## Still to settle within milestones 0 and 1

The reviews raised these besides the ten blocking fixes. None stops the first change. Each is settled by a decision note before the part it touches is built, and [review/](review/README.md) holds the detail.

| Matter | Where the design stands | Settled before |
|---|---|---|
| A layer that grows, at the size of a real world | The cook adds keys between those of the recipe. By the sums, a real history of ice would take more than a million pages, and too long to work out ([D-0023](decisions/0023-pages-and-grids-of-distances.md)) | Milestone 2 |
| Pages that hold every date | The lists of tiles and the outlines of a map are cut by date ([D-0154](decisions/0154-the-lists-of-tiles-are-cut-by-date.md), [D-0150](decisions/0150-outlines-are-cut-by-dates.md)). So is the coarse look of a map with a long history ([D-0155](decisions/0155-the-coarse-look-on-earlier-dates.md)). The page of all the children of a thing holds the outside of each, and still grows with their count (D-0023, [D-0032](decisions/0032-the-directory-cover-and-the-record.md)) | The exit of milestone 1, with version 1 of the contract |
| The border of a tile | A grid of distances is 264 pixels across with its border, and the chip copies rows of 256 with less work (D-0023, [D-0063](decisions/0063-pixels-go-through-open-buffers.md)) | The exit of milestone 1, with version 1 of the contract |
| What a new release writes again | Every release writes its whole directory anew, even where nothing has changed (D-0032) | The exit of milestone 1, with version 1 of the contract |
| Names on the picture | The page draws at most 40 in milestone 1 | Milestone 2 |
| The line of time | Sketched in the design | Milestone 2 |
| Each limit, and how it is measured | [limits.md](limits.md) has a column for each laptop and says how each row is measured | The exit of milestone 0 |
| The size of a cook, and where it runs | Unknown. One estimate puts a single layer of the whole Earth, at one date, at 0.2 TB at 38 m to a pixel | Milestone 2 |
| The proof of cover, at the size of a city | Each page is proved alone, and a parent checks that its children's proofs fit together | Milestone 4 |
| A release, rights and doubt | A release names its data, its engine and its look. Every recipe states its rights. Doubt reaches the picture as a mark | Part 1c |
| Looks as shaders | Each new look is new code for the chip. Cap them, build them ahead of need, and keep a plain look for each kind that is always ready | Part 1b |
| The heading of a region, and the rule near a pole | One heading for each region, written in its recipe (assumed: question 12). A piece of ground holds one now, and it counts from the north of its middle, near a pole too (D-0100) | Part 1b |
| Water near a coast | No kind covers it yet | Part 1b |
| The broad colour of a town | The tiles of a town are made from its houses, and those round them from another source. In an earlier trial the town then showed as a square of another colour. Proposed: the coarse level owns the broad colour, and a finer one adds only what is finer | Part 1b |
| Bodies with no ground | A black hole is a body with a look of its own | Milestone 3 |
| Things that walk | No kind covers them yet | Milestone 4 |
| Access | A keyboard for every action, reduced motion, a rule for a hidden tab, a spoken account of the picture | Milestone 2 |
| A visitor without WebGPU | A plain page that says so | Milestone 2 |

## Risks, and what retires each

Eleven things could sink the engine. Each has a test early in the plan, and an answer if the test fails.

| Risk | Retired by | If the test fails |
|---|---|---|
| The joins show | The exit of part 1a, then of 1b and 1c | A wider overlap, a plainer shared outside, fewer sorts of crossing |
| The look costs more than the limit | The moving town of milestone 0 | The look changes at once, and with it whatever is built round it by then |
| It is too slow on the measure laptops | The trials and the films of milestone 0, then the numbers of each part of milestone 1 | Fewer pixels inside, fewer steps in clouds, and 30 a second as a named mode. The limits file changes by written decision |
| Inked lines crawl or pop when a band changes | The moving town of milestone 0, the town tile of part 1b, then the town of milestone 4 | Fewer bands, plainer strokes, or a look that changes less with scale |
| A good asset costs too much to make | The bench shows cost. Hours, bytes, and the pages that one edit renames are written down for every asset from milestone 2 | Fewer and better templates, with more reuse |
| One browser behaves differently | The rig runs in Chrome, Edge, Safari and Firefox from milestone 0, with only the core of WebGPU | That browser reports and does not block, and gets the plain page until it is put right |
| The core cannot carry what sits on top | The Spotlight, the lens and the story of milestone 2, built with the notices and the actions alone | The missing notice or action is added to the contract by a written decision |
| The engine quietly leans on its first contents | The scans, and the second, made-up world from the first cooked page | What it leaned on is moved into a recipe or the release before the part ends |
| Change near the human scale swamps the loader | The made-up town of part 1c, then the town of milestone 4 | Shorter bands, and smaller pages |
| A real cook is too large or too slow | The limits for hours and bytes written in milestone 2 | Coarser far levels, fewer keys in time, and near levels only where a place has that much to show |
| Proving pictures on a software chip stops working | The one command, at every change | The pinned browser build, and the second route kept in reserve |

WebGPU is on by default in Chrome and Edge on Windows and macOS, in Safari from macOS 26, and in Firefox on Windows and on Macs with Apple silicon. Chrome on Windows with an ARM chip keeps it behind a flag, so the Windows measure laptop has an Intel or AMD chip. Linux is covered only in part, so it is not a measure platform yet.

One risk is not technical. A plan like this tempts its builders to make the engine richer before the thread holds. Milestone 1 is plain on purpose.

## The first fourteen changes

Each is one small change, and each leaves the one command green. [changes/](changes/README.md) has one page for each, with what to build, its tests and when it is done.

1. The repository, the one command, the test of the six folder lines, the two scans, and the limits and gates as files that code reads.
2. Exact time.
3. The contract at version 0, the oracles, and the first records of both tiny worlds.
4. The chip layer in its worker, and one lit ball on the software chip.
5. The rig, with its trials, published at a link.
6. The moving town and the cloud of the Sun. The limits file, from the laptops' numbers.
7. The photographs, joined to the one command.
8. The cook: a map on a globe for both worlds, the directory, and the proof of cover.
9. The brain: the frames, the tiles and the level in time for a view, and the plan.
10. The loader: the fixed room, whole swaps, and faults that can be switched on.
11. The actions, the first notices, and a plain page.
12. The Surface stage at its far levels, with a first look: a globe at two dates.
13. The System stage and the first crossings, in scale and in time. The exit of part 1a.
14. Depth in space, the glide and flights. It comes after change 9 and before change 13.

Changes 1 to 7 are milestone 0. After all fourteen, a person can choose the Earth from the Solar System, zoom in, and move the date, in both tiny worlds.

## Sources

| Source | Used for |
|---|---|
| [design.md](design.md) | The architecture that this plan builds |
| The second design, `Engine.md` and `Tests.md`, 27 December 2026 | The nine gates and the proposed limits, copied into [gates.md](gates.md) and [limits.md](limits.md) |
| The Astra research report *Render a block universe on demand*, 27 December 2026 | The proposed limits for the line and for a cold start |
| Three independent reviews, 27 December 2026, in [review/](review/README.md) | The split of milestone 1, the corrected folder lines, the moving town, the added trials, and the order of the first changes |
| [WebGPU is now supported in major browsers](https://web.dev/blog/webgpu-supported-major-browsers), web.dev, 25 November 2025 | Which browsers and systems draw WebGPU |
| [WebGPU developer features](https://developer.chrome.com/docs/web-platform/webgpu/developer-features), Chrome for Developers, updated 3 June 2025 | The rounding of the timer in Chrome to 0.1 ms, and the flag that lifts it |
| [Supercharge Web AI model testing](https://developer.chrome.com/blog/supercharge-web-ai-testing), Chrome for Developers | Headless Chrome and the graphics chip |
| [Enable WebGPU render test](https://chromium.googlesource.com/external/github.com/emscripten-core/emscripten/+/refs/heads/webgpu_testing%5E%21/), a commit in emscripten | The flags that put WebGPU on a software chip |

[sources.md](sources.md) lists every source, with the platform notes that the reviewers read on 27 December 2026.
