# Decision notes

A decision note records one choice that changes the design, the plan, the gates, the limits or the contract. It is short, and it is written before the code that depends on it.

## When a note is needed

- A change to anything under `contract/`.
- A change to a number in `docs/limits.md` or a pass mark in `docs/gates.md`.
- A choice between two ways of building a part, where the design leaves it open.
- Anything that gives up something the design promises.

A note is not needed for ordinary code inside one folder, behind its interface and its tests.

## How a note is written

Copy `0000-template.md` to a free number. Agents that build side by side each have a block of numbers of their own. Fill in every heading. The same change that adds the note also updates the text it changes, in `docs/design.md`, `docs/plan.md`, `docs/gates.md` or `docs/limits.md`. A note never stands in for an out-of-date document.

## Who decides

| Kind of choice | Who decides |
|---|---|
| What a visitor sees or can do | The owner. An agent writes the note as "proposed" and lists it in `docs/open-questions.md` |
| How the engine is built | The agent doing the change, by a note, within the design |
| A proposed limit that a laptop has now measured | The numbers decide. The note records them and the file they came from |

## Where the list of notes is

The folder is the list. The name of each note says what it decides, and its first line says it in words. The table below holds the notes up to 28 December 2026, and no line is added to it.

## The first notes

Notes 0001 to 0013 were written on 28 December 2026. They apply the ten blocking fixes of the three independent reviews in `docs/review/`.

| No. | Decision |
|---|---|
| [0001](0001-one-source-of-truth.md) | The repository is the one source of truth, in a stated order of authority |
| [0002](0002-the-view.md) | What a view holds, and the frame its angles are measured in |
| [0003](0003-exact-time.md) | Exact time as a day number and nanoseconds, with finer clocks where needed |
| [0004](0004-fast-time.md) | At speed a thing shows a designed look, and nothing flashes |
| [0005](0005-authors-layer.md) | Things, happenings, parts, templates and effects |
| [0006](0006-the-directory.md) | A directory finds every page, and a page is one file at first |
| [0007](0007-folders-and-threads.md) | Corrected folder lines, and one engine worker that owns the canvas |
| [0008](0008-the-look.md) | Strokes live on things, drawings change at bands, ink is drawn at the screen's size |
| [0009](0009-the-middle-of-the-zoom.md) | Typical ground fills the scales that no data covers |
| [0010](0010-the-real-scope.md) | The drawing paths, the crossings in scale and in time, and who owns a pixel |
| [0011](0011-milestone-1-in-three.md) | Milestone 1 is built in three parts, on a contract at version 0 |
| [0012](0012-simplifications.md) | The simplifications taken now, and those left open |
| [0013](0013-owner-answers-assumed.md) | The owner's choices that are assumed until the owner confirms them |
| [0014](0014-the-one-command.md) | The one command, its tools, and the files that code reads from the pages |
| [0015](0015-exact-time-in-words-and-numbers.md) | How exact time is written, rounded and refused |
| [0016](0016-how-a-recipe-is-written.md) | How a recipe is written, and how it is refused |
| [0017](0017-places-up-and-tiles.md) | How places are measured, which way is up, and how a globe is cut |
| [0018](0018-the-chip-layer.md) | The chip layer, and the browser that draws its pictures |
| [0019](0019-the-rig.md) | The rig, its ten numbers, and what it cannot tell |
| [0020](0020-where-the-pages-are-published.md) | Where the pages are published |
| [0021](0021-the-photographs.md) | The photographs, and when two pictures are the same |
| [0022](0022-notches-and-addresses.md) | A page is notched at its dates, and a page of the directory is found by its address |
| [0023](0023-pages-and-grids-of-distances.md) | How a page is laid out, and how an outline becomes a tile |
| [0024](0024-what-shows-on-the-way-in.md) | What a picture shows on the way in, by its width alone |
| [0025](0025-what-a-click-keeps-and-what-a-plan-holds.md) | What a click keeps in detail, what a plan holds, and what the brain may ask |
| [0026](0026-the-rules-of-the-ink.md) | The rules of the ink: where strokes begin, what the picture holds that every stage fills, and what the moving town showed |
| [0032](0032-the-directory-cover-and-the-record.md) | How the directory is shared out, how cover is proved, and what the cook remembers |
| [0040](0040-what-is-in-front-and-what-stands-in.md) | Which frame is in front, where the eye stands, and what stands in for a chosen thing |
| [0041](0041-the-middle-of-the-picture.md) | Where the middle of the picture is, and what a click leaves over |
| [0042](0042-what-counts-for-nothing-is-refused.md) | What counts for nothing in a recipe is refused |
| [0043](0043-an-opened-link-fits-its-release.md) | An opened link is held against its release |
| [0044](0044-where-two-rules-of-a-view-meet.md) | What a view shows where two of its rules meet |
| [0045](0045-what-the-one-command-lets-through.md) | What the one command refuses, and what it lets through |
| [0046](0046-marks-and-when-gates-fall-due.md) | Which picture a mark counts in, the limits of the mode at 30 pictures a second, and when a gate falls due |
| [0047](0047-a-drag-and-the-place-under-the-eye.md) | What a drag does, what lets go of a chosen thing, and what carries the place under the eye |
| [0048](0048-how-a-ball-changes-with-time.md) | How long a ball takes from one phase to the next, when it has a ground, and what the eye does meanwhile |
| [0049](0049-what-lies-on-a-plate-goes-with-it.md) | Whatever lies on the ground names the plate that carries it, in every sort of layer |
| [0050](0050-what-a-journey-shows-between-two-stops.md) | What a journey shows on the way from one stop to the next |
| [0051](0051-when-the-chip-breaks-down.md) | What follows when the chip fails, breaks down or refuses, and what a pool refuses |
| [0052](0052-the-build-goes-on.md) | The build goes on while it waits for a laptop or an answer, and a view may say "not made yet" |
| [0053](0053-one-door.md) | One door to the engine, one notice for each picture, and what becomes of an action |
| [0054](0054-the-engine-is-joined.md) | How the cook's pages, the loader, the brain and the loop are joined, and where two small worlds can be moved about in |
| [0060](0060-small-pages-of-the-directory.md) | A page of the directory speaks of 16 tiles, and a name has 32 digits |
| [0062](0062-ground-as-heavy-as-real-ground.md) | The trials draw and unpack as much ground as a real picture holds |
| [0063](0063-pixels-go-through-open-buffers.md) | Pixels go to the chip through buffers that lie open |
| [0064](0064-when-a-picture-is-drawn.md) | How often a picture is drawn on a fast or a slow screen, and that none is drawn where nothing is new |
| [0065](0065-several-slots-in-a-layer.md) | A pool can have more slots than a texture has layers, and the room for ground has 384 |
| [0066](0066-the-order-of-loading.md) | The order in which tiles are asked for, and how much is under way at once |
| [0067](0067-how-much-is-under-way.md) | How the loader learns how many bytes may be under way at once |
| [0068](0068-a-check-against-waiting.md) | A check in the one command refuses whatever a picture could wait for |
| [0069](0069-how-pages-are-fetched-and-taken-in.md) | How pages are fetched, checked and unpacked, how much is taken in for a picture, and what happens when one does not come |
| [0080](0080-how-a-place-is-added-up.md) | How a place is added up, how it reaches the chip, and how two levels of ground are mixed |
| [0081](0081-what-stands-in-front-and-behind.md) | What stands in front of the chosen thing goes clear, and the stars behind a body are a backdrop |
| [0090](0090-space-is-seen-in-perspective.md) | Space is seen in perspective, and the ground is seen flat |
| [0091](0091-how-moving-feels.md) | How moving feels: the glide, a click, a flight, and the steps of time |
| [0092](0092-as-sharp-and-as-smooth-as-the-screen.md) | In space, as sharp and as smooth as the screen |
| [0093](0093-what-is-taken-from-openspace.md) | What is taken from OpenSpace, and how it is marked |
| [0094](0094-openspace-is-the-main-reference.md) | OpenSpace is the main reference, and Omnia is an engine of its own |
| [0130](0130-what-stands-on-the-ground.md) | What stands on the ground, and how it is cut into pages |
| [0150](0150-outlines-are-cut-by-dates.md) | The outlines of a map are cut by dates into pages with a limit |
| [0151](0151-how-a-name-is-typed.md) | What a person types when looking for a name, and so what a name is sorted by |
| [0152](0152-cover-round-a-thing-in-space.md) | What the index of cover says of the space round a thing, from whichever side it is seen |
