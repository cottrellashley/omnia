# Review of the Omnia engine design and build plan

> **A record.** This is one of three independent reviews made on 27 December 2026, of the design and the build plan as they then stood. Its ten blocking fixes have been applied. See [README.md](README.md) first. The file names it uses are those of the review pack, which is not in this repository.

Independent review, 27 December 2026. "The design" is `01-design.md`, "the plan" is `02-build-plan.md`. `Engine.md` and `Tests.md` are the second design. Section 9 says what was read, what was checked and how.

## 1. Verdict

**Start after the blocking fixes.**

The architecture is right, and two designs made separately reached it. What is not ready is what everything else will stand on: the contract, the way a page of data is found and made, and the shape of milestones 0 and 1. Six of the seven blocking fixes are decisions on paper. The seventh is one throwaway trial on the two laptops. The rig and the exact-time change can start today. The folder test, the rest of the contract and the cook should wait.

### What is sound, and why

- **One fixed tilt, parallel, one scale near the ground.** At 45° the Earth fills a 16:9 picture whenever the short side is under about 1,830 km, so there is no horizon there. It removes the hardest problems of a general engine.
- **Choosing kept apart from zooming, and the ruler fixed at both ends.** The chosen thing survives a change of width or date.
- **A parent holds the outside of its children at every date.** This is what lets time run at any scale without opening the insides. Withholding every page of the Earth is a strong test, and it can be built.
- **Places in nested frames, in 64-bit numbers.** At the Earth's radius the step is about 1 nanometre. In a frame as wide as a galaxy it is about 131 km, which is enough for a mark.
- **Exact time before any blending, and years on every entry.** The old trial showed the second working with 463,259 things.
- **The check that cuts date and scale at every start and end.** Photographs would miss what it finds.
- **Decisions tested without a chip, pictures tested on a software chip.** I ran this here and it works (section 9).
- **One format for stories, tests and measuring journeys.** This is a real simplification.
- **Shadows from coarser levels already in memory.** Each parent level reaches twice as far, so the reach grows with distance, as it must.

## 2. The five findings that matter most

1. **The look and its cost never meet until the engine is built round them (A1).** The owner approves stills that no laptop has drawn, and the limits come from plain shapes. The last trial made this mistake and said so.
2. **The contract knows ways of drawing, and has no record for a thing (A2).** Someone adding a river must know that a river is four kinds. That is the knowledge the engine exists to hide.
3. **A view is not five things, and its two angles have no frame (A3).** The first test of the design cannot be written until this is settled.
4. **The path of the data has two holes (A4, A5).** Nothing says how a page is found, and the cook has to draw while the folder lines forbid it.
5. **Milestone 1 is the whole engine with one exit at the end (A7).** The design calls it small.

One more should not be missed: **as written, the rule for fast time would flash the whole screen at the rates most likely to cause seizures (B1).**

## 3. A. Blocking

### A1. The look and its cost never meet before the engine is built round them

**Where.** Plan, milestone 0: "Four first trials on plain shapes". "The stills are a target and not code, so any tool may make them". "The limits file is written from their numbers".

**Problem.**
- The owner may approve a picture that cannot be drawn in 13.5 ms. The limits will describe something else. The old trial's handover says: "I compared engines on plain boxes, which says nothing about what the final look costs", and advises "Finish one picture first".
- A still cannot show a zoom, and a zoom is the main movement. Lines of constant width on a growing thing must keep being added, dropped or redrawn. A [survey of the field](https://diglib.eg.org/items/c51f5dae-84cc-4ca5-b386-ef769fdaf818/full) (Bénard, Bousseau, Thollot, 2011) treats a drawn style and steady motion as goals that conflict. The plan first tests lines through a change of level in milestone 4.
- 1280 × 720 on a 2560 × 1600 screen is enlarged at least twice. Ink and names show that first.

**Fix.** Add to milestone 0, before the limits file is written:

> **The moving town.** One hand-made piece of town, about 200 m square, drawn by a throwaway WebGPU page in the final look, with light, shadow and ink. It runs on both measure laptops at 1280 × 720, on their own screens. It zooms from 2 km to 50 m across, through at least three changes of level, at noon and at a low Sun. The owner approves it moving. Its times and bytes set the limits file.

The sky and the globe can stay stills. If the town cannot hold the limits, change the look now, while that is cheap.

### A2. The contract has ten ways of drawing, and no record for a thing or a happening

**Where.** Plan, goal 1: "They fill in a recipe for one of ten kinds". Design, "The ten kinds of asset": "A river uses four of these… Whoever adds the river gives its course, its width and its flow at each date, and nothing about the engine."

**Problem.** Both cannot be true. Three gaps follow, and Annex 2 shows them on eight examples.
- **Nothing turns one river into four parts.** `content/` is "Data and no code", so there is no place for the step that would.
- **A happening is not a kind.** A great extinction has no picture of its own, no single place and a long duration. Yet the rank, the line of time and the notice "Passed" all need it as a record.
- **Nothing says who wins on shared ground.** A crater and a forest, a river and a road, or two strangers' versions of one temple will meet. The trial had a rule, "What is made up gives way to what is known". The design has dropped it.

**Fix.** Start the contract from the eight records in `Engine.md` section 6, and give authors three:

| Record | Holds |
|---|---|
| Thing | Id, names by date, life, place and the frame that carries it, parent, relations, what it is made of, source, rights, how sure, rank |
| Happening | Id, a moment or a span, where (a thing, a place, or everywhere), rank, source, what shows it, what it changes |
| Part | One of the kinds, with its data |

Add **makers**: small pure programs that turn the facts of a thing into parts. They run only in the cook, carry a version, and are reviewed like a kind. Keep them in `kit/makers`, so content stays data. River, building, road, coast, crater and route come first. An author then writes something like this (dates invented):

```yaml
thing: rome/example-hall
made_with: building@1
life: { from: "-0050 ± 5y", to: "0500 ± 50y" }
at: { lat: 41.89, lon: 12.48, carried_by: eurasia }
phases:
  - { from: "-0050", shape: first.glb,  parts: { walls: tufa,   roof: tile } }
  - { from: "0012",  shape: second.glb, parts: { walls: marble, roof: tile } }
  - { from: "0476",  state: ruin }
source: [...]
rights: CC-BY-4.0
```

Add one rule for shared ground: known beats made-up, a recipe may name what it replaces, and a tie between two known claims stops the cook and names both. Change the stranger's test to "a river, a building, a happening and a set of data, each as one recipe".

### A3. A view is not five things, and its two angles have no frame

**Where.** Design, "How a person moves": "So a view is five things… The picture follows from the view and from nothing else". Change 3 of the plan builds this.

**Problem.**
- **The picture depends on more.** The pace makes averages. The lens adds layers. A mark is "a ring of light in the picture". Specimens "move on a beat", which is not the date. The size and quality of the picture count too, and so does whether everything has arrived. The design's own notice "The view" already lists the pace and the lens.
- **Nobody says what the two angles are measured against.** Near the ground the ground must hold still while the Earth turns. At the equator it moves at 465 m/s, and would cross a 54 m view in 0.12 s of world time. Among the planets the stars must hold still, or the whole Solar System swings round once a day. No rule that is smooth in both width and date can join "one turn a day" to "no turn". Some width at some moment must jump, so the angles have to be converted at a stated width.
- **Speed makes it worse.** Seen against the stars at a million years a second, the spinning Earth averages to plain bands and its continents vanish.
- **Sliding away is undefined.** If a person chooses a house and slides 5 km along the ground, is the house still chosen? Where does zooming out and back in lead?

**Why it matters.** Route one of the three-routes test arrives over whichever side of the Earth faces the eye. Route two stays over one place. They can only be compared once the frame is part of the view.

**Fix.** Replace the sentence with:

> A view is: the release; what is chosen; what the pin follows (a body, a place, or a traced piece of matter); two angles and the frame they are measured in (the stars or the ground); the width, along the short side of the picture at the pin; the date; the pace; the layers; the marks; the beat; and the size and quality of the picture. A settled picture follows from the view alone. A live one may be coarser.

Add three rules:
1. A body drawn larger than a set number of pixels is shown with its ground held still, and only its light moves or is averaged. Smaller than that, the stars hold still. The angles are converted at that width, and the turning eases over about a second.
2. Where an angle is locked, at the tilt or at the edge of a specimen, the free angle counts for less and less toward the join, by width alone. Going out is then the same as coming in.
3. Sliding a chosen thing out of the picture on the ground lets it go. The body is then chosen and the place is the pin.

### A4. Pages cannot be found by the rules given: the directory is missing

**Where.** Design: "Finding is arithmetic on the names of tiles. Nothing is searched". "A page is named by what it holds". "Pages are cut where things change, and not by the calendar".

**Problem.** These cannot all hold. A name made from content cannot be worked out from a place. An uneven cut cannot be worked out from a date. Something must map a tile, a layer and a date to a page, and no document gives it: not the contract ("the header of a page"), the cook or the loader. It is not small. At 48 bytes a row it is 48 MB for each million pages, so it must itself come in pages. Each hop costs a round trip, which `Tests.md` puts at 60 ms. The index of time, the list of names and the map of where the zoom slows are in the same position: used, and made by nobody.

Promise 14 is then false as worded. Adding a thing also changes the directory, the indexes, the tiles it touches, and their coarser levels in place and in time.

**Fix.** Add to the design and to the contract:

> Each release has a small root. Under it lie directory pages. One covers a tile and three levels below it, and lists for each layer the dates where pages are cut, with the name and size of each page. A parent's mark of a child carries the address of the child's first page. From any link, at most two requests follow one another: a directory page, then content.

The brain finds the tile by arithmetic and the date by a short search in a list. Reword promise 14: "its own pages, the tiles it touches with their coarser levels, and the directory and index pages over them, and nothing else".

### A5. The cook has to draw, and the folder lines forbid it

**Where.** Design, "Crossings": the cook "draws both and compares them". "Fast time": "an average of the finished look". "Stories": the cook "plays every story against the limits". Plan, "The repository": `cook/` may use `contract`. `engine/stages` and `engine/shared` may use `gpu` and `contract`.

**Problem.** Change 1 turns these lines into a test. As written the cook cannot reach the stages, the look or the brain. Only `tests/` may use `kit/`, although the stages need its shaders and the cook needs its looks. The way left open is a second renderer inside the cook, which must then agree with the first for ever. A cook without a real chip also cannot know that a leg "cannot be drawn smoothly". It can only count tiles and bytes.

**Fix.**
- Add `engine/draw`: a plan goes in, a picture comes out. The site, the cook and the tests all use it.
- Let `cook` use `contract`, `kit`, `engine/brain` and `engine/draw`. Let `engine/stages` and `engine/shared` use `kit`. Name the part that joins the engine together.
- Make pages that come from drawing only on one pinned software chip. Other chips may round differently, and that would change the names of pages.
- Say which crossings are drawn at each change (those touched) and which each night (all). At the 1.4 s a picture measured here, 10,000 pictures take about 4 hours on two cores.
- Reword the story check: "a leg that asks for more bytes or tiles than the limits allow stops the build".

### A6. Nobody says which thread owns the chip, and promise 11 allows one answer

**Where.** Design: "The brain, in a worker", and promise 11, "A listener that stalls for a second delays no picture". No thread is named for the stages. The superseded notes put drawing on "The page at first".

**Problem.** The Spotlight and the reading pages run on the page's thread. If the chip is driven from there, their stalls stop the picture. I blocked the page for one second in Chrome 159:

| The chip is driven from | Longest gap between pictures |
|---|---:|
| The page | 1,013 ms |
| A worker, with an OffscreenCanvas | 18 ms |

A chip device and its buffers cannot be passed between threads (Chrome refuses with a `DataCloneError`). Moving later means reworking the loader, the pools and the passes.

**Fix.** A decision note before the chip layer: "The brain, the loader's swaps and the chip live in one worker that draws to an OffscreenCanvas. Unpacking runs in other workers. The page holds `act`, the names and everything built on top." All four browsers [list this](https://caniuse.com/mdn-api_offscreencanvas_getcontext_webgpu_context), Firefox as partial (read 27 December 2026).

### A7. Milestone 1 is the whole engine, with one exit at the end

**Where.** Design: "Phase 1 is small and decides the most. A wrong idea about the joins costs days there". Plan: "Build all of the engine in its plainest form".

**Problem.** It holds eight parts, a plain form of every kind, all four stages, two worlds, levels in time, faults, the bench, and a stone followed to the Planck length. All five exit conditions fall at the end. A wrong idea there costs months.

**Fix.** Split it, each part ending on both laptops, and none starting before the last has passed:

| Part | Holds | Ends when |
|---|---|---|
| 1a. One join | A mark in the Solar System that grows into a globe at two dates. Two worlds from the first cooked page | Three routes give one settled picture. The parent stands alone. The crossing passes its marks with the date running |
| 1b. Down | The turn to the tilt, one near tile, water, one stone to the last diagram, and back out | Every doubling has a picture, in and out. Late tiles leave no hole |
| 1c. Time | Things that come and go, the clip, looks for speed, notices, faults | The other exits of today's milestone 1 |

The first ten changes then become:
1. The repository, the one command, the corrected folder lines, the scan for ids.
2. Exact time.
3. The view, frames, the directory, and thing, happening and part. Their oracles.
4. The rig, with a fifth trial on arrivals (B6).
5. The moving town. The limits file.
6. The chip layer in its worker, one lit ball, and the photographs.
7. The cook: a map on a globe, for both worlds, with the proof of cover.
8. The brain: the tiles for a view.
9. The loader, with its faults, and the far Surface stage.
10. The System stage and the first crossing, both ways.

Today's list puts the brain and the loader in one "small change", never mentions the look, and brings in the second world only later.

## 4. B. To fix within milestones 0 and 1

### B1. Day and night at speed will flash the whole screen

**Where.** Design, fast time: motion "keeps its strength up to 18 cycles a second on the screen and is gone above 30".

Over a town at ten days a second, the whole picture goes light and dark ten times a second at full strength. [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) (updated 17 September 2025) sets the line at three flashes in a second over a large area. The [Epilepsy Society](https://epilepsysociety.org.uk/node/3176) (April 2025) gives 3 to 30 a second as the common trigger range, and 16 to 25 as the worst.

**Fix.** Keep 18 and 30 for small moving things. A change of brightness over a large part of the picture starts to fade at 2 a second and is gone by 3. Run a flash meter over every filmed journey, the impact included.

### B2. The promise about speed cannot be kept, and the owner asked for less

**Where.** Promise 12: "Each picture matches a slow average of its span and costs no more than a picture at rest". Design: an average "of the finished look", which is also "prepared as levels in time".

- In the System and Deep space stages a person can turn the view. The finished look differs from each side, so it cannot be averaged beforehand. What the cook can store is averages of glow and of cover, taken apart, which the design itself calls wrong.
- Astra says so in chapter 05: a time hierarchy of averages "cannot solve general visibility".
- Moving smoothly between two levels in time reads four keys, against one or two at rest. The cost does rise.
- The owner asked for "a sort of blur-ish thing until we catch up".

**Fix.** Where the rhythm is known (spins and orbits), draw the true ring or even light. On the ground at the fixed tilt, use prepared averages. Everywhere else use the recipe's look for speed, or a softened coarse key. Promise 12 becomes: "nothing flickers or runs backwards, the light stays within 5% of the slow average, and the cost stays inside the limits".

### B3. Continents and coasts will dissolve instead of moving

**Where.** "Map on a globe… blends between dates". "Land, sea, ice, plates… Keys far apart in time, blended between".

A plate moving 5 cm a year goes 250 km in 5 million years. That is 14 pixels with the whole globe in view, and about 90 at 2,000 km across. Blending two such maps shows a double coast fading from one to the other. This is one of the owner's central pictures.

**Fix.** Land is carried and not blended. A plate is a frame with dated turns, and places name what carries them. Coasts and ice are stored as distance to the edge, or as height against sea level, so the edge moves when blended. Borders switch at their date. The view says whether a pin follows the plate or the globe. The frame belongs in the contract now, although milestone 2 is the first to need it.

### B4. The square round New York will come back

**Where.** Design, "Crossings": "The cook makes the outside by reducing the inside wherever it can."

Most of the Earth will never have fine data. Where one town does, its reduced tiles sit among tiles made from another source, and a patch shows. The trial failed in exactly this way ("The colours from afar come from a satellite picture and the ones from near by from my own rules, and the two never matched").

**Fix.** The coarse level owns the broad colour. Finer levels add only what is finer, and that averages to nothing. Shapes are still reduced upward. Photograph the edge of the first town at every width from 1 to 1,000 km.

### B5. The long middle has no design

**Where.** "Tiles end, and detail does not… the picture is carried by the thing's own model and by the outside of its material".

From 54 m across to a specimen 1 cm wide is 12 doublings. For grass, sand, paving or water there is no "own model". For bodies without tiles it is far worse. The molten Earth, the Sun, a gas giant and a cloud have roughly 5 to 14 powers of ten between the last prepared picture and the first sample. The plan's thread follows only a stone, the easy case. The owner expects to watch the young Earth from close by.

**Fix.** Say what widths a material's outside must cover, for example as three nested patterns, each about 16 times finer. Ask each body and cloud what is seen between. In 1b, film a stone, grass or sand, water and a molten planet at every doubling.

### B6. One level, a fast zoom and the line do not add up yet

**Where.** "The whole picture is always drawn at one level". "2.4 MB" a second.

- At one power of ten a second, 3.3 levels go by each second. A picture needs about 32 tiles at one texel to a pixel (19 to 56 over the range). That leaves about **23 KB a tile for everything**.
- On made-up relief, heights alone took 8 to 34 KB a tile, so a fast descent cannot be sharp on the way.
- Astra ranks this question first of its thirteen gates. The plan has no test for it.
- The plan says "detail away from the chosen thing gives way first". With one level for the whole picture, that is not possible.

**Fix.** State a byte limit for each layer of a tile. Skip levels that the zoom will pass, and show coarser parents meanwhile. Under load the whole picture drops one level, then pixels. Add a trial to milestone 0 that replays arrivals at 30 Mbit/s and 60 ms.

### B7. Crossings have no pass mark, and shares do not work under ink

**Where.** "Every part of the picture has one owner at a time. In the overlap the two are blended part by part, with shares that add up to one."

- One owner and two shares contradict each other, and "no crossing is a fade" contradicts both.
- The ink is worked from identity and depth. Mixing two owners pixel by pixel makes false lines. Shading both and blending costs the surface work twice: `Tests.md` allows 3.0 to 5.0 ms for surfaces and about 2 ms in reserve.
- "A mismatch stops the build", and no document says what a mismatch is. The numbers that come nearest are in gate 5, which falls in milestone 4.

**Fix.** Both sides carry the same identities. Shapes grow inside the overlap, and each part changes owner at the moment the two agree. Only glow and gas are blended. As a first mark: edges within 0.5 pixel, colour within 2%, total light within 2%.

### B8. What the engine tells is not free, and some of what is "on top" is engine work

- **"In the picture" is not known from the plan of a picture.** The plan lists tiles and keys, and the chip decides which entries show. The brain needs its own list of named things for each page: name, rank, box, years. Names on the picture, choosing from a list and the Spotlight need the same list, so build it once.
- **Missing from the notices:** where a named or marked thing is on the screen, whether something hides it, that a journey has arrived, and that a chosen thing could not be found.
- **Missing from the actions:** follow a path at the time an outside clock gives (music cannot lead without it), load a path ahead, find by name, what can be chosen now, and rows of a set of data.
- **In truth engine work:** layers, the ring of light round a marked thing, loading a story ahead, and checking stories in the cook. Call the action "show these layers". A lens is then a named bundle on top.

### B9. Names on the picture are missing

"Names" appears once in the shared half and never again. Placing text without flicker, in many scripts, with names that change by date, is among the hardest parts of any map. **Fix.** In milestone 1 let the page draw at most 40 names, by rank, from the positions in B8. Write a decision note before milestone 2 on scripts, names by date and crowding. Test: in a slow zoom no name appears and vanishes more than once.

### B10. The ten kinds have no water, nothing that walks, and an empty clip

- **Water.** The sea near a coast has no kind, and a river's water is not "a prop". Give Ground a water level, a flow and a depth. The coast needs it in 1b.
- **Things that move.** People are points in a Swarm. At 54 m across, a person is about 17 to 23 pixels tall and needs a body and a walk.
- **Clip.** "Its states at each key" says nothing of what a state is. A collision is a melted body, debris and gas, which is three kinds on one timeline. Bytes matter too: 100,000 tracked pieces over 100 keys, at 8 bytes, is 80 MB, or 33 s of the line.
- **A black hole** is listed as a Surface, with tiles. It has no surface, and it bends the light round it. Neither is designed.

### B11. A shared house cannot lose its hidden faces

**Where.** "Plain shared models come first, with their hidden faces removed."

Houses face their streets, so one shared model shows different walls in different places. The saving holds only for one-off things or for a set of fixed turns. A model with its back removed also throws a broken shadow into the Sun's depth picture. **Fix.** Keep shared models whole. Trim one-off things only. Give every prop a simple closed shape for shadows.

### B12. "Always" would stop every cook until milestone 5, and late data has no floor

- "A path that ends early stops the build", yet the library of specimens comes in milestone 5. Every material used before then would stop the cook. **Fix.** From milestone 1 each material gets at least a labelled "no close look yet". Count these as debt, and end milestone 5 when none is left.
- Promise 7 says no hole appears when data is late. After a jump to a date whose pages have not come, nothing true may be in memory. **Fix.** Name what is always held for every date, and its size (for example one very small globe for each age, within the first 1.5 MB). Allow a plain "not here yet" beyond it.

### B13. The cook has no machine, no clock and no proof that a partial cook is right

My estimates, at 24 KB a tile and an assumed 0.1 s a tile on 16 cores:

| Job | Tiles | Size | Time |
|---|---:|---:|---:|
| Whole Earth, one date, 38 m to a pixel | 8.4 million | 0.2 TB | 15 h |
| Whole Earth, one date, 10 m to a pixel | 134 million | 3.2 TB | 233 h |
| One layer of globe history, 1.2 km to a pixel, 1,000 keys, with levels in time | 16 million | 0.1 to 0.4 TB | 28 h |
| Rome, 10 × 10 km of ground, one date, 1.2 m to a pixel | 1,070 | 26 MB | seconds |
| The same at 7 cm to a pixel | 274,000 | 6.6 GB | 0.5 h |

Lives are cheap by comparison. Rome over 2,800 years is roughly 0.7 to 1.7 million buildings, or 24 to 54 MB at 32 bytes each. **Ground and maps are the storage, not lives.**

**Fix.** Say where the cook runs. Give each milestone a size and a time. Add the oracle that is missing: after any run of edits, a partial cook gives exactly the release that a clean cook gives. Remember finished steps by their inputs, and name pages by their contents.

### B14. A release is more than data

"A link made today still opens the same picture after a correction." It will not after a change to the engine or the look, unless the old engine is kept too. A source whose rights are withdrawn must disappear from old releases as well. **Fix.** A release names its data, its engine and its look. Promise either the same picture (old engines are kept) or the same view (question E6). A withdrawn thing leaves a note in its place.

Put `rights` in every recipe from the first contract, and let `check` refuse a source without it. Keep share-alike sources in packs of their own. Under the [OpenStreetMap licence](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ) (edited 21 November 2026), a database derived from it that you distribute stays under that licence. Take advice before mixing.

### B15. The scan for names will misfire, and the second world proves too little

Normal, Split, Index, Page, Reading and Of are all towns. With real content the scan stops the build on ordinary code. **Fix.** Scan for ids with a prefix (`rome/…`), not names.

Things in the design that already belong to one world:
- the turn "between 2,000 km and 100 km across", which breaks on a small body
- a single Sun
- nineteen levels
- "the engine knows the way down" from wood to cell, which should be the block

**Fix.** Say how the second world must differ: two suns, a body 20 km wide, a body with no air, a moon of a moon, land that never moves, a shorter history. Give the turn in body radii. Add the strongest cheap test: shuffle every id in a world, cook again, and require the same pictures apart from text.

### B16. Some limits cannot be passed, or cannot be measured, as written

- **"Never above 33.4 ms"** over 288,000 pictures fails on one hiccup of the system. `Tests.md` says "no application gap". Restore that, and say how blame is assigned.
- **Times for each pass do not add up on an M1.** [Apple](https://developer.apple.com/documentation/metal/sampling-gpu-data-into-counter-sample-buffers) samples its chips between stages, and [Unity's manual](https://docs.unity.cn/Manual/frame-timing-manager-troubleshoot.html) warns that on such chips the reported time can exceed the frame. Use the time of the whole picture, and paired runs with one pass switched off.
- **"One named Windows laptop"** must be an exact model. Listed peak texture rates differ about threefold between integrated chips (Annex 3), and memory on one stick or two matters as much. Choose x64: [the WebGPU group's table](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) of 2 October 2026 still lists Windows on ARM as behind a flag, although an [October 2025 report](https://windowsreport.com/chrome-update-brings-better-graphics-and-faster-apps-to-snapdragon-windows-pcs/) said Chrome was turning it on.
- **Memory** can only be counted from our own pools. Say so beside the 512 and 256 MiB.

### B17. Looks written as shaders multiply what must be compiled

"A few functions in WGSL" for each look, and "the count of draws does not grow with the count of looks", pull against each other. One shader holding every look is recompiled whenever one is added. One for each look brings back the draws. **Fix.** Most looks are numbers and patterns for a shared shader. Cap those with their own code at a few for each kind. Measure cold compiling on Windows in milestone 0.

### B18. The chip keeps its own copy of the rule of years, and nothing tests it

Promise 6 tests the brain. The chip decides again, in WGSL, whether an entry is there. **Fix.** On the software chip, draw entries one tick before, on and after each start and end, and read the identities back.

### B19. Two promises are missing

- **It is on time.** "ALWAYS ALWAYS SMOOTH" is the owner's loudest requirement, and it is not among the fifteen. Add it, with the numbers from the plan.
- **It is honest.** Every visible thing leads to a source, or is marked as an example or a guess. The design says this and never tests it.

## 5. C. Later, or minor

- **C1. Contradictions to tidy.**
  - The loader "fills a fixed room for each node", against "one shared room".
  - "Nothing of theirs is loaded until one of them is chosen and close", against "A click sends for its first page at once".
  - The zoom "glides through empty powers of ten", against "On guided journeys only".
  - A click "centres on it", against the open choice to keep "the middle of what lies round it".
  - Nineteen halvings make twenty levels.
  - "Never fetched again" holds only while it stays in the fixed room.
  - Milestone 1 "uses a plain form of every kind", but its tiny world names no set of data and no swarm.
  - "Needed before the first change" includes things that end milestone 0.
- **C2. Platform notes.** Firefox has offered WebGPU on Apple silicon on all supported macOS versions since [147, 13 January 2026](https://www.firefox.com/firefox/147.0/releasenotes/), not only macOS 26. Ask for Safari 26.4 or later, where a [flickering canvas](https://bugs.webkit.org/show_bug.cgi?id=301627) was fixed. The M1 Air also runs [macOS 27](https://support.apple.com/127255).
- **C3. Getting about.** `travel` is listed and never described, nor is a jump of the date. Let a person drag along the ruler itself, since 62 powers of ten is a long way by wheel. Decide whether zooming holds the centre or the pointer.
- **C4. Poles.** "At one heading" has no meaning at a pole. Give each pole its own chart, or stop short at first.
- **C5. Coming and going.** "Never faded in from nothing" means houses pop. Let a prop use its real years of building and decay to rise and fall.
- **C6. Uncertain dates.** Store the earliest and latest, let the cook choose one tick by a stated rule, and tell the page the spread.
- **C7. Low Sun.** At 5° a 50 m tower throws 571 m of shadow, at 10° 284 m. A floor of about 10° for shadows bounds what must be loaded outside the picture. The look probably loses nothing.
- **C8. "A few dozen specimens" looks low.** My rough count is nearer 120 across living tissue, stone, metals, liquids, gases, crystals, molecules, atoms and nuclei.
- **C9. Levels "as a map-maker does it".** Turning houses into blocks, by date and without a jump, is the largest unpriced job of the cook. Price it before milestone 4.
- **C10. Programs in the Spotlight** come from anyone. They need a sealed frame that can only pass messages. Say also whether a story stays with its release or moves with the newest.
- **C11. Draw only when something changes.** A still view should not drain a battery.
- **C12. Air and weather** have no home on the Surface stage.
- **C13. The shape of the Earth.** Say "a sphere, with map latitude", so data from different sources lines up.
- **C14. A lost device** does leave the picture blank for a moment. `Tests.md` allows 3 s. The plan says "no hole".

## 6. D. Simplifications and cuts

- **D1. Looks for speed in place of true averages** (B2). It is what the owner asked for.
- **D2. One page, one file, until about a million pages.** The name is then the address. Byte ranges, wrong ranges, offsets and repacking all go away for milestones 1 to 3. A million uploads cost about $4.50 on [R2](https://developers.cloudflare.com/r2/pricing/). If ranges come later, note that Cloudflare fills its cache in [1 MiB pieces](https://developers.cloudflare.com/cache/reference/range-requests/), and that [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) on Pro allows 120 uncached reads a second in all. One fast descent asks for about 100.
- **D3. Tiers of life in place of lists and changes.** In the design's own example, the lists cost 1.57 MB. A start and an end on each of the 40,000 lives cost 0.32 MB, and the chip can test them all. Put each entry in a page about as long as its life: 8, 32, 128 or 512 years. In a small simulation any date opened from four pages with nothing to replay, at 1.5 stored copies of each entry. This also gives "what stays kept apart" a rule. Fill a page by count, about 1,000 entries, and not by tile.
- **D4. A parallel view in all four stages.** The design fixes the lens only near the ground and never says where it changes. If every stage is parallel, width means one thing, crossings match in scale, and one kind of lens code goes. It also gives a guarantee of smoothness: with the date and angles still, zooming and sliding only scale and shift the last picture. If the next one is late, show the last one scaled. This needs a margin of about 8%, and heavy work cut into slices. The loss is the feeling of flying past stars. Judge it on the still of the sky.
- **D5. Stop raster ground at about 1 m to a pixel.** Closer in, use shapes and materials. For Rome this is 26 MB in place of 6.6 GB for each date. No source holds ancient ground at 7 cm anyway.
- **D6. Fewer kinds.** Merge "Map on a globe" with "Ground", since the design calls them one surface. Treat Clip and Set of data as containers. That leaves seven ways of drawing.
- **D7. Time as two whole numbers**, the day and the microsecond in it. Both fit in plain JavaScript numbers for all 13.8 billion years. Keep a clock of its own only for a named event, such as the Bang or an impact. Most joins between stretches, and their tests, go.
- **D8. One page for the rig and the bench.** Drop the nightly Mac. The rig can draw the photographs on the measure laptops at the end of each milestone.
- **D9. Leave until needed:** WESL (still at version 0.7), levels in time for single entries, and height-read shadows in milestone 1. Keep old releases only for what was published, not for every cook.

## 7. E. Questions that only the owner can answer

Each has the answer I would assume.

1. You asked to centre on the first star that becomes our galaxy's black hole. The design shows the young galaxy instead, with such a star as a marked example. Is that right? *Assume yes.*
2. When you zoom from a galaxy to a street, should time slow down by itself? The design never changes a pace you set. *Assume it offers, and does not act.*
3. When the date stands still, should water ripple and people walk, or is everything frozen? *Assume a gentle loop, marked as one.*
4. If the weaker laptop cannot keep up, which goes first: sharpness, or 60 pictures a second? *Assume sharpness.*
5. Do you have both laptops, who will run the rig, and which exact Windows model is it?
6. Should an old link show the same picture for ever, or the same place and date drawn by today's engine? The first costs keeping every old engine. *Assume the second.*
7. Which town is first? It needs buildings with recorded years. Manhattan has 45,156 in the data the trial used.
8. Which licence for code and for content, and is share-alike data welcome?
9. Is it acceptable that space looks flatter, in return for a steadier zoom (D4)?

## 8. Requirements coverage

| Message | Requirement | Status | Where, and what is missing |
|---|---|---|---|
| 1 | A very solid engine for this one browser system | Partly | Five parts, fifteen promises. A1 to A7 |
| 1, 5 | Makers of assets never need the engine | Partly | Ten kinds, recipes. A2 |
| 1 | A rich world, data plugged in everywhere | Partly | Sets of data, layers. Rights (B14), shared ground (A2) |
| 1 | Targets not treated as measured | Met, with slips | See Annex 3 |
| 2, 3 | Only certain things at the centre | Met | "How a person moves" |
| 2, 3 | Everything on the Earth from one angle, 2.5D | Met | "One surface". Poles open (C4) |
| 2 | Zoom and two angles, simple and the same everywhere | Partly | The frame of the angles (A3) |
| 2 | Clever transitions from surface to object, material, molecules | Partly | "Crossings". No pass mark (B7), the long middle (B5) |
| 2 | Black hole, neutron star and Sun as centres | Partly | Listed as Surfaces. A black hole does not fit (B10) |
| 3 | A tree of nodes, as an idea | Met | Adopted and refined, with good reasons |
| 4 | Empty repository, no old code | Met | The plan |
| 4 | Always from the Planck length to the universe | Partly | "Into matter". B5, B12 |
| 4 | Always from the Bang to now | Met | The index of time needs making (A4) |
| 4 | At the Bang, only the Bang | Met, refined | The root, with no middle |
| 4 | The first star becomes our black hole | Replaced | Shown as an example (E1) |
| 4 | The tree grows as time runs | Met | "The picture" |
| 4 | Time moves at any scale, then zoom in at that date | Met | Promise 1, once A3 is settled |
| 4 | Watch the Earth form from close by | Partly | A clip. How close is not said (B5) |
| 4 | Insides matter only when close and clicked | Met | "Crossings", with C1 |
| 4 | Warm Earth, plates, life, ice, nations | Partly | Far levels. Plates would dissolve (B3) |
| 4 | Stop, zoom into a place, cheap but detailed | Partly | Near levels. Cost unproven (A1) |
| 4 | Shadows move with time, cheaply | Met in design | Worked out live, with a sound reason |
| 4, 5 | Smooth, as if one universe | Partly | No promise covers being on time (B19) |
| 4 | Amazing to look at | Not shown yet | Stills only (A1) |
| 4 | Improve the picture | Met | Six refinements |
| 5 | A plan for building it well | Partly | A7 |
| 5 | Any scale, any time, all of human knowledge | Partly | As above |
| 6 | A look for time too fast | Met, over-delivered | B2, D1. Unsafe as written (B1) |
| 6 | Living things and materials, each with its own inside | Met | "Into matter" |
| 6, 8 | A Spotlight can be built on top | Partly | Missing notices (B8) |
| 6 | Migration paths and a growing tree of life | Partly | Needs rows of a set, relations and moving land (A2, B3, B8) |
| 6 | The engine tells what is seen, hovered and clicked | Partly | "What the universe tells". B8 |
| 7, 8 | Stories: path, music, tile, by anyone | Partly | No action follows a path on the music's clock (B8) |
| 9 | The engine does not know what is important | Partly | Rank as data is right. B15 |
| 9 | Add, change and remove without redesign | Partly | True for a thing alone, not on shared ground (A2, A4) |
| 10b | Near human scale, things appear and vanish | Met | "Lives long and short" |
| 10b | Fast change is cheap, and what stays is used | Met | Simpler still with D3 |

No requirement is contradicted outright.

## 9. Verified, and not verified

**Read in full:** the instructions, the owner's messages, the design, the plan, the earlier notes, all five files of the second design, Astra chapters 01 to 14 and its brief, and the old vision, requirements, plan, three-worlds and handover. **In part:** the old laws (its tables only). **Not read:** Astra chapter 15, the list of links.

**Measured here**, on two processor cores with no graphics chip, in headless Chrome 159 with `--enable-unsafe-webgpu` on its software chip:
- WebGPU starts, with a timer. Without the flag no adapter is offered.
- A stand-in picture at 1280 × 720 took about 1.4 s: 516,000 triangles, 32 height reads a pixel, a half-size cloud of 32 steps, and ink. Real pictures will be slower. This says nothing of speed on a real chip.
- The same picture drawn in two separate launches gave the same bytes.
- Reading back one identity works.
- The stalled-page test in A6, and the refusal to pass a device between threads.

**Arithmetic redone, and correct:** 61.74 powers of ten (205.08 doublings), 19.09 m and 7.46 cm at the finest tile, 53.7 m across, 29.5 million height reads, 2.39 m of reach, 571.5 m of shadow, 16,667 years a picture, 1,024 years in a 32-bit number, 313 lists and 1.57 MB, about six powers of ten from the Solar System to the Earth.

**My own estimates, not measurements:** sizes and times in B13, lives in Rome, bytes in height tiles (made-up relief, simple packing), the directory, plate movement (from an assumed 5 cm a year), and the simulation in D3.

**Not verified:**
- any speed on an M1 or a Windows laptop
- whether two different chips give different bytes (only one was available)
- real sizes of public height tiles (the host is blocked here)
- cold compiling times on Windows
- worker drawing in Safari and Firefox, beyond the compatibility table
- which plans offer GitHub's larger runners. [The page](https://docs.github.com/en/actions/reference/runners/larger-runners) lists an M2 with 8 graphics cores, and Windows machines with a Tesla T4 that the plan does not mention

Web pages were read through a fetching tool, sometimes from a stored copy up to a few weeks old.

## Annex 1. The fifteen promises

| No. | Does the test prove it? | Can it be built? | Change |
|---|---|---|---|
| 1 One picture for one view | Only for one triple of routes | After A3 | Say "settled". Compare plans over thousands of random routes, pictures for a few |
| 2 Never lost | Yes | Yes | Say that the angles may be converted |
| 3 Always in and out | It proves that a page exists, not that it is true | Yes | B12 |
| 4 Crossings match | Not without a pass mark | After A5 | B7. Films nightly |
| 5 A parent alone | Yes, strongly | Yes | Keep |
| 6 Exact time | For the brain only | Yes | B18 |
| 7 Something true to draw | Impossible for every jump | With a floor | B12 |
| 8 The room is fixed | For our own pools | Yes | "Never what is in it" conflicts with houses becoming blocks. Say "a group may stand for its members" |
| 9 Nothing waits | Partly | Yes | Add large uploads and pauses for clearing memory |
| 10 Everything is an action | Yes | Yes | Keep |
| 11 It tells what it shows | Yes | Only in a worker | A6 |
| 12 Any pace | No | No | B2. Its reference is drawn by the engine itself, so it is not independent |
| 13 The top needs nothing new | For those three examples | Yes | B8 |
| 14 It names nothing | Not as worded | Partly | A4, B15 |
| 15 Change costs what changes | Yes | Yes | Add "while it stays in the room" |

## Annex 2. Eight recipes, tried

| Asset | What a recipe can say | Where the author must know the engine |
|---|---|---|
| A river | Course, width and flow by date, its bed, fresh water | It is four kinds. It cuts someone else's ground. Water has no kind. Bridges and the coast need a rule |
| A building in Rome, built, altered, pulled down | Phases with dates, shapes, materials | Which faces show. What the ground does under it and after it. Decay. Uncertain years |
| The Earth–Moon collision | Keys and their dates | What a state holds, how many pieces, how far apart the keys. Which body afterwards is "the Earth" |
| The birth of Saturn | A clip or cloud on its own track | It should open a gap in the cloud of the Sun, which is another author's clip |
| The asteroid that ended the dinosaurs | A body on a track, and a mark | Five kinds: track, flash, crater, dust round the globe, changed air. It ends other things' lives. Its place must ride on a moving plate |
| A great extinction | Almost nothing | It is a happening with no kind, over a long span, everywhere |
| Migration with the tree of life | Lines with dates and certainty, rows of data | Paths on moving land. "Descends from" has no field. The page cannot ask for rows |
| A story | Stops, legs, music, words, sources | The music cannot lead the path. What happens when a stop is later removed |

With things, happenings, makers and the rule for shared ground (A2), only the clip still asks for engine knowledge.

## Annex 3. The numbers

**Judged plausible, all unmeasured:**
- **30 million height reads.** At listed peak rates ([M1 with 8 cores 82, Iris Xe 34 to 60](https://nanoreview.net/en/gpu-compare/intel-iris-xe-graphics-g7-80eu-vs-apple-m1-gpu-8-core), [32-unit UHD 23 to 26](https://nanoreview.net/en/gpu-compare/intel-uhd-graphics-32eu-vs-intel-iris-xe-graphics-g7-80eu) billion reads a second) this is 0.4 to 1.3 ms. Real reads cost several times more.
- **13.5 ms.** Reasonable for a town on an M1 or an Iris Xe, doubtful on the weakest integrated chips. The disc is the hard case. Astra's own count asks for about 32 GB/s during its cloud pass, close to half of an M1's peak.
- **512 and 256 MiB, 1.5 MB and 3 s.** Plausible. Compiling shaders is the unknown.
- **128 KiB for a first page.** About 55 ms plus one round trip, if A4 leaves only one.
- **2.4 MB a second.** Fine as a limit. The zoom has to bend to it (B6).

**Sentences that read as if measured or proven:**
- "Each stage has a fixed cost" (design, opening)
- "so the work for a picture is the same at any pace" (design)
- "The cost of a picture therefore does not rise with the pace" (plan)
- "That is how maps on the web stay smooth on any machine" (design)
- "Most of this costs nothing to know" (design)

Add "as a target" to the first three, and drop or source the last two.
