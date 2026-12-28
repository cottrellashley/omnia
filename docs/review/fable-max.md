# Review of the Omnia engine design and build plan

> **A record.** This is one of three independent reviews made on 27 December 2026, of the design and the build plan as they then stood. Its ten blocking fixes have been applied. See [README.md](README.md) first. The file names it uses are those of the review pack, which is not in this repository.

Reviewer: Fable 5.2, max effort · 27 December 2026 · written alone, without sight of any other review.

Under review: `01-design.md` ("the design") and `02-build-plan.md` ("the plan"). Standard: `owner-requirements.md`.
Quoted sentences come from those two files unless another file is named. Nothing here was measured on a
graphics chip. Where I give a cost or a size that is not a recomputation of the documents' own arithmetic, it
is my estimate and is marked as one.

---

## 1. Verdict

**Start after the blocking fixes.**

The architecture is right for the owner's constraints, and I found no part that cannot be built in WebGPU on
the two measure laptops. The two documents are not yet something a team of agents can build from without
inventing the hard parts themselves: the central type (the view) is wrong as written, the look has no
engineering design and is first costed at milestones 3 and 4, the real count of drawing paths and crossings is
not written down, the author's interface is not the ten kinds, and the plan hands "the engineering detail" to a
second design that contradicts this one. All five are fixes on paper, a few days of work and no research, and
they are far cheaper now than after agents have built on them side by side.

---

## 2. The five findings that matter most

1. **The largest risk is retired last (A2).** The first engine failed on its look. The handover's first lesson
   is "Finish one picture first… Then measure that, and build the engine that it needs." The plan answers with
   three stills that "any tool may make" and "Four first trials on plain shapes". No moving, inked picture is
   timed on a laptop before milestone 3 or 4, and the one risk that shows only in motion (lines that pop when
   the level changes) is listed as retired by a still.
2. **A view is not five things (A1).** By the design's own later sections a picture also depends on the pace,
   the layers of a lens, the marks, which substance the pin lands on, what the pin follows, and a beat. What
   the two angles are measured against in each stage is never said. Change 3 freezes this type, and promise 1,
   every link, every photograph and every stop of a story stand on it.
3. **"Ten kinds, four stages, one way of crossing" understates the engine (A3).** Kinds are drawn in several
   stages, so there are about eighteen drawing paths and not ten. There are about ten sorts of crossing in
   scale and not three. Crossings along time (a body that gains a surface, a cloud that becomes a system, a
   thing that ends while it is chosen) have no rule and no test, although the owner's core is that time is
   always smooth.
4. **The author's interface is not the ten kinds, and happenings leave traces on shared ground (A4).** A river
   is not a kind. Either its author learns which part is a line, which is ground and which is "a prop for its
   water", or something expands "its course, its width and its flow" into four kinds, and that something is
   missing from the design. An impact, a river and a building each change tiles that another recipe owns, so
   promise 14 is false as worded.
5. **Fast time cannot be built as written, and as written it allows flicker (B1).** "It is an average of the
   finished look" and "prepared as levels in time… each one the average of the keys below it" contradict each
   other wherever the view can turn. The owner asked for less: a designed "time is moving too fast" look. A
   fade that begins at 18 cycles a second also lets day and night flash the whole screen 3 to 18 times a
   second, the range that the web's accessibility rule on flashing forbids.

**What is sound, and should not be reopened.** I checked each of these against the owner's words, the
research and the second design, and would build on them as they stand.

- Zoom deepens what is chosen and a click chooses. The chosen thing is kept apart from the pin. The width and
  the date are never changed for the person. This is the best idea in the design and it answers the owner's
  message 4 exactly.
- The fixed ruler, with labelled diagrams at both ends, and "always" as a check that the cook runs.
- One surface from orbit to a street, with a parallel view at one tilt. In a parallel view flat ground has one
  scale on the screen, so one level of tiles is a sound starting rule. Precision is easy in this design: each
  node counts from its own middle, and my check of 64-bit spacing node by node found no gap (section 9).
- A parent holds the outside of its children at every date, made by reducing the inside. This is what lets
  time run at any parent scale, and promise 5 tests it properly.
- Every entry carries its years, and whether a thing is there is settled exactly before anything is blended.
  The trial measured this idea at about 1 ms a picture for 463,259 things (page time only).
- A brain that ends in one plan, and a chip side that decides nothing. Every decision is a plain function with
  a slow, obviously right twin. This suits builders who have no graphics chip.
- Notices out, actions in, with the Spotlight, lenses and stories outside the engine. This matches message 8.
- The engine knows kinds and never things, with a second, made-up world from the first milestone.
- Milestone 1 as one thin thread through everything before any stage is made rich.
- The documents are honest that nothing is measured. I list the few sentences that slip in C14.

---

## A. Blocking

These are changes to the two documents. None needs code, a laptop or the owner's hardware.

### A1. Define the view. It is not five things

**Where.** Design, "How a person moves": "So a view is five things: what is chosen, two angles, a width and a
date." and "The picture follows from the view and from nothing else, so any view can be written as a link,
opened directly, and drawn again in a test." Promise 1: "A picture follows from the view and the release
alone".

**What is wrong.** The design's own later sections make the picture depend on more.

| Also decides the picture | Where the design says so |
|---|---|
| The pace | "A picture shows the time it covers." At a million years a second the Earth is a ring |
| The layers of a lens | Notice "The view" lists "the pace, the stage and the lens". "Sets of data… are layers on the same tiles, chosen by the lens" |
| Marks | "mark the thing it speaks of, with a ring of light in the picture" |
| Which substance the pin lands on | "A pixel that looks through air, water or glass has more than one thing behind it, so the pin says which" |
| What the pin follows | "In space the pin follows a body. On a surface it follows a place. Following one piece of matter through time is offered only where a source can trace it" |
| A beat | Specimens "move on a beat, in prepared loops". If the beat is the clock on the wall, the same view gives different pictures. The handover lists exactly this as a fault of the trial |
| Whether loading has finished | "Load changes how fine a picture is". Promise 1 can hold only for a settled picture. The earlier notes had two ways to draw, `live` and `settled`. Here only a notice called "Settled" and the plan's photographs ("Each is drawn settled") remain, and promise 1 does not say which it means |
| The size of the picture and the quality in force | "A laptop that cannot hold the limits gets a named lower quality" |

Two more things are never said.

- **What the two angles are measured against.** In the System stage "Turn it" must mean a direction in space
  that does not spin with any planet. On a surface the two angles are a place, which spins with the body. At
  one hour a second the Earth turns 15° a second. So across the crossing from System to Surface the eye
  changes from standing still in space to riding with the ground, while time runs. "Same place, same turn,
  same phase" cannot be met unless the design says how the frame of the angles eases from one to the other.
- **What happens to the angles when the chosen thing is not there.** "The width and the date do not move."
  The angles are not mentioned. Promise 2's test does not check them.

**Why it matters.** Change 3 is "The contract: the view, centres and frames." An agent will implement five
fields. Links, photographs, saved plans, story stops, the rig's journeys and the test of three routes are all
values of this type.

**Fix.** Replace the two sentences with a definition, and add it to the first contract.

> A view is: the release; what is chosen; the pin (what it follows: a body, a place or traced matter; the
> frame that a place is fixed in; two angles; and which substance on the line of sight it lands on, by default
> the first that hides what is behind it); a width; an exact date; a pace; the layers shown; and the marks.
> A picture follows from the view, the size of the picture, the quality in force and the phase of the beat. It
> is promised only when it is settled. A live picture may be coarser and never shows another date.

Add one row to the table of stages: what the two angles are measured against (the parent's frame for Deep
space and System, the body for Surface, the sample for Specimen). Add one crossing rule: "The frame of the
angles eases from the outer frame to the inner one across the overlap, as a function of the width alone."
Add to promise 2: "the angles return when the chosen thing exists again."

**Test to change.** Promise 1 becomes: 1,000 random settled views, each reached by three random routes,
give plans that are equal field by field. That needs no graphics chip. Pixels are compared on a few. Three
hand-picked routes to one instant is a much weaker test than the "hundred paths" of the earlier notes and of
gate 12 in the research.

### A2. Give the look an engineering design, and time it in motion in milestone 0

**Where.** Plan, milestone 0: "The look, on paper | Three stills and the written rules of the ink", "The
stills are a target and not code, so any tool may make them.", "Four first trials on plain shapes: filling
pixels, drawing many copies, reading bricks of gas, reading heights for shadow", "The four trials replace
guesses: the limits file is written from their numbers." Risk table: "Inked lines crawl or pop when a level
changes | The still of the town in milestone 0, then the town of milestone 4". Design, "Four stages draw
everything": "Light, the inked look, tone and names are then worked once, the same for all four."

**What is wrong.**

1. A still cannot retire a risk that exists only in motion.
2. Timing plain shapes is the mistake the handover names: "I compared engines on plain boxes, which says
   nothing about what the final look costs."
3. A still made in any tool may be a picture the engine cannot draw in 13.5 ms at 1280 × 720 on integrated
   graphics. The owner would then approve a target nobody can hit.
4. The design never says where the ink is made. "Worked once, the same for all four" puts it on the screen
   side, computed from the shared picture. The plan's fallback is the opposite: "Lines tied to the thing and
   not to the screen". The handover says why this matters: "Its strokes lie on the screen and not on the
   things, so they slide when the view moves." The two answers need different contents in the shared picture,
   different work from the cook (strokes for each level, with a match between a level's strokes and its
   parent's), and a different way to blend a crossing.
5. "The whole picture is always drawn at one level of it" makes a change of level a whole-screen event. At
   one power of ten a second there are 3.3 changes of level a second. "Detail is drawn for each level, as a
   map-maker does it" means each level may be a different drawing. Without a rule, a zoom is a dissolve
   between drawings three times a second.
6. The limits are set at 1280 × 720. The panel of an M1 MacBook Air is 2560 × 1600, which is 4.4 times as
   many pixels. Ink and names drawn at 720 lines and stretched will be soft. The design has no rule for
   which parts are drawn at the size of the screen.

**Why it matters.** The owner's bar is "amazingly visual to look at (just like the earth moon colition you
built)". The research calls the street the tightest frame. The plan first times a rich town at milestone 4.
If the look costs twice the limit, every milestone before it was built to the wrong budget.

**Fix in the plan.** Milestone 0 gains two golden frames in motion. They are throwaway WebGPU pages, run
through the rig on both measure laptops.

- **A town at the fixed tilt, with the ink.** It zooms through at least three changes of level with tiles
  withheld for one second, drags the date across the birth and the end of one building, and moves the Sun.
- **The disc of the Sun**, at rest and at speed.

Each is timed pass by pass at 1280 × 720 and at the size of the laptop's own screen. The limits file is
written from these numbers. The four plain trials stay, as calibration. The exit of milestone 0 changes from
"the stills are approved" to: the owner approves the two films on a measure laptop, and the town film meets a
number for stroke stability. Gate 5 of `Tests.md` has one ready: "Persistent stroke residual p95 ≤0.5 px plus
zero unexplained hero-stroke jumps over 1 px."

**Fix in the design.** Add a section "The look" that decides four things.

- Where strokes live. I recommend: strokes belong to things and tiles and are prepared by the cook for the
  fixed angle; only outer outlines come from the picture of identities.
- Bands and levels. A drawing changes only at a band (a mark, a built-up shape, blocks, houses: four bands
  over nineteen levels). Between bands, a finer level refines the same drawing.
- How a band change is drawn. The finer strokes grow out of the coarser ones by a match the cook prepares. It
  is not a dissolve.
- Sizes. Colour and light at the inner size. Ink and names at the size of the screen.

### A3. Write down the real scope: kinds by stage, and every crossing in scale and in time

**Where.** Design: "Each has one path through the cook and one path on the chip", "Four are enough", "a kind
is added by a written decision, in one stage and one path of the cook", "The collision that made the Moon is
a clip on the System stage", and the summary's "four small stages and one way of crossing between them".
Plan, milestone 1: "The four stages, plain… Every crossing is drawn from both sides and compared".

**What is wrong, first: kinds are used in more than one stage.** The table of stages gives the Surface stage
only "maps… heights, cover and props". The rest of the design needs, on a surface: crowds and ships (Swarm:
"stars, galaxies, rubble, people"), air and a veil of dust (Cloud; a Body "gives it air"), borders and routes
(Lines), an impact or an eruption (Clip), and sets of data. A swarm of galaxies seen from any side and a
swarm of people on tilted, shadowed ground are different paths on the chip. From the design's own examples I
count these cells.

| Kind | Deep space | System | Surface, far | Surface, near | Specimen | Paths |
|---|---|---|---|---|---|---|
| Map on a globe | | | yes | | | 1 |
| Ground | | | | yes | | 1 |
| Prop | | | | yes | | 1 |
| Body | as a mark | yes | | | | 1 |
| Swarm | yes | yes | | yes | | 3 |
| Cloud | yes | yes | yes | | | 3 |
| Lines | yes | yes | yes | yes | | 3 |
| Clip | | yes | yes | | | 2 |
| Specimen | | | | | yes | 1 |
| Set of data | | | yes | yes | | 2 |
| | | | | | **Total** | **18** |

**Second: there are about ten sorts of crossing in scale, not three.**

| No. | Crossing in scale | In the design? |
|---|---|---|
| 1 | The diagram at the top of the ruler, and Deep space | Named, not as a crossing |
| 2 | Deep space into Deep space (our part of the universe into a galaxy) | Implied |
| 3 | Deep space into System | Yes |
| 4 | System into System (a star's system into a planet with its moons) | Implied |
| 5 | System into Surface (a mark grows into a globe) | Yes. Change 10 |
| 6 | Surface far into Surface near (the turn to the tilt, and things appear) | Called "no join". It is still a change of what is drawn |
| 7 | Surface into Specimen | Yes, "designed" |
| 8 | Specimen into Specimen (five or six rungs) | Implied |
| 9 | Specimen into the diagrams at the bottom | Named |
| 10 | Deep space or System straight into a Specimen, where nothing is chosen and the zoom enters gas | Required by "zooming in still leads somewhere". Never described |

**Third: crossings along time have no rule.** "A body gets a surface of tiles only once it has a stable one.
In the hours after the collision it is drawn from its clip." A person who holds a place at 100 m across and
drags the date over that moment passes from the Surface stage to a clip on the System stage. No rule covers
it. The same is true when a cloud becomes a system, when a thing is born or ends while it is chosen and
close, when two things merge, and at 380,000 years when the specimen under the pin changes from plasma to
atoms at a fixed width. Promise 4 films a crossing only "going in, coming out". The cook's check finds holes
in what is covered. It cannot see a jump between two pictures that are both covered. The second design has
the rule that is missing here: "Keep its physical mesh or field until the globe approximation visibly matches
it."

**Fourth: the blend is not defined.** "In the overlap the two are blended part by part, with shares that add
up to one." The shared picture holds "which thing is under each pixel". An identity is a whole number and
cannot be blended.

**Fix.** Add the two tables above to the design, corrected by the designer, and a third for time.

| Crossing in time | Rule to add |
|---|---|
| A thing is born or ends while chosen | Far out its mark appears or goes at the exact tick. Close in, the view shows what it came from or what lies round it, and the angles are kept for its return |
| A happening hands over to a stable form (clip to surface, cloud to system) | An overlap in time, as in scale: the cook prepares both for a stretch of dates, draws both and compares them |
| Things merge or split | The recipe says which successor a chosen thing passes to. With no answer, the parent |
| The substance under the pin changes with the date | Exact cut, with the specimen marked as changed. Tested at one tick before, on and after |

Decide the blend in one sentence: identity and depth have one owner at each pixel; colour is blended after
light. Say whether the owner changes along a moving edge or by a fixed pattern, because the ink reads
identity.

**Tests to change.** The tiny worlds must hold one of every row of all three tables. Promise 4 adds: "filmed
with the date run forward and back across every birth, end and change of stage, at three widths."

### A4. Say what an author really fills in, and how one recipe acts on another's ground

**Where.** Design, "The ten kinds of asset": "Whoever adds an asset of one of these kinds fills in a recipe
and writes no engine code." and "A river uses four of these… Whoever adds the river gives its course, its
width and its flow at each date, and nothing about the engine." Diagram title: "Adding a happening rebuilds
its own pages and its marks above, and no code". Promise 14: "Adding and then removing a happening changes
only its own pages and the marks its parents hold, and every other page keeps its name". Plan: "A stranger
adds one asset of each kind, among them a river", and the author "brings… A model or pictures for the fixed
angle".

**What is wrong.**

1. **A river is not a kind.** If the stranger adds "one asset of each kind", the river's author files a
   line on a map, a change to the ground, a prop for the water and a link to a specimen, and must know which
   is which. That is knowing the engine. If they give only course, width and flow, something turns those
   into four kinds. The design has no name and the repository has no folder for it. The second design saw
   the difference: "Distinguish the convenience of adding a new river from the engineering of representing
   rivers for the first time."
2. **Happenings and things change ground they do not own.** A river cuts its bed into terrain tiles. A
   building flattens the ground under it. The asteroid leaves a crater in the Earth's maps and heights from
   that date on. The birth of Saturn opens a gap in the Sun's disc. The design lets one thing act on another
   only by light: "Other bodies still act through their marks." So either the author of the asteroid edits
   the Earth's recipes by hand, and "adding a happening" is three edits, or the cook joins them and promise
   14 is false.
3. **"Pictures for the fixed angle" hands the rig to the author.** To paint a picture with depth for the
   engine, an author must know the tilt, the heading, that the view is parallel, how many pixels a metre
   gets at each level, and that light must be left out.
4. **The design relies on things that are none of the ten kinds.** A labelled diagram (used at the top of
   the ruler, at the bottom, and "below what has been measured"). A ribbon on the ground with a width in
   metres (a river, a road, a wall; "Lines" keep "their width on the screen"). Typical things placed by rule
   where no record exists (a forest, the houses of Rome in AD 800; the handover: "Only the buildings that
   stand today are records").

**Fix.**

- Add a layer above the kinds. "A template turns what an author knows about one sort of subject (a river, a
  road, a building, a town, a forest, an impact, a planet, a life) into recipes of the kinds. A template is
  data and cook code, lives in `kit/`, is written by the builders, and arrives with a sweep on the bench and
  a trial by somebody who did not write it." The plan's test becomes "a stranger adds one subject from each
  template, and one bare asset of each kind".
- Add effects to the contract. "A recipe may declare an effect on its host or on a sibling, with years:
  carve, flatten, cover, veil, gap, crater. The cook applies effects in a fixed order and records what
  depended on what."
- Reword promise 14: "Adding and then removing a happening changes exactly the pages that the cook's record
  of dependencies predicts: its own, the marks its ancestors hold, the host's pages inside the place and
  years of its declared effects, and the indexes on its path. Every other page keeps its name. The cook gives
  the same names from the same inputs on any machine."
- Authors hand in models. The cook makes the form for the fixed angle. Hand-painted pictures become an
  advanced option with a template from the bench.
- Decide where a labelled diagram, a ribbon and placement by rule belong: inside an existing kind, or as
  kinds eleven to thirteen.
- Before the first contract names "the recipes that the thread needs", write the eight recipes of Appendix A
  out in full and give them to an agent that has not read the design. Whatever it has to ask is a hole.

### A5. One source of truth, inside the repository

**Where.** Plan: "The second design of 27 December, in `Omnia-Design/Engine.md` and `Tests.md`, holds the
engineering detail for each part and the pass numbers for each gate." and "Each exit is a gate of the second
design's `Tests.md`, which gives the numbers that count as a pass."

**What is wrong.** Those files are on the owner's disk and not in the repository. They also disagree with
the design under review, so an agent told to take its detail from them will build something else.

| Matter | `Engine.md` and `Tests.md` | The design under review |
|---|---|---|
| How surfaces are shaded | "Start with hardware triangle rasterization and forward shading plus depth and IDs… Measure an identity-first alternative on dense shots before adopting it" | "Every stage fills the same picture: which thing is under each pixel, how far away it is, which way it faces, what it is made of and what light it gives" |
| Ground tiles | "Tile the **projected view**", "one authored heading per local chart", seams and polar charts | One pyramid on the sphere, "at one heading", no charts, no poles |
| Scenarios | "release + scenario + exact date…" in every query | No scenario |
| Evidence | "Source, license, resolution, method, uncertainty…" | A source and how sure. No licence |
| Three routes | "≥99.9% of pixels within one 8-bit code value" | "What is shown, its dates and its levels are identical" |
| The long gap | "no application gap above 33.4 ms" | "Never above 33.4 ms" |
| Gate 5 | Run "across globe chart edges and at both poles" | No words for either |

The plan also keeps four lists that overlap: seven goals, fifteen promises, nine gates and eight risks. No
table says at which milestone each promise must first pass.

**Fix.** Change 1 adds `docs/gates.md`: one row for each promise, with its test, where it runs, the number
that passes, and the first milestone at which it must pass. Numbers adopted from `Tests.md` are copied in.
Each row of the table above is settled by a short decision note. The two sentences of the plan become: "The
design in this repository is the authority. `Engine.md` and `Tests.md` are sources."

---

## B. To fix within milestones 0 and 1

### B1. Fast time: build what the owner asked for, and add a rule against flashing

**Where.** Design, "When time runs too fast to show": "It is an average of the finished look.", "It is
prepared as levels in time. The cook keeps coarser levels in time as it keeps coarser tiles in space, each
one the average of the keys below it.", "If it gives none, the engine makes the average.", "As a first
target, motion keeps its strength up to 18 cycles a second on the screen and is gone above 30." Promise 12:
"Each picture matches a slow average of its span".

**What is wrong.**

1. The first two rules contradict each other wherever the view can turn (Deep space, System, Specimen). A
   finished look depends on the two angles, the light and the layers. The cook cannot average finished
   pictures for every angle. What it can average is keys: densities, positions, colours. That is the thing
   the first rule forbids, "averaging the two apart would invent a glow". The research shows how large the
   error gets: a flash of 10,000 that is hidden only while it flashes averages to a full unit of light that
   was never seen (chapter 14, example 3).
2. The owner asked for less. Message 6: "I'm prefectly HAPPY for us to define a 'time is moving too fast'
   visual for that artifact so say the cloud disk becomes a sort of blur-ish thing until we catch up".
3. The 18 and the 30 come from the research's test for false motion at 60 pictures a second. They are not a
   rule for comfort. At a town, day and night at 3 to 18 days a second alternate the whole screen between
   light and dark 3 to 18 times a second at full strength. The W3C's rule on flashing allows no more than
   three flashes in any one second over a large area
   ([Understanding SC 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html),
   updated 17 September 2025, read 27 December 2026). Snow that comes and goes with the seasons, and ice
   ages seen from orbit, do the same at other paces.
4. Promise 12 is tested on one scene.

**Fix.**

- Replace the first two rules: "Each kind has a look for speed, made by rule from what the cook knows. A
  track becomes a ring, brighter where the thing dwells. A turning thing becomes its average about its axis.
  Day and night become an even light. Many small changes become the summary of the level above. A happening
  shorter than one picture becomes a mark. A recipe may give its own instead. The look for speed is a
  designed stand-in. It must never show light where none could be seen, and it is not promised to equal the
  true average."
- Keep the third rule and add: "A change of brightness over more than a quarter of the picture is faded into
  its average from 2 cycles a second and is gone by 3. For a person who has asked their system for reduced
  motion, this holds at any size."
- Each track and each turning thing states its rhythm, or the cook works it out. The engine then compares a
  rhythm with the pace, which is arithmetic.
- Test with the research's gate 4: a wheel, an orbit, a lamp behind a door, smoke across a bright source,
  swept through 59, 60, 61 and 119 cycles a second, forward and backward. Add day and night at a town at
  every pace from an hour a second to a year a second, with a measured limit on flashing. Promise 12 keeps
  "costs no more than a picture at rest" and "no motion runs backwards". "Matches a slow average of its
  span" is kept only for the fixtures that have an exact answer.

### B2. Decide where the chip side runs. Promise 11 forces the answer

**Where.** Design: "The brain, in a worker". Promise 11: "A listener that stalls for a second delays no
picture". Plan, milestone 1: "A listener that stalls delays no picture." Neither says where the chip side
runs. The earlier notes had it in "The page at first".

**What is wrong.** The Spotlight, a story and a cue's "small program" run in the page. If the chip side also
runs in the page, a listener that holds the page's thread for a second stops every picture for that second,
because the browser cannot call the drawing code. Promise 11 can pass only if the engine draws from a worker
that has been handed the canvas, or if listeners run somewhere else. The documents choose neither. A second
point is unstated: a plan made in a worker and carried out in the page reaches the screen one picture later.

**Platform today.** A WebGPU canvas handed to a worker is listed as supported in Chrome and Edge from 144
(partial from 113) and in Safari from 26, and as partial in Firefox from 141
([caniuse](https://caniuse.com/mdn-api_offscreencanvas_getcontext_webgpu_context), read 27 December 2026).
Mozilla's tracking bug for WebGPU in workers is still open
([bug 1818042](https://bugzilla.mozilla.org/show_bug.cgi?id=1818042), last updated 17 November 2025). A
worker can be called once a picture in Chrome from 69, Firefox from 99 and Safari from 16.4
([caniuse](https://caniuse.com/mdn-api_dedicatedworkerglobalscope_requestanimationframe)).

**Fix.** In milestone 0 the rig runs every trial twice, in the page and in a worker with the canvas handed
over, in all four browsers, with a fault that holds the page's thread for one second. A decision note
settles it before change 5. I recommend one engine worker that holds the brain and the chip side (D6), with
the same code able to run in the page for a browser that cannot do it. The promise then names two faults
apart: "a listener is slow" (no picture is ever late) and "the page's thread is held" (pictures go on, and
input waits until it is free).

### B3. The limits: say how each is measured, and give each laptop its own column

**Where.** Plan, "What smooth means, in numbers".

1. "The longest gap between two pictures | Never above 33.4 ms", over "four 20-minute journeys", is 288,000
   pictures on each laptop with not one double miss. One collection of garbage or one stall of the system
   fails it. `Tests.md` and the research both say "application" gap, and the research adds "Log unrelated OS
   stalls separately". The plan dropped the word. A gate that noise can fail gets waived "by a written
   decision", and then it guards nothing.
2. No measure says how a late picture is detected. The research warns that the interval between two calls
   "measures scheduling, not scanout".
3. One file serves two very different machines. Notebookcheck's index over 11 benchmarks puts Intel's Iris
   Xe G7 with 80 units at 57% of the 8-core M1 chip
   ([comparison page](https://www.notebookcheck.net/M1-8-Core-GPU-vs-Iris-Xe-G7-80EUs_10552_10395.247598.0.html),
   read 27 December 2026; indicative only). The base Air has 7 cores. On that reading, work that takes
   13.5 ms on the Air takes about 21 ms on such a Windows laptop. "A Windows laptop with integrated
   graphics" also spans a wide range, from a 2018 chip to a 2025 one, and one memory stick in place of two
   can cost a large share of the speed (my judgement, not checked today).
4. From milestone 2 the page draws the Spotlight, the line of time and the tree of life on the same chip.
   `Tests.md` counts UI inside the 13.5 ms. The rig's journeys are "stories without music or words", so
   nothing measures the engine with the site on top.
5. "Held in the page | 256 MiB" cannot be read from a browser (B15).
6. "First useful picture… 3 s" includes building the first shaders, which the research prices at 0.80 s as an
   "assigned" cost. It needs a cold trial on a clean profile.

**Fix.** Each row of the limits file states how it is measured, on which stack, and what is left out. The
file has a column for each laptop. The Windows laptop is named by processor, graphics and memory layout
(E1). The gap row reads: "no gap above 33.4 ms that the rig attributes to the engine; every gap is
reported." Gate 9 runs with the site on top from milestone 2. Appendix C gives my judgement of each number.

### B4. Milestone 0 is missing five trials and the hosting test

The rig exists in milestone 0, so each of these is cheap to add.

| Trial | Why |
|---|---|
| Sending tiles to the chip: MiB in one picture before a picture is late | "Whole swaps" depend on it. The research proposes a cap near 1 MiB a picture |
| Building a set of shaders from cold, in each browser | Promise 9, and the 3 s target |
| Reading back one pixel of identities: pictures of delay | Hover and click |
| Presenting from a worker and from the page | B2 |
| Unpacking in a worker: MB a second for each coder | The loader's limit on bytes a second |

**Hosting.** The plan lists "Where large files live" under what the owner must supply, and says "Test
reading by range on the candidates, then choose." No milestone holds that work. It belongs in milestone 0:
a cold range, a neighbouring range and a warm repeat from two regions; what the origin was charged for (the
research's warning is that a 64 KiB range can make the edge fetch a whole 8 MiB object, 128 times the
bytes); and whether each browser's own cache serves the same range again on a second visit (the research:
"Do not assume partial responses survive in the HTTP cache"). One fact helps: a single byte range on a
request to another host no longer needs a preflight in Chrome from 99, Firefox from 117 and Safari from 16
([caniuse](https://caniuse.com/mdn-http_headers_range_cors_safe), read 27 December 2026), so packs can live
on a host of their own.

### B5. The cook cannot draw. `prove` needs the engine

**Where.** Design, "Crossings": "Then it draws both and compares them, and a mismatch stops the build."
Design, "On top: stories": "The cook plays every story against the limits." Plan, the repository: `cook/`
"May use: `contract`". Plan, `prove`: "Runs the laws: cover of date and scale, both sides of each crossing,
the limits".

**What is wrong.** Drawing both sides of a crossing needs the stages and the shared half. The cook may use
only the contract. On a machine without a chip the drawing runs on a software chip, where the handover
measured "8 to 45 seconds to open the page and get one picture of 1280 by 720". And no cook can measure
milliseconds on a laptop's chip. "The limits" inside `prove` can only be counts: bytes, draws, pixels
covered, steps.

**Fix.** `prove` is a tool of its own (`tools/prove`) that may use the engine and the cook's output. The
cook stays pure. The design states what `prove` compares at a crossing (outline, place, brightness), the
size it draws at, and the tolerance. It draws only for entries that changed, at their starts and ends. Its
limits are counts, set from the rig's numbers. From milestone 1 the plan records the seconds `prove` takes
for each changed entry, because this is the cost that grows with the block.

### B6. An incremental cook: what makes "builds only what changed" true

**Where.** Plan: "`cook` | Builds only what changed". Design: "A page is named by what it holds, so a page
that comes out the same keeps its name, and nothing above it is built again."

**What is wrong.** A name made from the content saves sending. It does not save work, because the cook must
build a page to learn that it came out the same. It also holds only if the same inputs give the same bytes
on every machine. A coder that differs by thread count, processor or version renames untouched pages. Every
visitor then fetches them again, and promise 14 fails for the wrong reason. A new version of the cook can
rename everything.

**Fix.** Two names. A key made from the inputs (recipe, sources, declared effects, versions of cook and
template) lets the cook skip work. A name made from the content is what is served. Coders are pinned. Change
7 adds a test: both tiny worlds cooked twice, on two machines, give equal names. A decision note says what a
new cook version means for releases that are kept.

### B7. Lives long and short: the model is sound; pick one mechanism

**Where.** Design, "Lives long and short", five rules and the worked example from the research.

**What is sound.** Years on every entry, pages cut where things change, any date opened without replay, and
a summary at speed. This answers message 10b, and it rewards what stays without being told what stays.

**What is wrong.** Rules 1 and 2 already give rule 4. Opening a date means fetching the page that covers
it, and the chip hides what is not there. The research's scheme (a bit for each life, a full list every 256
changes) is a different structure, built for one district held whole. Its size grows with the square of the
lives in its scope.

| Lives in one scope | Lists | Bytes in one list | Total before packing |
|---|---|---|---|
| 40,000 (the research's district) | 313 | 5,000 | 1.57 MB |
| 400,000 (a city inside its walls over 2,000 years, my estimate) | 3,125 | 50,000 | 156 MB |
| 2,000,000 | 15,625 | 250,000 | 3.9 GB |

It must never be used above one page, and inside one page it is not needed.

**What a real city costs (my estimate, to be measured).** A tile at level 15 is 305 m on a side. At 3,000
buildings to the square kilometre, 280 stand in it. With ten generations in 2,000 years it has 2,800 lives.
At 48 bytes a life, placed from a kit, that is 134 kB before packing: the whole 2,000 years of that tile in
one or two pages. Rome inside the Aurelian walls is about 150 such tiles, about 20 MB before packing. The
trial agrees in size: "New York from 1600 to 2030 is 19.7 MB in 812 parcels." So the lives themselves are
cheap, and dragging the date through the busiest century of a tile may fetch nothing at all. The cost lies
in three other places: models of landmarks, phase by phase; ground that changes (a river's course, a
shore), which needs keys for those tiles; and evidence, because nobody knows the 400,000 building-lives of
Rome (C9).

**Smaller gaps.**

- "Moving the date fetches the changes, and never again what stayed." That holds only while what stayed is
  still in the room. Reword: "not again while it is held."
- "An entry is there or not there at an exact tick". Most dates in history are ranges. The research's
  example is a "building documented by 1842, absent in an 1810 survey". A recipe needs an earliest and a
  latest date, the cook needs a stated rule for choosing the tick, and the look should show the doubt (C8).
- Things that cross many tiles (a ship, an army, a herd) belong with their track in the parent's frame, not
  in ground tiles. The research's second counterexample is a satellite crossing 1,000 cells. Say so.

**Fix.** Rules 1, 2 and 5 are the mechanism. Rule 3 becomes "added when a measurement asks for it". Rule 4
becomes a consequence, and the worked example moves to the sources. Promise 15 gets a number.

### B8. The promises, one by one

Appendix B goes through all fifteen. The changes that matter most:

- **Promise 1** is true only of a settled picture, and its test should compare plans over many random
  routes (A1).
- **Promise 4** has no measure of "matches", cannot be run by a cook that cannot draw (B5), and does not
  cover crossings in time (A3).
- **Promise 11** cannot pass unless the chip side leaves the page's thread (B2).
- **Promise 12** asks for an average that the cook cannot make (B1).
- **Promise 14** is false for anything that leaves a trace on shared ground (A4), and its scan cannot find
  numbers or structure (B10).
- **Five promises are missing**: what is shown says how sure it is and what is only an example; a link
  outlives a correction and a removal; a lost device comes back; the cook gives the same names from the same
  inputs; brightness never flashes a large part of the picture more than three times a second.

### B9. Notices and actions: what is missing, and two things that are not really "on top"

The design's actions are "Zoom, turn, choose, travel, set the date and the pace, wear a lens, mark a thing,
and ask what is there." Its notices are the view, in the picture, pointed at, picked, crossed, passed and
settled. Building a Spotlight, the evolution lens and a story on paper with only these, I needed more.

| Missing action | Needed by |
|---|---|
| Open a whole view at once | A link. "Any view can be written as a link, opened directly" has no action |
| Travel along a path of stops with times, against a clock given from outside; hold; go on | A story. "A story has a clock of its own, and the music keeps it." The clock of sound and the clock of pictures drift apart, and a late picture shifts everything after it |
| Load ahead for a path | "The path is known ahead, so it is loaded ahead" |
| Show layers: a set, a filter, a look | A lens that shows only "chosen animals" |
| Mark many things, by ids or by a filter, in a named style; clear marks | "Picking a branch marks its animals on the globe" |
| Ask for rows that have no place: by id, by relation, by years | The tree of life, drawn by the page "from the same block and the same date" |
| Ask which happenings lie in a stretch of years, at a width and a rank | The ticks on the line of time, which "is drawn by the page" |
| Ask what can be chosen at this date; find by name | A map of kinds, a search box, a spoken guide |
| Ask what pace suits this view | The Spotlight "offers… a pace that suits what is on the screen" |
| Say what the pin follows, and which substance it lands on | A1 |

| Missing notice | Needed by |
|---|---|
| Travel: started, reached a stop, ended, interrupted by the person | Cards in step with stops. "Any input stops a story within one picture" |
| The state of what is chosen: there, not there yet, gone, became another thing | The design shows this in the picture and tells nobody |
| What can be chosen has changed | Things appear and end as the date moves |
| The quality in force changed; the device was lost and is back | A panel that explains a coarse picture |

**Two ownership problems.**

- **A lens is both on top and inside.** "A lens is a named way of looking… and which program runs in the
  Spotlight" puts it on top. Yet the engine has an action "wear a lens", the notice of the view carries "the
  lens", the kinds table says data is "chosen by the lens", and content "never refers to what is told on top
  of it". Fix: the engine knows layers. A lens is a name, kept on top, for some layers and a program.
- **A story's path is engine business.** "A story is data, and uses only actions… it needs no new power in
  the engine" sits beside "The cook plays every story against the limits. A leg that cannot be drawn
  smoothly stops the build" and "one format serves telling, testing and measuring". The engine reads the
  path to load ahead, the rig plays it and the cook checks it. Fix: add "a journey" (stops, times, easing)
  to the contract. Music and cards stay on top. A journey made by a visitor or an agent while the site runs
  can never be cooked, so the engine must take any journey and let detail give way. Checking the stories
  the site ships is a step of the site's release, not a law of the cook.

### B10. "The engine names nothing": what in the design belongs to our world

A scan for names cannot find a number or a shape. These are specific to our world and written as engine.

| In the design | Why it is content |
|---|---|
| "one loader, one clock, one light and one look"; "The direction of the Sun follows from the date and the place"; "a small depth picture from the Sun" | One lamp is a fact about one system. A second world with two suns, or a town lit by its moon, has no place to go |
| "it turns to 45° between 2,000 km and 100 km across" | The Earth's numbers. To keep the edge of the globe out of a picture at 45°, the width must stay under about 0.29 of the radius: 1,830 km for the Earth (`Tests.md`), 499 km for the Moon, 2.9 km for a neutron star of 10 km (my arithmetic) |
| "Nineteen levels", "54 metres" | Follow from the Earth's radius and one choice of finest data |
| The two ends of the ruler | Facts of this universe. They belong in the release |
| "the engine knows the way down"; the states "solid, liquid, gas or plasma, and for life, living or no longer alive" | The way down is in the block. States are names in recipes. Written as a fixed list they are physics inside the engine |
| The Body kind is "A ball and its phases" | The asteroid that ended the dinosaurs is not a ball. A black hole has no ground to slide |

**Is the second world enough?** Only if it differs in structure and not just in names. I would give it two
lamps, another radius and length of day, a main body with no water and no life, three levels of system, a
ringed body, a ruler with other ends, another epoch and tick, a happening that splits one thing and one that
merges two, and a thing that can be chosen from the first tick. Somebody who does not build the engine
should write it. Three cheap tests close what it leaves open: rename every name and id in the first world
and require equal plans; take out any one top thing and require the world to run; and scan `engine/` for
physical numbers (lengths, years, angles) that were not read from the release. The opening view comes from
the release and not from code.

### B11. Names: text is a system the design does not have

"Names" appears in the shared half and in milestone 1's chip work, and nowhere else. It needs letters for
every script that places are written in, a rule for which names show at a width and how they avoid each
other, names that hold still through a zoom and do not blink as ranks pass a threshold, drawing at the size
of the screen, and an area to click, because a name is how a body smaller than a pixel is chosen (B17). In
my experience this is one of the largest parts of a map engine. Decide in milestone 1 who draws names: the
engine on the chip from letters the cook prepares (my recommendation), or the page over the picture, in
which case a slow page delays names and promise 11 has an exception. Milestone 2 needs the real thing,
since an Earth with borders and no names is half a map.

### B12. Proving pictures without a graphics chip: possible today, with three cautions

**Where.** Plan: "Headless Chrome can draw WebGPU on a software chip, so they can run at every change on a
machine with no graphics chip. Milestone 0 proves that on our own build machine".

**What I found today** (sources in section 9). Chrome's guide says a headless Chrome turns the graphics chip
off unless told otherwise. The commit the plan cites uses three flags. Two unrelated projects report, in
July and October 2026, that Chrome 156 gives a software adapter when started with flags that Chrome itself
labels unsafe; one of them warns that drawing is 10 to 100 times slower, and the other cites an open crash.
Chrome's own notes of April 2025 said it had shipped no fallback adapter to users. So the claim holds
behind flags, in one browser, without support. The plan is right to prove it first.

1. **Time.** At the handover's 8 to 45 seconds a picture, 150 views take 20 to 110 minutes at every change.
   Photograph small at every change (320 × 180 has one sixteenth of the pixels) and at full size each night.
   Write the budget into the plan.
2. **Baselines.** A software chip and a real one may round differently, as WGSL allows. Keep a set of last
   pictures for each stack, and compare only within a stack.
3. **A second route.** Pin the browser build. Keep the Dawn package for Node, which the earlier notes found,
   as a fallback.

The same limit applies to authors. `preview` "Shows the asset on the bench", and an agent that writes
recipes has no chip either. `preview` must be able to return stills from the software chip, and the guide
should say that loop is slow.

For the nightly run the plan is accurate: GitHub's standard arm64 Mac is listed with three M1 cores and 7 GB
and no graphics, and the XLarge M2 size is the one listed with graphics
([hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners),
[larger runners](https://docs.github.com/en/actions/reference/runners/larger-runners), read December 2026).

### B13. The build order: split milestone 1, revise the first ten, freeze the contract later

- **Milestone 1 is too large for one exit.** It holds the whole engine in plain form, "a plain form of every
  kind", one stone "followed down to the last diagram" (five or six samples and the diagrams), a second
  world, the bench, and a pass on both laptops. Split it. **1a, the spine**, is the first ten changes with
  an exit of its own: equal plans by three routes, the parent alone, the visitor never lost, the faults, one
  crossing in scale and one in time, both worlds, one number from one laptop. **1b** goes down to the town
  tile and the stone, up to Deep space, and into fast time, and ends on the plan's five conditions plus the
  films of the crossings in time.
- **The first ten changes.** Add the gates file to change 1 (A5). Cook and test both worlds from changes 3
  and 7; the list never mentions the second world, though the design says "From the first milestone". Let the
  rig's trials use the chip layer, by swapping changes 4 and 5. Change 8 is two folders and breaks "One
  folder, one owner, one small change." Name the actions and the plain page before change 9, because "After
  the tenth change, a person can choose the Earth…, zoom in, and move the date" needs them. Change 10 adds
  the first crossing in time.
- **The contract is frozen too early.** "One person holds the contract. A change to it arrives with its
  reason, its tests, and what it does to recipes that already exist." Milestone 1 is when the contract will
  change most. Call it version 0 with short notes until the thread holds, and freeze version 1 at the exit
  of milestone 1.
- **The stranger arrives at milestone 6.** That is late to learn that the kinds or the templates are wrong.
  The plan's own rule is the cure: "A kind is opened when its recipe is complete, written up, and tried by
  somebody who did not build it." Apply it at the end of milestone 1 as well. An agent that has not seen the
  engine adds a happening, a building and a set of data to a tiny world.
- **Risks retired late.** The look and its speed (A2). The size and time of a real cook, which first shows
  in milestone 2: write limits for hours, bytes, and bytes renamed by one edit there. Hosting (B4).
- **Are the exits objective?** Mostly. Milestone 0 and milestone 3 each end on the owner's eye, which is
  right for beauty. Milestone 1's five conditions are objective once "one picture" and "nothing is lost"
  have the measures of A1 and A3. "Runs smoothly" in milestone 2 is objective through the limits file.
  "Sees no join" in milestone 3 has no measure yet; use promise 4's numbers. Milestones 4, 5 and 6 end on
  tests that a machine can run.

### B14. Shaders that take long to build, and a lost device

**Where.** Promise 9: "No step blocks on the network, on a shader being built, or on an answer from the
chip". Plan, the loader's faults: "A dead line, a wrong range, a late answer and a lost device". Plan, the
author's side: a look is "A few functions in WGSL, built from the kit, for one of the ten kinds". Milestone
1: "The count of draws does not grow with the count of looks."

**What is wrong.** A slow shader is missing from the faults. The design never says how looks become
programs on the chip. If each look is its own program, the count of programs grows with content and each
first use is a wait, since a browser builds for the machine while the page runs. If all looks of a kind
share one program, that program grows with content.

**Fix.** The release lists every program it needs. The engine builds them in the background in order of
need and never on the path of a picture. Until a look's program is ready the thing is drawn with its kind's
plain look, and "Settled" says why. Add the fault "a shader takes five seconds to build". Put a cap on looks
for each kind in the limits file. For a lost device, say which part rebuilds the pools and from what, and
adopt gate 7's number: "Recover within 3 s after successful device reacquisition with cached context."

### B15. How the fixed room is counted

A browser tells a page neither how much the chip holds nor, in any portable way, how much the page holds.
On the chip the engine can add up what it asked for; the research calls that count "a lower bound on actual
footprint". In the page the limit can be kept only for bytes that the engine itself places in buffers it
sizes: packed pages, space for unpacking, indexes. Ordinary objects escape it. Say so in the design: "The
room is what the engine allocates, counted by the engine. All bulk data lives in buffers of fixed size." The
test is then: the counters never pass the limits in random journeys, and no device is lost in the 20-minute
runs on real laptops.

### B16. Ground that moves: the plates, and what "a place" means

**Where.** Owner, message 4: "the techtonic plates". Design: "Land, sea, ice, plates | They change slowly |
Keys far apart in time, blended between". Milestone 2 makes rich "land and sea, ice, plates, borders".

**What is wrong.** Blending two pictures of a continent in two positions shows two faint coasts. It does not
show a coast that moves. For a blend to pass as motion, two keys must lie less than a pixel apart. Plates
move about 50 km in a million years. With the whole Earth in view a pixel is 17.7 km, which asks for a key
every 350,000 years, about 12,700 keys over 4.5 billion years; at 2,000 km across it is 81,000 keys (my
arithmetic). The second design has the usual answer: "Attach persistent features to moving plate coordinates
where supported." Each plate carries its own pictures and is turned on the globe by a track. That is a map
on moving pieces, a path the Map kind does not have.

The pin has the same question. "On a surface it follows a place." Hold Rome and go back 200 million years:
does the view follow the rock, or the latitude and longitude? Gate 6 of `Tests.md` expects both, "a
geographic pin, a plate pin".

**Fix.** The first contract lets a place name the frame it is fixed in (A1). Before milestone 2, a decision
note adds a map on moving pieces to the Map kind, with its test. The owner chooses the default (E4).

### B17. Choosing what is not a surface

"Pointed at… Known from: The picture of identities, read back a moment later". In Deep space "Nothing has a
surface. Everything is a point or a cloud". Gas and points of light are added in order of depth, and are
not in a picture that holds one thing for each pixel. `Engine.md` works out that the Earth seen at two au is
0.031 pixels wide. So a click on a planet, a star or a galaxy is a click on its mark or its name. Say it:
marks and names have areas to hit, tested in the brain against the plan, exact and with no read-back.
Surfaces are read from the picture of identities. When several things lie under the pointer the notice
carries the list. "Pointed at" says whether a mark or the thing itself was hit.

### B18. Holes in the repository table

- No folder holds the plan (the format between the brain and the chip side), the code that carries a plan
  out and orders the passes of two stages in a crossing ("A stage never uses another stage"), or input.
- `cook/` may use only `contract`, yet `prove` must draw (B5).
- Templates need a home (A4).
- `kit/` holds WGSL that strangers write. "Nothing under `engine/` changes" then passes while a stranger
  adds code that runs on every visitor's chip. Decide whether that counts (E7).

**Fix.** Add `engine/plan` (types; may use `contract`), `engine/frame` (carries a plan out; may use `gpu`,
`stages`, `shared`, `plan`) and `tools/prove`. Put templates in `kit/`.

### B19. The oracles: which can be written, and which promises have none

**Where.** Design: "Fifteen promises, each with a test that knows the answer without the engine." Plan,
milestone 0: "Slow, plain versions of three things: what exists at a date, where the pin is in high
precision, and which pieces of date and scale are covered".

**What I checked.** All three can be written. The first is a search through everything. The second needs
arithmetic beyond 64 bits, with turning by angles done with care; it can be whole numbers of any size in
TypeScript, or a table of answers made once by another tool. The third is a grid. "The level and the tiles
for a view" also has an obvious slow twin: test every tile.

**What has no oracle.** "What is let into the fixed room" has no slow version that is obviously right, so
it needs properties instead: the limit is never passed, the only parent is never dropped, the same inputs
give the same answer. No picture has an oracle. The photographs compare a picture "with its last picture",
which is a record and not an answer, and the tests of promises 4 and 12 use the engine to check the engine.
That is acceptable, and the design should say it plainly: change "a test that knows the answer without the
engine" to "a test that knows the answer without the engine wherever the answer is a decision; pictures are
held by photographs, by fixtures with exact answers, and by the owner's eye."

---


## C. Later, or minor

**C1. The band between the last tile and the first specimen.** "That finest level is sharp down to a view
about 54 metres across. Closer than that, the picture is carried by the thing's own model and by the outside
of its material, until a specimen takes over." From 54 m to a first specimen of grains at about 2 cm is 3.4
powers of ten. Grass, soil and paving are cover, and have no model. So the outside of each material must
carry three and a half powers of ten alone, and this is the scale people know best. Say that the outside of
a material is made in bands (a patch; an element such as a blade, a cobble or a roof tile; a surface). Let
each prepared piece state the widths it is good for, so the zoom can glide through a decade that has nothing
of its own, as it does in space.

**C2. Props turned any way.** "Plain shared models come first, with their hidden faces removed." Which faces
are hidden depends on how each copy is turned on the ground. Either a kind is prepared at several turns, or
nothing is removed from kinds that are placed at any turn. The design also says "at one heading" in one
place and "for the fixed headings" and "props for the headings" in two others. Choose one.

**C3. Heading and the poles.** North at the top has no meaning at a pole. The earlier notes and `Engine.md`
("unavoidable singularities") both raised it, and this design dropped it. A rule is enough: local north
everywhere, and one fixed direction inside each polar cap. Separately, an eye that looks north sees sunlit
faces in the northern half of the world and shaded faces in the southern half (my reasoning; see E3).

**C4. Levels by body.** The count of levels and the widths of the turn should follow from a body's radius
and its finest data, as data in the body's recipe (B10).

**C5. Low Sun, and night.** A tower of 50 m throws 571 m of shadow at 5° and 2.9 km at 1°. "Both look outside
the picture, toward the Sun" then has no bound. Give sharp shadows a lowest Sun, and below it use the soft
light only. Night at a town is not designed at all. The written rules of the ink should cover night, dawn
and cloud, since with one lamp half of all dates at any place are dark.

**C6. Releases and links.** "Every cook makes a new release and keeps the old one. A link made today still
opens the same picture after a correction." The same picture also needs the same engine. Either every engine
build is kept and served for ever, or every new engine reads every old pack for ever. Neither is stated, and
no promise tests "A link outlives a removal". A source withdrawn for legal reasons conflicts with keeping
old releases whole (E6).

**C7. Licences of data.** A recipe says "where it is known from" and "how sure". It does not say under what
terms. The research's rule is "Rights must survive compilation". The handover's own sources already include
CC BY 4.0 (credit is owed), LGPL, and one where "No terms are given". Add licence and credit to the evidence
record in the first contract. The cook refuses an entry without them. "Ask what is there" returns the
credit.

**C8. How sure, in the picture; rival accounts.** "How sure" is in recipes, and for lines the lens shows it.
Nothing says the look draws doubt for a building or a coast, which the earlier notes listed as a gap in the
contract. The design also has no way to hold two accounts of one thing, where the second design carries a
scenario in every query (E5).

**C9. Typical things.** Most of a town through history is not recorded. The handover: "The history of single
houses is made up. Only the buildings that stand today are records", and its ninth lesson, "What is made up
gives way to what is known", is not in the design. Placement by rule, marked as an example and the same on
every visit, needs a home (A4, E8).

**C10. Code from strangers.** "A cue may name a small program for the panel" and "Anyone can make one" mean
untrusted code in the site. Plain-data notices make a sandbox possible. The site still has to build one. WGSL
from look-makers can hang a chip, so it needs review and caps (E7).

**C11. A visitor without WebGPU.** "That browser gets the plain page until it is put right." The plain page
is not designed. Today that visitor is anyone on Safari before macOS 26, on Firefox on an Intel Mac or on
Linux, and on much of Linux in Chrome (section 9).

**C12. The projection of each stage.** Only the view near the ground is said to be parallel. Say what Deep
space, System and Specimen use. A parallel view everywhere keeps "the width in view" exact and makes both
sides of a crossing easier to match.

**C13. Access.** Every control is an action, which makes keyboard use possible, and a spoken account is
mentioned. No promise covers a keyboard, reduced motion or flashing (B1).

**C14. Wording.**

- The design's phase 0 calls the rig "A bench page". In the plan the bench "shows one asset alone".
- "fills a fixed room for each node" (the parts) against "in one shared room" (the crossings).
- The sixth refinement says the zoom "glides through empty powers of ten and slows where there is something
  to see". The choices say "On guided journeys only".
- Sentences that read as measured and are not: "Each stage has a fixed cost"; "That is how maps on the web
  stay smooth on any machine"; "Working them out costs little instead"; "so the work for a picture is the
  same at any pace"; "The cost of a picture therefore does not rise with the pace"; "Most of this costs
  nothing to know".
- The plan says Firefox draws WebGPU "on Apple-silicon Macs with macOS 26". Since Firefox 147 that is every
  version of macOS on Apple silicon (section 9). The plan is behind, on the safe side.

**C15. The cook as map-maker.** "The cook makes each level so that it reads well at its own scale." Making a
smaller-scale map from a larger one by machine (joining houses into blocks, keeping what is typical, moving
things apart) is a hard, old problem in map-making. Plan it as a major piece of milestone 4 with a bar of
its own, and begin with the plainest rule that the bands of A2 allow.

**C16. Small platform matters.** Wide-colour laptop screens need a stated colour space for the canvas. A
hidden tab stops pictures while a story's music may go on.

**C17. What a clip is.** "The collision can be the Earth–Moon collision already built, brought in as a clip
through its recipe." As content, that is consistent with message 4. The design does not say what a clip is
on the chip: points with tracks, bricks of gas, or shapes at keys. The old collision had shaders of its own
(E9, D3).

---

## D. Simplifications and cuts

The owner asked for "simplifications and also more detail". None of these gives up anything the owner asked
for.

**D1. Fast time as a designed look for each kind, not a general average.** This is B1. It removes levels in
time of finished looks from the cook, and it is the owner's own wording.

**D2. One mechanism for lives.** Entries with years in pages of bounded size. Drop the lists of who stands.
Add the split between what stays and what changes when a measurement asks for it (B7).

**D3. A clip is not a tenth drawing path.** Every kind already carries dates: a swarm has "tracks", a cloud
has "bricks with dates", a map has "Pictures or outlines with dates", a body has "phases". Make a happening
a record (its span, rank, mark, look at speed, and what it begins and ends) that points at ordinary kinds
with close keys. That gives nine drawing kinds and one record, and it makes message 9 literal: a happening is pure
data.

**D4. One means of shadow first.** Start with the small depth picture from the lamp for everything near, and
relief shading prepared with the tile for far ground. Add marching over heights only if milestone 4
measures a need. "Two shadow pictures are never blended" still holds.

**D5. Packs can wait behind the loader's interface.** In milestone 1 a tiny world is one pack, or one object
for each page. Choose the packing after the hosting test (B4). The fault "a wrong range" keeps its test
either way.

**D6. One engine worker.** Put the brain and the chip side in one worker that owns the canvas. That removes
the hop of a plan between threads on every picture, meets promise 11, and keeps the site's own work away
from the picture. Unpacking stays in workers of its own. The plan stays a value that can be saved and drawn
again.

**D7. No pricing engine in milestone 1.** With at most two things in detail and pools of fixed size, what is
let into the room is a table of slots for each role and "oldest out, never the only parent". The research's
scoring by worth and cost can come when a recorded journey shows the table failing.

**D8. One table of gates** in place of seven goals, fifteen promises, nine gates and eight risks (A5).

**D9. WESL later.** Its site still calls its extensions proposed features of WebGPU, and the package on npm
carries a 0.7 version number, 0.7.31 being the one my search found
([wesl-lang.dev](https://wesl-lang.dev/), read 27 December 2026). Begin with plain WGSL files
joined by a small build step with name prefixes. The plan already keeps tools "behind the one command", so
this costs nothing to change later.

**D10. Fewer notices at first.** The view, pointed at and picked, passed, settled. Serve "in the picture" as
an answer to a question until a listener needs it pushed.

**D11. Use what the test tool already has.** Vitest 4.0 (22 October 2025) made its browser mode stable and
added comparison of screenshots ([Vitest 4](https://main.vitest.dev/blog/vitest-4), read 27 December 2026).
Try it before writing a harness for the photographs.

**D12. Milestone 1 needs only the kinds its thread uses.** "Milestone 1 already uses a plain form of every
kind" is more than the tiny world asks for, and the plan's own table says "the recipes that the thread
needs".

**D13. The cook does not check stories** (B9).

---

## E. Questions that only the owner can answer

**E1. Which Windows laptop?** Name it by processor, graphics and memory layout. Is a named mode at 30
pictures a second acceptable on it if 60 cannot be held at the look you approve?

**E2. Is a designed "too fast" look enough?** Your message 6 suggests yes. The design promises a true
average, which costs far more to cook and to test (B1).

**E3. One heading for ever, and which?** North at the top everywhere, like every map on the web, or a
heading chosen for each region so that sunlit faces are seen in the southern half of the world too? And does
"unless you have a super expensive computer" (message 2) mean a strong machine may one day get four
headings? The cook can keep that door open at no cost to the engine if authors hand in whole models (A4).

**E4. What does "a place" follow through deep time?** The rock, which drifts with its plate, or the latitude
and longitude (B16)?

**E5. One account for each release, or rival accounts side by side?** For instance two models of how the
Moon formed.

**E6. How long must an old link open exactly the picture it was made on?** And what should it do after a
source has been withdrawn for legal reasons (C6)?

**E7. May contributors bring shader code?** Or only numbers for looks that the builders wrote? The plan
allows code. The research advised against any contributor code in the page.

**E8. May the world be filled with typical things placed by rule, marked as examples?** The old laws said
yes. This design is silent (C9).

**E9. May the Earth–Moon collision and the look bench of the old repository be reused as content?** Message
4 says "NO EXISTING code". The plan reuses the collision as a clip and points to the look bench as the
nearest thing to the target.

**E10. Where are packs hosted, and what may it cost each month?** May the rig send its numbers home from a
visitor's machine, or only from your own?

**E11. Which town and which material come first?** The design recommends "A town whose buildings have
records with years." That choice decides how much of milestone 4 is evidence and how much is made up.

**E12. Night.** Should a town at night be dark, with the Moon and lamps, or does the fixed view always show
a lit world by a stated convention?

**E13. The pages and the world of the mind.** The old vision gives them half of Omnia. I have read this
design as leaving them wholly on top, reached through notices and actions. Please confirm.

---


## 8. Requirements coverage

One row for each requirement I could separate in `owner-requirements.md`. "Design" means `01-design.md`.

| No. | Requirement, in the owner's words | Verdict | Where, and what is open |
|---|---|---|---|
| 1.1 | A real approach to build the engine "very very solid… like RAGE and Unreal Engine 5, except for THIS VERY SPECIFIC browser system" | Partly met | The architecture is specific and sound. The engineering detail is handed to a second design that disagrees (A5), and the look has none (A2) |
| 1.2 | Artists "only need to bring their creativity and domain knowledge (how a river should flow and look and behave)" and need not understand the engine | Partly met | Ten kinds, recipes, four commands. A river is not a kind, so a template layer is missing (A4). "Pictures for the fixed angle" hands the rig to the author |
| 1.3 | "plugging data left right and centre to make the world RICH" | Partly met | "Set of data" and layers. No rule for how rows are drawn or added up across levels, none for rows with no place (B9), none for typical fill (C9) |
| 1.4 | "Preserve the full research context… numerical counterexamples, performance budgets and unresolved questions" | Partly met | Budgets and the two counterexamples on time are carried. Dropped: the hosting decision and its range test (B4), rights (C7), the scheduler counterexample, the rule for joining unrelated data, and the list of what the evidence cannot settle |
| 1.5 | "Do not treat proposed performance targets as measured results" | Met | Both documents say so at the top. A few sentences slip (C14) |
| 1.6 | "No shortcuts. This is intended to become a POWERFUL custom engine" | Partly met | The plan is disciplined. Measuring the look on plain shapes is the shortcut (A2) |
| 2.1 | "We will always only be able to zoom in and out of certain object in the universe" | Met | "How a person moves"; the tree by date |
| 2.2 | Everything on the Earth "always on the SAME angle against the sphere" | Met | Parallel, 45°, one heading. Open: the poles, props turned any way, singular or plural headings (C2, C3) |
| 2.3 | No compute for seeing buildings from every angle "(unless you have a super expensive computer)" | Met | The aside about strong machines is not answered (E3) |
| 2.4 | Movement "simple and consistent… zoom in and out and move against the two angles on a sphere" | Met | Four controls, the same everywhere. What the angles are measured against is not said (A1) |
| 2.5 | "keep the domain cheep to navigate on, and build visually clever TRANSITIONS between domains" | Partly met | Crossings in scale have good rules. The blend is undefined, the list is incomplete, and crossings in time are missing (A3) |
| 3.1 | A node tree, "simply throwing an idea out there" | Met | Adopted with a refinement: a tree of things, plus a separate record of what became of the matter |
| 3.2 | "2.5D Sphere model + only certain spheres we can centre on… all of that remains FACT" | Met | Relied on throughout, and named as fixed in the plan |
| 4.1 | "EMPTY repo, NO EXISTING code" | Met | Both documents start from nothing. Reusing the old collision and look bench as content needs a yes (E9) |
| 4.2 | "ALWAYS zoom in and out, ALWAYS from plank length to observable universe" | Met in design | The fixed ruler, the diagrams at both ends, "always" as a check. Thin between 54 m and 2 cm (C1). A diagram is not one of the kinds (A4) |
| 4.3 | "always accross TIME from big bang to now" | Met in design | Exact time, any date opened directly. A change of stage along time has no rule (A3) |
| 4.4 | What can be centred grows with time; "it's a tree… nodes on the tree start to drop lower" | Met | With two refinements the owner invited: the root is "our part of the universe", and the young galaxy stands in for the first star |
| 4.5 | "The TIME can be moved at ANY parent scale… when I zoom in I can see the earth AT THAT POINT" | Met | A parent holds the outside of its children at every date. Promises 1 and 5 |
| 4.6 | Entering a node shows what happens there; other nodes matter only "WHEN we get close enough and CLICK" | Met | A click chooses, travelling in is separate, and the first page is sent for at once |
| 4.7 | From orbit, from the Moon's making to today: warm Earth, plates, animals, ice ages, civilisations, borders; "it's just 2d on sphere" | Partly met | Maps on a globe as histories laid over each other. Plates cannot be shown by blending keys (B16). Names have no design (B11) |
| 4.8 | Stop, zoom in on a place: detail of THAT date, angled, "we CANNOT change the angle… it MUST be cheap but look detailed" | Met in design | The near levels of the Surface stage. Cost and look are unmeasured (A2) |
| 4.9 | Shadows move with time, "cheap pre-calculated… or whatever you think is best" | Met | Worked out for each picture, with reasons. Unmeasured. One means would do at first (D4) |
| 4.10 | "SMOOTH and give the complete illusion it's a single Universe… only every showuing the detail we need" | Partly met | One date, one look, one loader, a fixed room. The limits need definitions (B3) and the thread model a decision (B2) |
| 4.11 | From the surface "to Material level, then to molecular level, then etc" | Met in design | "Into matter". The band above the first specimen is thin (C1) |
| 4.12 | "PURPOSE BUILT for assets of these types… EFFICIENT, SMOOTH, CHEAP and amazingly visual" | Partly met | Purpose-built, yes. "Amazingly visual" has no engineering design and no early measurement (A2) |
| 4.13 | "Help me even imporve this picture" | Met | Six refinements, all sound. This review proposes four more: crossings in time, templates, effects, and the frame of the angles |
| 5.1 | A plan to have the engine "so so so well implemented" | Partly met | The spine and the rules of work are good. Needs A2, A3, A5 and B13 |
| 5.2 | Functional goal: authors need not KNOW how their work enters the engine; "It just works" | Partly met | A4. The stranger arrives at milestone 6 (B13) |
| 5.3 | "explore at ANY scale at ANY point in time, all of HUMAN knowledge" | Partly met | Scale and time, yes. Knowledge with no place has no way out of the block (B9). The pages and the mind are left on top (E13) |
| 5.4 | "forget about the mechanics and focus ENTIRELY ON THE DATA, the ASSETS" | Partly met | A4, and an incremental cook that can be trusted (B6) |
| 5.5 | "Time and Scale are ALWYAS ALWAYS SOOMTH AND OPEN WORLD" | Partly met | Promises 2, 3, 7, 9 and 12. Gaps: crossings in time (A3), limits (B3), slow shaders (B14), flashing (B1) |
| 5.6 | Keep to the constraints and still be "very visually amazing yet pleasing" | Partly met | The constraints are kept and used. "Pleasing" needs the rule on flashing (B1) and the look (A2) |
| 6.1 | A "time is moving too fast" visual for a thing, "blur-ish… until we catch up" | Met, and over-built | A general average is promised where a designed look was asked for (B1, D1) |
| 6.2 | Below the town, "State of matter / vs life type", each with a DIFFERENT structure | Met in design | The table in "Into matter". "the engine knows the way down" should read "the block" (B10) |
| 6.3 | A Spotlight tile that shows "whatever we've programmed" | Met, on top | Can be built once the missing actions and notices are added (B9) |
| 6.4 | Evolution: migration paths on the Earth, and "the tree of life growing" as time runs | Partly met | Lines with dates. The tree needs rows with no place, and marking many things at once (B9) |
| 6.5 | The block must "emit information on WHAT the state of things are i.e. what user hovered/click/sees" | Met | Seven notices as plain data. Additions in B9. Choosing what is not a surface (B17) |
| 7.1 | Stories: "Path + Music + Tile Content", the user is TAKEN along | Partly met | Needs a journey in the contract, travel against an outside clock, and notices of travel (B9) |
| 8.1 | "all of this sits ON TOP… the core needs to have the ability to just spit this requirement out" | Met | Two slips of ownership: the lens, and the path of a story (B9) |
| 9.1 | The engine "should NOT assume or know about what points are important" | Met in design | Rank is data, and no name is in code. One lamp and the Earth's numbers are still inside (B10) |
| 9.2 | Add, remove and edit (Saturn, the asteroid, extinctions) with no "WHOLE codebase redesign and refactors" | Partly met | True for code. Promise 14 is false as worded for pages (A4). The asteroid is not a ball, and an impact on a surface has no drawing path (A3) |
| 10b.1 | Near the human scale nodes "APPEAR and then disappear"; far out "they merely appear and then are always there" | Met | "Lives long and short" |
| 10b.2 | Deal with fast changes and use what is always there, "(if this is something to optimiza at all!)" | Met | The owner's doubt is fair: at the scale of a town the plain rule may be all that is needed (B7, D2) |
| 10a | (As far as it stands) in Rome, add assets that change a lot, "and complete tows which completly disapear" | Met | "A town is not a world of its own." Milestone 4 has a neighbouring town that vanishes |
| 11 | Three independent reviews | In hand | This file is one of them |

---

## 9. Verified, and not verified

### What I read

- In full: `00-READ-FIRST.md`, `owner-requirements.md`, `01-design.md`, `02-build-plan.md`; the second
  design's `Engine.md`, `Tests.md`, `Start-here.md`, `Memo-review.md` and `Brief.txt`; the original research
  brief; `03-earlier-notes.md`; and from `background/` the handover, the requirements, the vision and the old
  plan.
- The research report `rendering-a-block-universe.md`: chapters 01 to 14 in full (lines 1 to 1,044).
  Chapter 15, its index of sources, I did not read.
- `background/old-repo-laws.md`: only the rows of laws, found by search. `old-repo-three-worlds.md`: not
  read.
- I opened no other reviewer's file. A shared scratch folder held scripts that were not mine, and I did not
  open them.

### Arithmetic I redid

All of it agrees with the documents.

| Claim | My result |
|---|---|
| 62 powers of ten; about 205 doublings | 61.74 and 205.08, from 1.616 × 10⁻³⁵ m and 8.8 × 10²⁶ m |
| One picture at a million years a second covers about 17,000 years | 16,667 |
| Nineteen halvings give 19 m; 7 cm to a pixel; sharp to about 54 m | 19.09 m; 7.46 cm; 53.7 m at 720 pixels |
| About 30 million height reads; 32 steps cover 2.4 m; a 50 m tower at 5° throws 571 m | 29,491,200; 2.39 m; 571.5 m |
| One 32-bit number cannot split dates under 1,024 years | Spacing of a 32-bit float at 13.8 billion is 1,024 |
| The district: 5,000 bytes, 313 lists, about 1.57 MB | 5,000; 313; 1.565 MB |
| About six powers of ten between the Solar System and the Earth | 5.85, from Neptune's orbit to the Earth's width |
| `Tests.md`: the zoom table, the footprint of 177.78 × 141.42 m, the corner at 113.58 m, 7.85 cm of lost height, 1,830 km, 27.36 m, and the sums of both budget tables | All agree |
| The plan: four 20-minute journeys | 72,000 pictures each, 288,000 for a laptop |
| Counts the documents announce (six refinements, four controls, three rules of fast time, ten kinds, five rules of kinds, five rules of lives, seven notices, fifteen promises, nine choices, seven goals, eight risks, ten changes) | Each matches its list. The one count that is wrong in substance is "five things" (A1) |

Precision, which I checked because the design only asserts it: the spacing of 64-bit numbers is about
7 × 10¹⁰ m at the half-width of the ruler, 66 km at the size of a galaxy, 1 mm at Neptune's orbit and 1 nm
at the Earth's radius. Each is far below a pixel at every width where that node draws its child as a mark.
One 64-bit count of seconds near the age of the universe has a spacing of 64 s, so "whole ticks inside
named stretches" is needed and is right.

### The platform, checked today

| The plan assumes | What I found | Source and date |
|---|---|---|
| WebGPU on by default in Chrome and Edge on Windows and macOS | Yes, since 113. Windows on ARM64 is behind a flag. Linux is partial: Intel from 144, NVIDIA under Wayland from 147 | [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/implementation-status), edited 2 October 2026 |
| Safari from macOS 26 | Yes: macOS Tahoe 26 | Same page; [web.dev](https://web.dev/blog/webgpu-supported-major-browsers), 25 November 2025 |
| Firefox on Windows, and on Apple-silicon Macs with macOS 26 | Windows from 141. Apple silicon from 145 on macOS 26 and from 147 on every macOS. Intel Macs and Linux only in Nightly | gpuweb page above |
| Chrome rounds the chip timer to 0.1 ms unless a flag is set | Yes | [Chrome for Developers](https://developer.chrome.com/docs/web-platform/webgpu/developer-features), updated 3 June 2025 |
| About nine in ten Safari browsers offer the timer | 89.72% for Safari, 98.39% overall | [Web3D Survey](https://web3dsurvey.com/webgpu/features/timestamp-query), read 27 December 2026 |
| Headless Chrome draws WebGPU on a software chip | Holds behind flags that Chrome labels unsafe. Headless turns the chip off by default. Third-party reports from 2026 confirm a software adapter on Chrome 156, 10 to 100 times slower, with one open crash cited. No fallback adapter had shipped to users by April 2025 | [Chrome blog](https://developer.chrome.com/blog/supercharge-web-ai-testing), updated 16 January 2024; [the cited commit](https://chromium.googlesource.com/external/github.com/emscripten-core/emscripten/+/refs/heads/webgpu_testing%5E%21/); [shaderera pull request 302](https://github.com/shaderera/shaderera/pull/302), 22 October 2026; [knots issue 1](https://github.com/cataggar/knots/issues/1), 5 July 2026; [New in WebGPU 136](https://developer.chrome.com/blog/new-in-webgpu-136), 23 April 2025 |
| GitHub's standard hosted Macs list no graphics chip; the larger M2 ones do | Standard arm64: 3 M1 cores, 7 GB, no graphics listed. XLarge: M2 with graphics acceleration, 14 GB. I did not confirm which plans may use it | [hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [larger runners](https://docs.github.com/en/actions/reference/runners/larger-runners), read December 2026 |
| An M1 MacBook Air runs macOS 26 | It also runs macOS 27, which is the current system | [Apple, macOS 27 compatibility](https://support.apple.com/127255), 5 November 2026 |
| TypeScript, Vite, Vitest, Playwright, WESL | Vite 8 (12 March 2026) and Vitest 4 (22 October 2025) are current and mature. WESL is young: its site calls its extensions proposed features | [Vite 8](https://vite.dev/blog/announcing-vite8); [Vitest 4](https://main.vitest.dev/blog/vitest-4); [wesl-lang.dev](https://wesl-lang.dev/); all read 27 December 2026 |

Facts the plan does not use and should:

| Fact | Source and date |
|---|---|
| A WebGPU canvas in a worker: Chrome and Edge 144 (partial from 113), Safari 26, Firefox partial from 141; Mozilla's tracking bug is still open | [caniuse](https://caniuse.com/mdn-api_offscreencanvas_getcontext_webgpu_context), read 27 December 2026; [bug 1818042](https://bugzilla.mozilla.org/show_bug.cgi?id=1818042), updated 17 November 2025 |
| A single byte range to another host needs no preflight: Chrome 99, Firefox 117, Safari 16 | [caniuse](https://caniuse.com/mdn-http_headers_range_cors_safe), read 27 December 2026 |
| Chrome's "compatibility" mode for older graphics is opt-in and began on Android; Windows on Direct3D 11 was only being explored | [New in WebGPU 146](https://developer.chrome.com/blog/new-in-webgpu-146), 25 February 2026 |
| BC textures: 99.99% of Windows and 91% of macOS browsers surveyed. ASTC: 96% of macOS, 0.06% of Windows. So BC is the common packed format on the two measure laptops | [Web3D Survey, BC](https://web3dsurvey.com/webgpu/features/texture-compression-bc), [ASTC](https://web3dsurvey.com/webgpu/features/texture-compression-astc), read 27 December 2026 |
| Iris Xe G7 (80 units) scores 57% of the 8-core M1 chip over 11 benchmarks | [Notebookcheck](https://www.notebookcheck.net/M1-8-Core-GPU-vs-Iris-Xe-G7-80EUs_10552_10395.247598.0.html), read 27 December 2026; the page does not date itself |
| No more than three flashes in any one second over a large area | [W3C, Understanding SC 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html), updated 17 September 2025 |
| Cloudflare R2's price for storage rises from January 2027, as the research says | Headlines of a search on 27 December 2026; I did not open Cloudflare's page |

### Not verified

- Any time on any graphics chip. Every cost in this review is an estimate, and I have marked the ones that
  are mine.
- That a picture drawn from a worker keeps arriving in Safari and Firefox while the page's thread is held.
- How each browser's own cache treats a repeated byte range.
- Whether a standard hosted Mac at GitHub gives Chrome a working WebGPU device.
- The two third-party reports on software WebGPU. They agree with each other and with the flags in the
  commit the plan cites, but neither is a primary source.
- The bytes I assumed for a packed tile, for a building's entry, and for the density of a city.
- My statement that some texture coders do not give the same bytes on every machine (B6). It is from memory.
- Whether the old Earth–Moon collision can be expressed as a clip. I have not seen it.

---


## Appendix A. Eight recipes in outline

For each subject: what its author knows and should give; what a template and the cook must work out; and
where the author would be forced to know the engine, or where the design has no answer. This is the paper
version of the stranger's test.

### A river

- **The author gives.** Its course as a line, stretch by stretch, with the years each course held, how sure
  that is and the source. Its width and depth along the course. How much it carries by season. What its bed
  and banks are made of. Where and when it freezes. Its name and its rank.
- **The template and the cook make.** From far away, a line on the map of the globe, thinned by rank. Close
  in, the bed cut into the heights of the tiles it crosses, a ribbon of water with a width in metres and a
  direction of flow, and the look of water. The link from "water" to its specimen and state. A look for
  speed. The outside that the parent holds.
- **Holes.** A ribbon with a width in metres is none of the ten kinds; "Lines" keep "their width on the
  screen", and "a prop for its water" stretches the word prop. Cutting the bed is an effect on ground that
  another recipe owns (A4), and it cuts the ground's history at the river's dates. Where the river meets the
  sea, nobody owns the shore; `Engine.md` asks for "one derived owner" of a coastline.

### A building in Rome that is built, altered and pulled down

- **The author gives.** Its outline on the ground and which way it faced. Its phases with years and how
  sure: built, rebuilt after a fire, stripped for stone, brought down, cleared. For each phase a model, or a
  kit with its numbers, and what each part is made of. Sources. Name and rank.
- **The template and the cook make.** The form for the fixed angle, from the model. Its place in each band:
  a house, part of a block, part of the built-up shape. Its strokes. The flattened ground under it. Its
  entries with years.
- **Holes.** "A model or pictures for the fixed angle" (A4). How it is turned (C2). A date known only as a
  range (B7). What stands on the site between phases. The built-up shape of a town by year and its single
  houses come from different sources; when they disagree, the design does not say which gives way, though
  "a mismatch stops the build".

### The Earth–Moon collision

- **The author gives.** The run of a simulation as states at keys, close together near first contact. The
  account it follows and its source. When it happened: the hour inside the run is exact, the year is not.
  What it ends and begins. Its rank.
- **The template and the cook make.** Coarser keys in time. Fewer points far away. The outside for the Solar
  System: a flash, a mark and a tick. The look for speed. The handover at both ends, into the molten Earth
  and the gathering Moon.
- **Holes.** What a clip is on the chip (C17, D3). The crossing in time at its end (A3). A stretch of exact
  time whose place on the main line is uncertain: `Engine.md` says "Display both facts", and the design's
  "named stretches" do not say how. The "separate record" of "what became of the matter" has no recipe. And
  milestone 1 must pass "with its collision taken out": then what does the Moon's "what it came from" point
  to? Say that the tree and the record of matter stand without any happening.

### The birth of Saturn

- **The author gives.** Saturn as a body with phases and years. Its track by date, including any drift
  inward and outward that the account holds. The account and its source. Its rings and moons as later
  children. Its rank.
- **The template and the cook make.** The mark and the track that the Solar System holds. The far look in
  each phase. A ring for speed.
- **Holes.** The gap Saturn opens in the Sun's disc is the disc's data. The design's diagram says "new: one
  recipe" and shows its siblings as "unchanged"; at the full standard it is an effect on a sibling (A4).
  Rival accounts of its track (E5). A body "gets a surface of tiles only once it has a stable one", and a
  body of gas never has one, so which stage draws it close in?

### The asteroid that ended the age of the dinosaurs

- **The author gives.** Where and when it struck, with the doubt. Its size, speed and angle. The crater, and
  how it was later buried. What followed and for how long: fire, a veil of dust and soot, cold, great waves.
  Sources for each. The asteroid as a thing, if it is to be chosen; its track before the strike is an
  example. Its rank.
- **The template and the cook make.** From far away, a flash and a veil that spreads over the globe by date.
  Close in, the fireball at the fixed tilt. The crater as an effect on maps and heights from that date on.
  A mark, a tick, and a mark for speed.
- **Holes.** The asteroid is not "a ball". A happening on a surface has no drawing path in the table of
  stages (A3). The crater changes the Earth's pages at every later date (A4). Years of darkness are a change
  of light that comes from no body, and only bodies "act through their marks".

### A great extinction

- **The author gives.** Its span, and how sharp its edges are. Counts of kinds of life through time, with
  sources: rows with years and mostly no place. Where its causes show on the Earth, as maps with years.
  Rival accounts. Its rank.
- **The template and the cook make.** A happening with a span, ticks and a band on the line of time, and
  layers for the maps.
- **Holes.** Rows with no place (B9). "Passed" tells of "A happening that the date has just run over"; a
  span needs entered and left. Nothing of it is drawn in the picture itself: the chart of loss belongs to
  the page, which must be able to ask for the rows. A recipe for data must say whether a number may be
  summed, as a count may, or not, as a rate may not; the research's rule for joining sets depends on it.

### Migration paths, with the tree of life

- **The author gives.** For each animal, a path over the globe with years along it and how sure. For the
  tree, each branch with its parent, the date it split and a source. Which animals belong to which branch.
- **The template and the cook make.** Lines that lengthen with the date, thinned by rank, with areas to
  hit.
- **Holes.** The tree has no place (B9). Picking a branch marks many paths at once (B9). That "the paths
  lengthen" means a line carries dates along its length, which the kind "Lines" does not yet say.

### A story

- **The author gives.** Stops, each a whole view (A1). The time of each leg and how it eases. Music, its
  points, and the right to use it. A card for each stop. What to mark and which layers to show.
- **The engine and the page make.** The path is a journey in the contract. The engine loads ahead. The page
  keeps the clock from the music and tells the engine where on the path it is.
- **Holes.** Everything in B9. Also: a leg between two different chosen things (a galaxy, then the Sun, then
  the Earth) needs a planned way out and in, and the design does not say who plans it. What the date does
  during a leg is not said. "One press returns to where the story was" needs hold and go on.

**Where an author is forced to know the engine today.** Choosing which of four kinds each part of a river
is. Painting "pictures for the fixed angle". Editing another recipe's ground by hand to leave a crater or a
bed. Writing WGSL for a look. Knowing that a clip belongs to the System stage. Each has a fix in A4.

---

## Appendix B. The fifteen promises, one by one

| No. | Promise | Does the test prove it? | Can the test be built? | Change |
|---|---|---|---|---|
| 1 | A picture follows from the view and the release alone | No. It is true only of a settled picture, the view lacks fields, and three chosen routes are a thin sample | Yes, without a chip, by comparing plans | A1 |
| 2 | The visitor is never lost | Mostly. The angles, and what the pin follows, are not checked | Yes, in the brain | Add both to the test |
| 3 | Always in, always out | It proves that something is prepared for every piece of date and scale. It does not prove that each decade shows anything new (C1) | Yes. Its cost grows with pages, materials and states, not with pixels | Add a sweep on the tiny worlds: top to bottom at 100 random things and dates, settled, with no empty picture |
| 4 | A crossing matches | No. "Compares" has no measure, the cook cannot draw (B5), and crossings in time are left out (A3) | Yes on the tiny worlds. The cost at scale is open | Adopt the numbers of `Tests.md`: a jump of at most 0.25 px, drift of a pinned point at most 0.1 px, light within 2% |
| 5 | A parent stands alone | Yes. A good test. "Right" needs a reference: the same view with the child loaded | Yes | Add a choice made at 32, 128, 192 and 256 px, from gate 3 |
| 6 | Time is exact, and any date opens directly | Yes for what is there. Ticks and stretches are not yet defined | Yes, in the brain | Add a stretch whose place on the main line is uncertain, and dates given as ranges |
| 7 | There is always something true to draw | Yes, once the design says what stands in when the date leaves what is held: the level above in time, marked as coarse | Yes | State it. Keep the coarsest levels in space and in time always held |
| 8 | The room is fixed | It proves the engine's own count, which is a lower bound | Yes | B15 |
| 9 | Nothing waits | A rule in the checks cannot prove it. A slow shader is not among the faults | Partly | B14. Watch for long tasks during journeys |
| 10 | Everything is an action | The folder lines prove the page uses only `act` | Yes | Add a replay: a person's session, replayed as actions, gives equal settled plans |
| 11 | The universe tells what it shows | It cannot pass while the chip side runs in the page | Yes, after B2 | Say what "in step" means in pictures of delay. Name the two faults apart |
| 12 | Any pace can be drawn | It asks for an average the cook cannot make, and tests one scene | Partly | B1 |
| 13 | What sits on top needs nothing new | Yes, by building one of each in milestone 2 | Yes | Add the actions and notices of B9 first, by decision, as the plan's risk table allows |
| 14 | The engine names nothing | The scan finds names only. The claim about pages is false for shared ground | Yes | A4 and B10 |
| 15 | Change costs only what changes | Yes, once it has a number. On my estimate it may pass with no effort at the scale of a town | Yes | B7 |

**Promises that are missing.**

| No. | Promise | Test |
|---|---|---|
| 16 | What is shown says how sure it is. An example, a slowed motion and an untested idea are each marked | For 1,000 random pixels of settled views, "ask what is there" returns a source or one of the marks. Each mark is on the list of photographs |
| 17 | A link outlives a correction and a removal | Cook a release and make links. Cook a second with one correction and one removal. Each link opens its own release unchanged, and in the new one opens what lies round the thing and says so |
| 18 | A lost device comes back | Lose the device in mid-journey. The same view returns within 3 s |
| 19 | The cook repeats itself | The same inputs give the same page names on two machines |
| 20 | Nothing flashes | Brightness over a quarter of the picture never alternates more than three times a second, at any pace |

---

## Appendix C. The numbers and the parts, judged

### The proposed limits

None is measured. The last column is my judgement, to be replaced by the golden frames of A2.

| Proposed limit | Recomputed | Plausible on integrated graphics? |
|---|---|---|
| 13.5 ms on the chip for 95% of pictures at 1280 × 720 | Leaves 3.17 ms of a 16.67 ms picture | On the M1, plausible for a lean picture with bounded steps. On an Iris Xe class laptop the same work is about 21 ms by the index in section 9, so content must be budgeted for that laptop, or it runs at 30 a second. On a 2018 class of chip, not at this look |
| 512 MiB on the chip | The rows of `Tests.md` sum to 444 to 496 | Plausible. Both laptops share memory with the system, and an 8 GB Air with other tabs open is the tight case |
| 256 MiB in the page | 80 + 64 + 48 + 32 + 32 | Plausible only as buffers the engine sizes itself (B15) |
| 2.4 MB a second on a 30 Mbit/s line | 3.75 MB/s raw, 3.0 at 80%, less 0.6 held back | Sound as a planning number. A zoom at one power of ten a second passes 3.3 levels a second. With about 30 tiles a level, three layers and 40 KiB a tile it would want about 12 MB a second, so a steady zoom shows roughly one level in five and sharpens after it stops (the tile size is my assumption). That is normal for a map, and it is why the ink must hold on coarse data (A2) |
| 128 KiB for a first page | 55 ms on the line plus a 60 ms trip | Sound. `Tests.md` shows that a click at 192 px during a fast zoom leaves no bytes at all, so the outside held by the parent must carry the first pictures |
| 3 s and 1.5 MB to a first useful picture at 15 Mbit/s | 1.0 s on the line; the research's own sum is 2.3 to 2.5 s | Tight. The first build of shaders on Windows is the risk, and it is not in any trial (B4) |
| About 30 million height reads a picture | 29.49 million; 1.77 billion a second | Plausible in count. The reach is the real problem, as the design says, and one means of shadow would do at first (D4) |
| 50 ms from input to a visible change, for 95% | Three pictures | Plausible with one hop between threads |
| 2 ms for the brain | | Easily. Finding tiles by arithmetic is far cheaper than this, so the brain does not need a thread of its own (D6) |
| 99% on time; 20 ms for 99%; never above 33.4 ms | 72,000 pictures a journey | The first two are plausible. The third is not, as worded (B3) |
| Motion full to 18 cycles a second, gone above 30 | From the research's table for a box shutter at 60 a second | Right for false motion. Wrong for flashing (B1) |

### The parts the review was asked to examine

| Part | Can it be built in WebGPU on the measure laptops? | Note |
|---|---|---|
| Four stages and the shared half | Yes | Four targets of 4 + 4 + 8 + 8 = 24 bytes a pixel fit the default limit of 32 that the research lists. In Deep space nothing has a surface, so the shared picture is empty there and the look lives in the pass for clear things. "One world" then rests on tone and line alone |
| One pyramid, drawn at one level | Yes, on flat ground | A change of level is a whole-screen event (A2). Steep ground is rightly left to a test |
| The 45° parallel view and the turn into it | Yes | The numbers are the Earth's (B10). Heading and poles (C3) |
| Crossings with two things in one room | Yes | The blend, the frame of the angles and crossings in time are undefined (A1, A3) |
| Levels in time, and the average at speed | Not as written | B1 |
| Shadows by height reads and a Sun depth picture | Yes | No bound at a low Sun (C5). Begin with one means (D4) |
| Exact time | Yes | The size of a tick in each stretch, and the exact map between stretches, are still to be written |
| Precision over 205 doublings | Yes, and easily | Section 9 |
| The picture of identities, read back for hover | Yes | One to three pictures of delay, by my estimate. Marks need areas to hit (B17) |
| Packs read by byte range | Yes | Caching and the cost at the origin are untested (B4) |
| Fixed rooms and whole swaps | Yes | Counted by the engine (B15). A texture array has 256 layers by default, so tiles live in a few arrays or atlases |
| The cook | Yes. Its size is unknown | Below |

### How large is the cook's job?

For pictures on the ground, bytes grow as: area covered ÷ (size of a texel)² × bytes for a texel × 4/3 for
the levels in space × the count of keys in time, and up to twice that if levels in time are kept as
averages. For things with lives, bytes grow as lives × bytes for an entry, times at most two. One layer of
the whole Earth at one key, at half a byte for a texel (my assumption):

| Level | Metres to a pixel | Whole Earth, one layer, one key |
|---|---|---|
| 6 | 611 | 0.8 GB |
| 10 | 38 | 0.2 TB |
| 12 | 9.5 | 3.3 TB |
| 14 | 2.4 | 53 TB |
| 16 | 0.6 | 844 TB |
| 19 | 0.075 | 54,000 TB |

So the whole Earth can be held to about level 10 or 12 for a few layers, and the near levels exist "only
where a place has that much to show", as the design says. Three multipliers decide the rest, and none is
priced in the documents: the count of keys for layers that change everywhere, where the plates are the
worst case (B16); the time `prove` spends drawing both sides of crossings (B5); and how many pages one edit
renames (B6). The plan records "Hours, bytes, and the pages that one edit rebuilds… from milestone 2". Give
each of the three a limit there, not only a record.
