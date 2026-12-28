# Independent review: Opus 5.6 xhigh

> **A record.** This is one of three independent reviews made on 27 December 2026, of the design and the build plan as they then stood. Its ten blocking fixes have been applied. See [README.md](README.md) first. The file names it uses are those of the review pack, which is not in this repository.

27 December 2026. I worked alone and opened no other `review-*.md` file. Every limit quoted from the documents is a proposal. Nothing here is a measurement of the engine, because there is no engine. My one small measurement, of a software chip, is described in section 9.

I use the design's own words: the chip, the cook, a picture, a page, the line (the network).

---

## 1. Verdict

**Start after the blocking fixes.**

The architecture is right for the owner's constraints, and I found nothing that calls for a different one. But the first three changes to the repository (the folder lines, exact time, the view) cannot be written correctly from these documents, and the central rule for fast time asks several times more of the line than the plan allows. All eight blocking fixes are edits to the two documents, plus one added trial in milestone 0. None needs code.

### What is sound, and should stay

- **One surface from orbit to street, at one level, under a fixed parallel tilt.** The arithmetic holds. At 45° the edge of the Earth stays outside a 16:9 picture once its short side is below about 1,830 km, so "no horizon" is true for the whole of the near view.
- **A parent holds the outside of its children at every date**, tested by withholding every page of the Earth. This is the best idea in the design, and the test can be built.
- **Zoom deepens, a click chooses, the chosen thing is kept.** This answers the owner's fourth message well.
- **Presence is decided exactly, before any blending.** Right, and testable against a plain search.
- **Precision by nested middles, with places in 64-bit numbers measured from the eye.** I checked the spacing of 64-bit numbers at each range: about 1 nm at the Earth's radius, 2 mm across the Solar System. With nested middles this is enough at every crossing.
- **Every decision runs without a chip and is tested against a slow, obviously right version.** Right for builders who have no graphics chip.
- **Pictures checked on a software chip.** I ran it here and it works (section 9).
- **Every asset by the front door, and a second made-up world from milestone 1.**
- **A few shared insides under everything, marked as examples.** Honest and affordable.

---

## 2. The five findings that matter most

1. **A view is more than five things (A1).** As defined, a link into a stone cannot say which wall it is in, the two angles have no stated frame, and the three routes of promise 1 end at different views.
2. **The rule for fast time overruns the line (A2).** It asks for a new key for every picture. For one plain layer that is 6 to 12 times the proposed 2.4 MB a second.
3. **The middle of the ruler is empty almost everywhere (A5).** Between maps from orbit and the outside of a material lie about four powers of ten. For nearly every place and date no data exists there, no kind of asset fills it, and the check of "always" would pass on a blur.
4. **The look is proved last (A7).** Milestone 0 times plain shapes. The inked town is first drawn moving in milestone 4, using a method whose failure the last trial already reported.
5. **The ten kinds are the renderer's kinds and not the author's (A8).** The design's own river needs four of them. Whoever splits a river into four has to know the engine.

---

## 3. A. Blocking: fix before the first change

### A1. A view is not five things

**Where.** Design, "How a person moves": *"So a view is five things: what is chosen, two angles, a width and a date."* And: *"The picture follows from the view and from nothing else, so any view can be written as a link."*

**What is wrong.**

- **A specimen has no address.** A specimen "serves everywhere". If the chosen thing is the crystal of a marble and the two angles turn the sample, nothing records which wall, in which town, the person came through. The link cannot lead back out. That breaks promises 1, 2 and 3 on milestone 1's own stone.
- **The two angles change meaning at each crossing.** In the System stage they are measured against the stars. On the Surface they are a place on a turning ball. In a specimen they turn a sample. No rule carries one into the next. For the Earth the two frames differ by an axis tilt of 23.4° and one turn a day. "Same turn" (Crossings, rule 2) cannot be met without a rule. It bites in change 10, the first crossing.
- **The three routes end in different places.** Stay far out and then go in, and you arrive over whatever faces you. Go in and then wait, and you stay over the place you chose. Promise 1 calls the results "identical". The second design's `Memo-review.md` says to match the final pin first. The design dropped that.
- **The picture depends on more.** On the pace ("A picture shows the time it covers"), the lens, the marks, the size of the picture in pixels, the quality in use, and on whether it is settled.
- **Projection and width are undefined away from the ground.** Only the near ground is called parallel. "54 metres across" turns out to be the short side, which is not said.
- **Click contradicts the choices table.** Click *"Chooses another thing and centres on it"*. The table recommends *"The middle of what lies round it, with the chosen thing marked."*

**Fix.** Replace the sentence with:

> A view is a release, a **path**, a width, a date, a pace and a lens. The path lists the centres from the outermost to the one now at the centre. Each step holds the place or the two angles in that centre's own frame. A link is a view with the pace at zero. A picture is a view plus a **window**: its size in pixels, its quality, and whether it is live or settled. Width is the length of the short side of the picture, measured at the pin.

Then add three rules. Each centre says whether its frame turns and which way is up. Each crossing says how the inner angles follow from the outer ones and back, eased over the overlap as the tilt is. The projection is parallel in all four stages for the first thread, and a lens for deep space is a later decision.

**Tests to add.** (1) Go from orbit into the stone, change the date, come out, and be at the same spot on the same wall. (2) Go from a street out to the Solar System while a day passes each second, and find no jump in the rate of turning. (3) State the final view in the three-routes test.

### A2. The rule for fast time overruns the line, and dragging is not covered

**Where.** *"A picture reads the level whose keys are as long as the time it covers, so the work for a picture is the same at any pace."*

**What is wrong.**

- The work on the **chip** is the same. The **line** is not. If each key lasts as long as one picture covers, every picture needs a new key for every tile in view.

| One plain layer, 30 tiles of 16 KB (256 × 256 at 2 bits a texel, my assumption) | MB a second |
|---|---|
| A new key for every picture | 29 |
| Keys up to twice as long, a new one every second picture | 15 |
| The plan's limit | 2.4 |

  Real views have several layers. Within the limit, one such layer gets about five keys a second, so each key must last about 12 pictures. The design's rule leaves 1.3 KB for each tile in each picture.
- **"An average of the finished look" cannot be prepared for things a person can turn.** What hides what depends on the side seen. Astra says so (chapter 5: averages kept apart "cannot solve general visibility") and gives a rule for bounding the error. The design keeps the promise and leaves out the limit.
- **18 and 30 cycles hold only at 60 pictures a second.** The plan's fallback is 30 a second, which cannot carry more than 15. A motion of 18 would then appear as 12, running backwards, and break promise 12.
- **Dragging and jumping are not covered.** The time between two dates under a hand may be 300 million years. Is that averaged, or is it a jump? Astra says a jump starts afresh. The design is silent.

**Fix.** Replace the rule with:

> The level in time is the finest whose keys are no shorter than one picture's span **and** which the line can bring at this pace. Between keys the chip blends. What repeats (orbits, spins, days, seasons) is not kept as keys, and its average is worked out from its period. A drag averages between its last two dates only while the prepared levels allow it. A click on the line of time is a jump, and averages nothing.

Write the two cut-offs as 0.3 and 0.5 of the pictures shown each second. Change promise 12 to compare against the average over the span of **the level that was read**, never longer than half a second of watching. For things that turn, state an allowed error.

Note also that promise 12 and exit 2 of milestone 1 run the life of the Solar System at a million years a second. That takes **76 minutes**. Name the stretches to be run.

### A3. There is no directory, and two sections contradict each other about names

**Where.** *"A page is named by what it holds"*. Against: *"Finding is arithmetic on the names of tiles. Nothing is searched"*, and *"Pages are cut where things change, and not by the calendar."*

**What is wrong.** A name made from content cannot be worked out from a place and a date. Neither can a stretch of time that was cut wherever things happened to change. Something must map (thing, layer, level, tile, date) to (page, pack, byte range). The design has no such part, no size for it, and no way to open it cold. It also breaks promise 14 as written, because any change to a page changes the directory above it.

The size matters. A square of 30 km cut fully to level 19 has 2.5 million tiles at the finest level and 3.3 million with the coarser ones. At 20 stretches of time each and 24 bytes an entry, that is **1.6 GB of directory** for one city. The second design allows 48 MiB in the page for all indexes.

**Fix.** Add the directory as a sixth part of the engine, with its own promise. It is made of pages too, one small set for each region. Its root comes with the release and is always held. A sorted list of stretches is searched for the date. Any page is reached in at most two requests from the root, and the first page of a chosen thing in one. Put its budget in the limits file. Reword promise 14: "every other page keeps its name, except the directory pages above it, which are counted."

### A4. The folder lines of change 1 forbid what the design requires

**Where.** Plan, "The repository". Change 1 makes these lines a test.

| What the design needs | What the lines say |
|---|---|
| The cook *"draws both and compares them"*, and *"plays every story against the limits"* | `cook/` may use only `contract`. It cannot draw or plan |
| Stages use the shared parts of shaders | `stages` and `shared` may not use `kit`. Nobody may, except tests |
| The loader fills the rooms on the chip | `load` may not use `gpu` |
| Something runs the clock and joins brain, loader and stages | No folder may use all of them. `act` may use only `contract`, so a command reaches nothing |
| The site shows lenses and stories | `apps` may use `engine`, but not `top` or `contract` |
| Somebody writes a look in WGSL | `content/` is *"Data and no code"*. No home for looks is named |

Also undecided: **on which thread the chip is driven**. It affects every interface. With the brain in one worker and the chip on the page's own thread, each plan crosses a thread and can lose a picture. An input that lands mid-picture needs about 8 + 17 + 17 = 42 ms at best against a limit of 50. One more picture makes 58.

**Fix.** Add `engine/run` (the loop, the clock, the wiring; may use every part of the engine). Add `prove/` (may use `cook` and `engine`), and move the drawing checks there. Let `load` use `gpu`. Let `stages` and `shared` use `kit`. Let `apps` use `act`, `contract` and `top`. Name `kit/looks` as the home of looks, reviewed as code.

Decide the threads: brain, loop and chip in one worker drawing to an OffscreenCanvas, fetching and unpacking in others, and only input and page on the main thread. Keep the same code runnable on the main thread. Can I use lists WebGPU on OffscreenCanvas as full in Chrome and Edge from 144 and Safari from 26, and partial in Firefox 141 to 165. The rig should test it on day one.

### A5. The middle of the ruler has nothing in it, and nothing says so

**Where.** *"Tiles end, and detail does not."* and *"Nineteen levels… only where a place has that much to show."* Owner, message 5: *"explore at ANY scale at ANY point in time"*.

**What is wrong.** Take a map with 1.2 km to a texel, which is generous for deep time. It is sharp down to a view about 880 km across. The next thing the design promises is the outside of a material, at a few metres. From 880 km down to the last tile at 54 m is 14 levels, or 4.2 powers of ten. At the end of milestone 5, only a town or two will have anything there. Every other place, and the whole Earth before people, has nothing.

It cannot be filled by storing. At one byte a texel, the Earth at level 19 is 108 PB for a single date.

None of the ten kinds fills it. *"The usual insides for every kind of ground"* reads as material and not as landscape. Promise 3 would still pass, because one stretched tile counts as "a true picture". The old vision, which still stands, had an answer: *"What is typical there and then, generated by rules. It is marked as an example, and is the same each time you come back."* The design lost it.

**Fix.** Take the decision now, because it touches the kinds, the page header, the proof and the honesty marks. I recommend an eleventh capability, **typical ground**. Tiles carry a few bytes: what covers the ground, how rough it is, what grows and in which season. The engine lays out a typical patch from the kit by a fixed rule from place and date. Nothing is simulated, and it is marked as typical.

Then change promise 3: a stretched tile stops counting as "true" beyond four times its own size. Put one place with no local data in the tiny world.

### A6. Two designs with no ranking, and promises stronger than their evidence

**Where.** The plan says the second design *"holds the engineering detail for each part and the pass numbers for each gate"*. The documents disagree, and nothing says which wins.

| Subject | Design or plan | Second design or Astra |
|---|---|---|
| Data withheld | *"No hole appears"* (promise 7) | A dated context with the missing part plainly marked. A hard guarantee is "impossible" |
| Same view | *"identical"* | At least 99.9% of pixels within one step in 8 bits, on the same machine and browser |
| Longest gap | *"Never above 33.4 ms"* | No **application** gap above 33.4 ms. Astra logs stalls of the system separately |
| Live and settled | Named only as a notice | Two ways of drawing, and tests compare only settled ones |
| Heading | *"at one heading"* | One authored heading for each chart, with rules for seams and poles |
| Exact time | *"whole ticks inside named stretches"*, with no tick, number size or list of stretches | The second design: stretches with their own ticks. Astra: one day number plus ticks within the day |

Three consequences:

- **Change 2 (exact time) cannot be written.** Two different designs are on offer.
- **Promise 7 is impossible as worded.** Holding even the coarsest globe (6 tiles of 16 KB) at 1,000 dates takes 98 MB, more than the 80 MiB the second design gives the page's whole packed cache. After a cold jump there is nothing true to draw for at least one round trip.
- **"Never above 33.4 ms" fails on one hiccup of the operating system** in the 288,000 pictures of four 20-minute journeys.

Also, `Omnia-Design/…` lives on the owner's computer. The builders of the repository cannot read it.

**Fix.**

1. State the order: owner's words, then the design, then the plan. The second design is advice.
2. Copy the gates and numbers into `docs/gates.md` and one limits file, both in change 1.
3. Add a fourth allowed answer to promises 3 and 7, **"not here yet"**: an inked outline with the ruler and date correct. Set a target for how long it lasts. Astra proposes one second for 95% of jumps.
4. Restore the word "application" to the longest gap. Add a chip limit of 16 ms for 99% of pictures, because a limit that covers only 95% cannot give 99% on time.
5. Specify time. I recommend Astra's form: a whole day number and whole nanoseconds of that day. Both fit exactly in a plain JavaScript number (13.8 billion years is 5.04 × 10¹² days). A finer clock hangs inside it for a collision or the first day after the Bang. There are then no joins between stretches to get wrong. State what a source that says only "1842" becomes.
6. Make exit 4 of milestone 1 objective. Today *"or the file is changed by a written decision"* lets anything pass. Name what may be given up (pixels, down to 960 × 540, and 30 a second as a named mode) and what may not (dates, the chosen thing, the answer to input). Add a stop: a laptop that cannot hold that lower mode with synthetic full-weight content means redesign.

### A7. The hardest picture is tried last

**Where.** Plan, milestone 0: *"Four first trials on plain shapes"*. The stills: *"any tool may make them"*. Risks: *"Lines tied to the thing and not to the screen"* is what happens **if the test fails**. Design: the inked look is *"worked once, the same for all four"*, at the end.

**What is wrong.**

- The last trial's handover already reports this failure: *"Its strokes lie on the screen and not on the things, so they slide when the view moves."* It also says: *"I compared engines on plain boxes, which says nothing about what the final look costs."* The plan repeats both. The first moving inked town is in milestone 4.
- A still made with any tool shows what the owner wants, and not that the engine can draw it.
- **Ink and crossings may conflict.** If the two sides share pixels in proportion, then halfway through, half of all neighbouring pixels belong to different sides (2 × ½ × ½). A step that finds lines from changes of identity or depth then finds them everywhere.
- **Nobody has said how 1280 × 720 reaches the screen.** An M1 Air has 2560 × 1600 pixels, 4.4 times as many. Fine lines and names suffer most from enlargement.

**Fix.** Add a **fifth trial**, before the limits are written. Draw one corner of the approved town on the chip, with real shapes at the fixed tilt, inked, at three levels. Zoom slowly through two changes of level. Dissolve one wall into its stone. Move a low Sun across it. Run it on both laptops, once enlarged from 1280 × 720 and once with ink and names at the screen's own size. Pass marks from the second design's gate 5: strokes stray at most 0.5 pixel for 95% of cases, no unexplained jump above 1 pixel, and the whole picture inside 13.5 ms.

Add *where on the thing* to the list of what every stage fills in, so lines can be tied to things from the start. Give **each** of the five trials a number that means "change the design".

### A8. The ten kinds are how the engine draws, and not what an author makes

**Where.** *"A river uses four of these."* Then: *"Whoever adds the river gives its course, its width and its flow at each date, and nothing about the engine."* Goal 1: *"They fill in a recipe for one of ten kinds."*

**What is wrong.** Both cannot be true. Something must split "a river" into a line on a map, a bed in the ground, a prop of water and a specimen. Today that is the author. Annex 2 goes through the eight cases in the brief. Six need more than one kind, and five hit something the documents do not hold:

- **A happening has no record of its own.** Rank, ticks on the line of time and the notice "Passed" all need happenings. The design attaches rank to recipes that draw. A great extinction has a span, a rank and sources, but no single picture.
- **What became of the matter.** Refinement 4 promises *"A separate record"*. It appears in no kind, no recipe and no line of the contract.
- **Which kinds work in which stages.** Prepared clips are listed only for the System stage. The asteroid is a clip on the ground. No table says what is allowed.
- **Rows without a place.** A tree of descent has none, and a set of data is *"Rows with a place, a time and a source"*.

**Fix.** Put a layer between authors and kinds: **subject recipes** (river, building, town, body, collision, material, route, happening). Each is a data template that the cook expands into kinds. A new subject is data, and only a new kind is engine work. Add to the contract a record for a happening, a record for descent (what came from what, what share, which source), and a table of kinds against stages. Change goal 1 and milestone 6 to say "subject" where they say "kind".

---

## 4. B. Fix within milestones 0 and 1

**B1. Continents drift, and blending two maps is not drift.** A map on a globe *"blends between dates"*. At 5 cm a year a coast moves 250 km in 5 million years, which is 14 pixels when the whole globe fills the picture. A blend shows two coastlines, one fading and one appearing. To hide that you would need a key about every 350,000 years. Borders are the opposite: they jump and must never blend. *Fix:* the map recipe says how each layer changes: **moves** (pieces with turning poles, or a stored flow), **grows** (ice), or **jumps** (borders). Decide it when the map recipe is written, because milestone 2 rests on it. Say too whether "a place" is a latitude or rides its plate (E4).

**B2. Adding one thing does change its neighbours.** Promise 14 says adding changes *"only its own pages and the marks its parents hold"*. But tiles carry *"soft light prepared with the tile"*, so a new cathedral darkens the tiles beside it. A river cuts a bed into ground it does not own. A new Saturn should gather gas from the Sun's cloud, which is another recipe. *Fix:* every recipe declares its **reach**, and the cook rebuilds what lies inside it. Let an asset declare that it replaces its parent's content within a region and a stretch of time. Promise 14 then reads "nothing outside its reach, the levels above that, and the directory".

**B3. The fast-time rule permits flashing that can cause seizures.** *"Motion keeps its strength up to 18 cycles a second."* That is fine for a small moving thing. For anything that changes a large part of the screen (snow over half a globe each year, day and night, a bombardment) it is a full-screen flash at up to 18 a second. The web's accessibility standard allows three a second at Level A. The design's note on the Sun covers only day and night on the ground. *Fix:* anything that changes the brightness of a large part of the picture is averaged before it passes three a second. Run a flash meter over every rig journey and every story.

**B4. Changes of drawing over time are not crossings, so nothing checks them.** A crossing is defined as moving to a thing **inside** another. The Earth going from clip to tiles, with the same centre and width, is a change by date. So is cloud to disc to planets. This is the owner's favourite journey (*"watching the earth moon formation and slide all the way till today"*). *Fix:* extend rule 2 of Crossings and promise 4 to every change of drawing over time, and put clip to tiles in milestone 1. Write the rule for merging and splitting: what happens to the chosen thing when two become one (E7).

**B5. How two sides share a picture is not decided.** *"Blended part by part, with shares that add up to one"* cannot be done to identity or depth. Drawing and lighting both sides in full costs close to double where both fill the screen, and the second design reserves only about 2 ms for a transition. The shared picture is also nearly full: identity 4 bytes, facing 8, material 8, light 8 is 28 of the 32 bytes a pixel that WebGPU guarantees. A7's "where on the thing" takes the last 4. *Fix:* choose among three methods and name where each applies: parent and child read in one step for tiles; the inner thing drawn inside its own outline for marks and specimens; two lit layers joined after the ink only where nothing else works. The fifth trial decides.

**B6. Long and short lives are not two groups.** The design keeps apart *"what stays"* and *"what changes"*. Real lives run from a day to two thousand years. Take a neighbourhood where 1,000 things stand for 50 years each. With 256 changes to a page, a page lasts 6.4 years and 89% of what stands outlives it. If each page holds everything it shows, 2,000 years costs 11.3 MB instead of 1.3 MB. If it only points at things kept elsewhere, opening a date needs those as well. Astra's 1.57 MB counts the lists and not the 40,000 entries, about another 1.3 MB at 32 bytes each. *Fix:* sort entries into bands by length of life, each twice the last, with pages in a band about as long as its lives. No entry then sits in more than about two pages. About 11 bands cover 1 to 2,000 years, and the long ones are already held. Test it on a made-up town of 100,000 lives in milestone 1. The scale itself is manageable: a city of 48,000 buildings renewed every 40 to 80 years is 1.2 to 2.4 million lives, or 38 to 77 MB of entries.

**B7. Looks, shaders and strangers.** *"The count of draws does not grow with the count of looks"*, yet each look is new WGSL. Then either each look has its own shader and the steps grow, or all looks share one that is rebuilt and recompiled with every addition. Nothing says which, or how many the browser must build before the first picture. A stranger's WGSL can also hang a chip, and no checker can rule that out in general. *Fix:* cap the number of looks in one release's shaders, build them ahead without blocking, and keep a plain look for each kind that is always ready. Looks go through code review and are not self-service.

**B8. Names have no design.** One word in the shared half covers all text. Missing are which scripts are supported, how names avoid each other, how they stay still during a zoom, how a name changes with the date, and at what size they are drawn. *Fix:* draw names in the page above the picture, placed by the brain from rank, at the screen's own size. That gives every script, sharp text and a start on accessibility. Decide it before the shared half is built.

**B9. Milestone 1 is most of the engine.** The design calls it *"small"*. It holds all four stages, the cook with levels in two directions, the loader with faults, actions, notices, the bench, fast time, lives and a second world. Its exit then tests speed on plain content, which proves nothing about real content. *Fix:* split it. **1a**: Solar System to globe, any date, directory, faults, three routes. **1b**: the turn to 45°, one inked town tile, things that come and go. **1c**: into the stone, fast time, the second world. Each ends on both laptops. Add synthetic content at the full proposed weight so the speed numbers mean something.

**B10. What sits on top cannot be built with the listed actions and notices.** Details are in Annex 3. The largest gaps are: no action to follow or prepare a path, no way to read a record or a set that is not in the picture, and no notice that a person has taken over. *"It needs no new power in the engine"* and *"it is loaded ahead"* cannot both be true. Loading ahead of a known path **is** engine work. Say so and add it.

**B11. The line of time is not designed.** The owner calls smooth time and scale the CORE. Scale has a fixed ruler of 205 doublings with both ends defined. Time has no such page. From one second to the age of the universe is about 59 doublings, and an even slider of 1,000 pixels gives 13.8 million years to each. *Fix:* give time its own ruler: the range of paces, how a drag maps to dates at each magnification, how an exact date is entered, and what "today" is in a release. Milestone 1 already needs *"set the date and the pace"*.

**B12. Turn the budgets into limits for content.** At one power of ten a second, 3.3 levels pass each second. At 2.4 MB a second that leaves **24 KB for each tile, all layers together**, with 30 tiles in view. A full descent of 19 levels lasts 5.7 s and can bring 13.7 MB. The design never says this, and the cook needs it. Note too that "a few dozen tiles" is 30 at best and about 100 just before a change of level.

**B13. What the rig can and cannot see.** Chrome rounds each time to 0.1 ms, so a dozen passes can hide about a millisecond. On Apple's chips passes overlap, so their sum is not the time of a picture. The browser's own frame signal says when work was scheduled and not when it was shown. No browser reports memory in use on the chip. *Fix:* time the whole picture as well as each pass, over many pictures. Call promise 8 a ledger of our own allocations. Build test devices from core features only: the software chip here offered several texture compressions and other options that no single real laptop has together.

**B14. What a release pins.** *"A link made today still opens the same picture after a correction."* The picture also depends on shaders, looks and engine code. Either every old engine build is kept forever, or an old link shows old facts drawn by a new hand. The promise also conflicts with withdrawing something for legal reasons. And "a page that comes out the same keeps its name" needs a cook that gives the same bytes on every machine and after every tool update. *Fix:* say what a release contains, allow a withdrawal that leaves a marked gap, and pin the versions of the cook's tools.

**B15. Poles and headings.** The design never mentions the poles. "North is up" turns wildly near one, and no single heading fits a whole sphere. The second design says so, and the point was dropped. The text also says both *"one heading"* and *"props for the headings"*. *Fix:* one heading for each region, written in its recipe, with a stated rule within a few degrees of the poles. Use "heading" in the singular throughout.

**B16. Make the second world hostile.** It proves that names are absent, and not that assumptions are. *Fix:* give it two suns, no moon, a backward spin, a radius a tenth of the Earth's, a town on a pole, a happening one tick long, three bodies that become one, and names in Arabic and Chinese.

**B17. Rights and doubt are missing from recipes.** A recipe lists sources but no licence. That is needed at once. CShapes, which the second design cites for borders, forbids commercial use and binds derived works. Cliopatria and the 1.8-billion-year plate model allow both with credit. *Fix:* make rights a required field, and let the cook refuse incompatible mixes. How sure a thing is should reach the picture. It is asked for in recipes and then appears in no stage and no promise.

**B18. The proof of cover must be local.** Cut at every start and end across a city, 1.2 million lives and 20 cuts in scale give 48 million pieces, and each crossing also needs two drawings. *Fix:* prove each page alone, and have parents check only that their children's proofs fit together. Draw one crossing for each **kind** of join, plus a random sample.

**B19. The first ten changes.** Right in spirit, with four changes of order and content:

- Change 5 (the chip layer) must come before change 4 (the rig), which needs it.
- The directory and page header must come before the cook (7).
- The limits file and gates belong in change 1.
- The second world is promised *"from the first milestone"* but is not in the ten. Add it to change 9.

---

## 5. C. Later, or minor

- **C1.** The plan says Firefox draws WebGPU *"on Apple-silicon Macs with macOS 26"*. Since Firefox 147 (13 January 2026) it does on every supported macOS. Chrome on **Windows with an ARM chip** is still behind a flag, so the Windows laptop must be x64.
- **C2.** The zoom *"glides through empty powers of ten"* (refinements) contradicts *"On guided journeys only"* (choices). Keep the second.
- **C3.** *"Never fetched twice"* is false once a fixed room has to drop something. Say "not fetched again while it is held".
- **C4.** The scan for names will misfire. Real towns are called Page (Arizona) and Index (Washington). Scan for full ids with a prefix, in quoted text only.
- **C5.** A black hole and a neutron star are listed under the Surface stage, *"tiles of a sphere"*. A black hole has no surface, and bends the light of what lies behind it. The owner names both. Give the bending of light its own limits before milestone 3.
- **C6.** Sentences that read as established but are not: *"Four are enough"*; *"A few dozen specimens should be enough to cover every material"*; *"That is how maps on the web stay smooth on any machine"*; *"Most of this costs nothing to know"*. Mark them as expectations.
- **C7.** A mark held for half a second depends on history. Define it from date and pace (shown while the date is within half a second of the happening at this pace). It then obeys promise 1.
- **C8.** A stop in a story gives dates, a pace **and** the length of each leg. Any two fix the third. Browsers also block sound until a person clicks.
- **C9.** A cue *"may name a small program"* and stories are *"open to everybody"*. A stranger's program in the page needs a sealed frame. Decide before milestone 6.
- **C10.** Cloudflare, one candidate host, may fetch 1 MiB from storage for a far smaller range. Test 128 KiB pages cold before choosing pack sizes.
- **C11.** The nightly run need not be a Mac. GitHub also rents Windows and Linux machines with a graphics card, for a fee.
- **C12.** Add a setting for reduced motion, keyboard control, and a rule for a hidden tab.
- **C13.** *"A rule in the checks forbids waiting"* cannot find every wait by reading code. Pair it with a run in which shaders and data are made slow.

---

## 6. D. Simplifications and cuts

- **D1. Two drawing programs, not four.** By the design's own table, Deep space, System and Specimen all turn freely and draw points, balls, clouds and lines. Atoms are balls and an electron cloud is a cloud. Build one "turned" stage and one "ground" stage. Keep the four names as settings. It removes one join from the engine and most of a stage from milestone 1. This is the largest saving on offer.
- **D2. One surface kind on the chip.** "Map on a globe" and "Ground" are the far and near levels of one pyramid. Two paths invite the very join the design wants gone. Keep two recipes for authors.
- **D3. Define a clip as swarms, clouds and bodies with keys in time**, not as a drawing path of its own.
- **D4. One kind of shadow first.** Start with the small depth picture from the Sun near by, and plain shading from slopes far away. Add the 30 million height reads only if far relief looks wrong. The trial can still time them.
- **D5. Levels in time only for maps, clouds and clips.** What repeats has a formula, and entries have a summary.
- **D6. One clock instead of named stretches** (A6, fix 5).
- **D7. Postpone WESL.** Its own site names its edition `2026_pre`. Plain WGSL joined by the cook is enough until looks are opened.
- **D8. Postpone the nightly Mac run** until milestone 2. The measure laptops can draw the photographs through the rig.
- **D9. Let Firefox report but not block** until its worker support is complete.
- **D10. In milestone 2, build the Spotlight, lens and story as plain tests** of the actions. Polish them later.

---

## 7. E. Questions that only the owner can answer

- **E1.** Where nobody knows what the ground looked like, may Omnia show a **typical** landscape, marked as typical? Or should it say that nothing is known at this scale? (A5. I recommend the first.)
- **E2.** You asked to centre on the star that becomes our galaxy's black hole. The design declines, because no source identifies one, and shows an example instead. Do you agree?
- **E3.** When you click the Earth from the Solar System, should the picture centre on the Earth at once, or keep the Sun in the middle until you go in?
- **E4.** Standing over Rome and going back 100 million years, do you stay at that spot on the globe, or ride with the piece of land?
- **E5.** Is 1280 × 720, enlarged, acceptable on an M1 Air if ink and names are sharp? And which exact Windows laptop? (It must have an Intel or AMD chip.)
- **E6.** Is a flat, parallel view acceptable in space too, at least at first?
- **E7.** When two bodies merge, does the chosen thing carry on as the larger one, or does the view say it has ended?
- **E8.** Will Omnia ever charge or carry advertising? That decides which data may be used.
- **E9.** Must an old link show exactly the same picture for ever, or the same facts drawn by the newest engine?
- **E10.** May the pace of time follow what there is to see, until a person sets it? The old vision says yes. The design says a set pace never changes, and does not say what happens before one is set.

---

## 8. Requirements coverage

| Message | Requirement | Standing | Where, and what is missing |
|---|---|---|---|
| 1 | A solid custom engine that others fill without knowing it | Partly met | Ten kinds. The author's layer is missing (A8) |
| 1 | Proposed targets not treated as measured | Met | Said in both documents. A few sentences overstate (C6) |
| 2 | Only certain objects at the centre | Met | "How a person moves" |
| 2 | Same angle for everything on the Earth | Met | Fixed tilt. Poles and headings open (B15) |
| 2 | Simple, consistent movement | Partly met | Click has two answers, angles have no frame (A1) |
| 2 | Black hole, neutron star | Partly met | Listed under a stage that cannot draw them well (C5) |
| 2 | Cheap domains, clever transitions | Partly met | Good rules. Method and frames undecided (A1, B5) |
| 3 | FACT: 2.5D sphere, only certain spheres | Met | Throughout |
| 3 | A tree of nodes (an idea) | Met | Data and not code |
| 4 | Empty repository, no existing code | Met | The collision may return as an asset, which is allowed |
| 4 | Always zoom, Planck length to universe | Partly met | Ruler yes. The middle is empty nearly everywhere (A5) |
| 4 | Always across time, Bang to now | Partly met | Any date opens. No ruler for time (B11) |
| 4 | At the Bang, only the Bang | Met | The root |
| 4 | The first star that becomes our black hole | Changed, with a reason | Needs the owner's yes (E2) |
| 4 | Things become choosable as they form | Met | The tree by date |
| 4 | Time moves at any parent scale | Met | Promise 5 |
| 4 | Zooming in shows the Earth at that date | Met | Promise 1, once its test is repaired (A1) |
| 4 | A node loads only when close and clicked | Met | A small first page loads on the click |
| 4 | Watch the Earth and Moon form, and slide to today | Partly met | Clip to tiles is unchecked (B4) |
| 4 | Warm Earth, plates, animals, ice, borders from orbit | Partly met | Drift is not blending (B1). Animals only through a lens |
| 4 | Stop, zoom into a place, fixed 2.5D at that date | Met | Surface stage |
| 4 | Shadows move, cheaply | Met by other means | Worked out live, allowed by "whatever you think is best" |
| 4 | Smooth, one universe | Partly met | A2, A7, B5 |
| 4 | Surface to material to molecule | Partly met | Good chain. No way back out by link (A1) |
| 4 | Efficient, cheap and amazing to look at | Not yet shown | No trial covers it before milestone 4 (A7) |
| 4 | Improve the picture | Met | Six refinements, all useful |
| 5 | It just works for whoever makes assets | Partly met | A8, Annex 2 |
| 5 | Time and scale always smooth and open | Partly met | A2, A5, B11 |
| 5 | The constraints stay | Met | Design and plan |
| 6 | A "too fast" look, sharp again when slowed | Partly met | Right idea. The rule overruns the line (A2) |
| 6 | Different insides for life and for materials | Met | "Into matter". The specimens are few and shared |
| 6 | A Spotlight tile | Partly met | Cannot read what is not in the picture (B10) |
| 6 | Migration paths and a tree of life | Partly met | No place for a tree of descent (A8, B10) |
| 6 | The universe tells what is hovered, clicked, seen | Met | Seven notices, a few missing (Annex 3) |
| 7 | Stories: path, music and tile, by anyone | Partly met | No action to follow or prepare a path (B10) |
| 8 | All of that sits on top | Met | Except loading ahead, which is engine work |
| 9 | The engine knows no important points | Met | Rank as data, two worlds. Make the second hostile (B16) |
| 9 | Add, edit and remove with no redesign | Partly met | Neighbours change too (B2). Happenings need a record (A8) |
| 10b | Short lives near people, long lives far out, both efficient | Partly met | One mechanism, rightly. Two groups are too few (B6) |

---

## 9. Verified, and not verified

**Read.** All of `owner-requirements.md`, `01-design.md`, `02-build-plan.md`, the four second-design documents and its brief. In the Astra report, most of chapters 1 to 9, 12 and 14 and the first half of 11. I did not read chapters 10, 13 or 15. I read most of `03-earlier-notes.md` and of the background files, and did not open `old-repo-laws.md`. The second design's `checks.py` is not in the folder, so I redid its numbers myself.

**Arithmetic redone, and correct in the documents.** 61.7 powers of ten and 205.08 doublings; 19.09 m and 7.46 cm at level 19; 53.7 m on the short side at 720 pixels; 16,667 years a picture; 1,024 years between neighbouring 32-bit numbers at 13.8 billion; 29.5 million reads; 2.39 m for 32 steps; 571.5 m of shadow; 313 lists and 1.57 MB; the 1,830 km limit for the edge of the Earth.

**Arithmetic of my own, with assumptions stated beside it.** The line in A2, the directory in A3, the storage in A5, the drift in B1, the city in B6, the tile limit in B12.

**A small test here.** Headless Chrome 159 on this machine (2 processor cores, no graphics chip) drew WebGPU on its software chip. A pass of 32 height reads for each of 921,600 pixels took about 0.2 s, and four runs gave the same bytes. So the plan's photographs at every change are practical. This says nothing about the speed of a real chip.

**Checked on the web, 27 December 2026** (some pages were read from stored copies a few days or weeks old).

| Fact | Source |
|---|---|
| WebGPU by browser and system. Windows on ARM behind a flag in Chrome | [GPUWeb status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), edited 2 October 2026 |
| Firefox on all supported macOS with Apple silicon | [Firefox 147 notes](https://www.firefox.com/en-US/firefox/147.0/releasenotes/), 13 January 2026 |
| 32 bytes a pixel, 8 storage buffers, and the cost of each format | [W3C WebGPU](https://www.w3.org/TR/webgpu/), 16 November 2026 |
| WebGPU on OffscreenCanvas | [Can I use](https://caniuse.com/mdn-api_offscreencanvas_getcontext_webgpu_context), undated |
| Chrome's timer rounds to 0.1 ms | [Chrome for Developers](https://developer.chrome.com/docs/web-platform/webgpu/developer-features), 3 June 2025 |
| Three flashes a second, Level A | [W3C, criterion 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), undated |
| WESL's state | [wesl-lang.dev](https://wesl-lang.dev/llms.txt), undated |
| GitHub machines with graphics cards | [Larger runners](https://docs.github.com/en/actions/reference/runners/larger-runners), undated |
| Ranges fetched in 1 MiB steps | [Cloudflare](https://developers.cloudflare.com/cache/reference/range-requests/), undated |
| Licences | [CShapes](https://icr.ethz.ch/data/cshapes/), [Cliopatria](https://zenodo.org/records/13363121), [1.8-billion-year model](https://zenodo.org/records/13628813) |

**Are the proposed limits plausible?** My judgement, not a measurement.

| Limit | Judgement |
|---|---|
| 13.5 ms of chip time at 1280 × 720 | Plausible for the ground on an M1. Doubtful for a full disc of gas on an older Intel chip. The choice of Windows laptop decides it |
| 30 million height reads | 1.8 billion a second. Plausible, and not needed at first (D4) |
| 512 MiB on the chip, 256 MiB in the page | Plausible on 8 GB. Can only be counted by us and not read |
| 2 ms for the brain | Plausible for hundreds of tiles, not for thousands of things one by one |
| 2.4 MB a second, 128 KiB first page | Consistent. The first page takes about 165 ms with one round trip and unpacking |
| 50 ms from input to change | Tight. Needs the thread decision in A4 |
| Never above 33.4 ms | Not attainable as written (A6) |

**Not verified.** Any speed on a real chip. Whether the ink holds still. Whether prepared averages look right. How many specimens are needed. The survey figure for Safari and the open Firefox pull request that the plan cites. How the already-built collision could become a clip.

---

## Annex 1. The fifteen promises

| No. | Does the test prove it? | Can it be built? | Change |
|---|---|---|---|
| 1 View alone | No. The three routes end at different views | Yes, once settled pictures exist | Fix the end view, compare settled pictures, state a tolerance (A1, A6) |
| 2 Never lost | Mostly. Merging and splitting are not covered | Yes | Add both (B4) |
| 3 Always in and out | Proves something is declared, not that it is worth seeing | Yes, if local (B18) | Limit stretching, add "not here yet" (A5, A6) |
| 4 Crossing matches | Only across scale, and no tolerance is given | Needs a drawing part outside the cook | A4, B4. Use 0.25 pixel from the second design |
| 5 Parent alone | Yes | Yes | None. The best test here |
| 6 Exact time | Yes | Yes | Specify time first (A6) |
| 7 Something true | Impossible as worded | Yes, when reworded | A6 |
| 8 Fixed room | Only our own count | Yes | Say so (B13) |
| 9 Nothing waits | In part | Yes | Add runs with slow shaders and data (C13) |
| 10 Everything an action | Weakly | Yes | Let the page import nothing but `act` |
| 11 Tells what it shows | Yes | Yes | Add the missing notices (Annex 3) |
| 12 Any pace | Not at the stated cost | The slow average, yes | A2 |
| 13 On top needs nothing new | Yes, and it would fail today | Yes | B10 |
| 14 Names nothing | Names yes, assumptions no | Yes | B2, B16, A3 |
| 15 Change costs change | Yes | Yes | Allow for pages dropped from the room (C3) |

**Promises that are missing.**

- **Places hold still.** The design has a paragraph on precision and no test. Use 0.1 pixel from the second design.
- **Lines hold still** through a zoom and a change of level.
- **No light is counted twice** in a crossing.
- **No flashing** beyond three a second over a large area.
- **A guess looks like a guess** in the picture.
- **A lost chip comes back**, within 3 s of getting a device again.
- **Smoothness itself.** It is in the plan's limits and not among the promises.

---

## Annex 2. Eight recipes in outline

| Subject | What the author should have to say | What forces them to know the engine today |
|---|---|---|
| A river | Course, width, depth and flow at each date; colour of the water; what the banks are; sources | Splitting it into four kinds. That it cuts into tiles made by others (B2). Whether its course slides or jumps between dates |
| A building in Rome | Footprint, height, style, parts and materials; built, altered, burnt, pulled down, each with a date and how sure | Little. This fits well. They need a way to say "made-up houses give way here", and what stands before and after |
| The Earth–Moon collision | The model run it comes from; the bodies before and after; what came from what; hours from contact; the date of contact and its doubt | What a clip contains, and how often to give a state. When clip becomes tiles. There is nowhere to record descent |
| The birth of Saturn | Its orbit, growth and rings by date; the gas it draws in | The disc belongs to the Sun's cloud. Without "replaces" (B2), either the gas is drawn twice or somebody edits the other recipe |
| The asteroid | Track, size and speed; crater; fires, dust and cold as maps over months and years; sources | Whether a clip may play on the ground. At least four kinds. Hours of impact inside millions of years |
| A great extinction | Its span, what died and where, how sure; links to causes that are only proposed | It has no picture of its own, so no kind fits. It needs the happening record (A8) |
| Migration and the tree of life | Routes with dates and doubt; which species came from which | Routes are Lines while a lens lays *"sets of data"*. Descent has no place, so it fits no set |
| A story | Stops, words, music with rights, what to mark | Little. Remove either pace or leg length (C8) |

---

## Annex 3. What the layer on top still needs

| Needed by | Missing |
|---|---|
| A story | **Actions:** follow a path to a clock given from outside; prepare a path; stop. **Notices:** a stop was reached; a person took over; the path is ready |
| The Spotlight | **Questions:** read a record by its id; what can be chosen at this date; where on the screen a thing is now, so a card can point at it |
| A lens | **Questions:** read a set by place, date and tag, and a tree of descent. **Actions:** mark many things at once; show Lines as well as sets |
| A guide or agent | **Question:** what changes next at this width. **Notice:** what can be chosen has changed |
| Honesty in the page | **Notices:** this is an average, or an example, or typical; the chosen thing is not there yet, is gone, or has merged |
| Any listener | A limit on "In the picture", which could list thousands of houses for every picture. Send changes only, in order of rank |

**Described as on top, but really engine work:** loading ahead for a story, holding a path to a sound clock, and the ring of light that marks a thing.
