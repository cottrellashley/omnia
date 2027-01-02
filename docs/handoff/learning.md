# Learn in the Tile

## A first visit

The [Tile](explorer.md) is the [Control Panel](../why-omnia.md#the-control-panel). In the local learning edition, open the pill at the top left to see Home beside the world. Open `/omnia/?page=learn` for the full map. Use the sliders to move the world in time and scale. Selecting either label opens its detailed controls. The supplied edition uses Theory Space’s own time sheets. In the local sample, scroll up on the map or drag down for earlier dates. Scroll down for later ones. Select the date for all ten sheets. With the date focused use the arrows, Home and End. These dates leave the world clock alone.

Select Physics. In the supplied book choose **Explore subjects** for the field directory. Explore the Solar System to travel, open a subject to go deeper, or select **Kinetic energy** to try an experiment. Compare the impact with the bicycle. Hold mass fixed and double speed. The energy quadruples. The fraction converted to heat is an assumption you can vary. Both examples share one position, path step and note. Teal rings mark earlier visits.

In **Views**, try **Latitude & sunlight**, open its lesson and adjust time. Switch to **Light travel time** and change scale. **Turn off** removes the drawing at the current location. **Return** restores the original place, date and scale. The [panel](../../apps/omnia/control-panel.ts) resolves named requests from the visible reader. The [drawings](../../apps/omnia/lenses.ts) follow the reported picture. Other map layers are hidden while a study View is active. The latitude diagram uses the daylight lesson’s orbit approximation. The rings use vacuum propagation in the picture plane.

Open `/omnia/?page=learn&idea=kinetic-energy--brakes` to start with the bicycle. The page address travels in the query next to the world’s own fragment. A link omits drafts, slider values and temporary overlays. The reader alone at `/tile/` works without the host.

Return Home. Select Mathematics and try **A loop round a hole**. Change the radius until the circle touches the puncture, then move through it. Watch the count change. A curve through the missing point has no winding number about that point.

Open **Geometry & topology**. A click on a node opens its lesson. **Choose steps** changes the map to a path editor. Pick Topological spaces, Topological invariants and Homology. The numbers are your order. Choose a node again to remove it. Leave selection mode to read.

In **My path** you can move or remove steps, undo the last edit and add any missing foundations. Try adding Homology by itself. The reader offers to insert the ideas it assumes. A shared foundation appears once, before the first step that uses it. An exercise score never gates a lesson.

Use **First ideas** for one illustrated question from each of the fourteen fields. Every question has an experiment, feedback, further reading and three connections. The 116 subjects in the index describe a wider course of study. Two subjects have detailed lesson maps in this edition. Geometry and topology has 26 lessons. Field theory has 30. An outline or a reading list is not counted as a lesson.

## One geography at every depth

The map inside Learn is independent of the Earth view. In the sample, hover over a landmark or focus it with the keyboard to follow links between questions. Open a field to see its subjects. The flag opens an experiment, a book opens a lesson map and a diamond opens a reading outline. Use **All fields** to step back. The number beside a field on a personal route is the first step in that field. If the path crosses fields, expand the map in **My path** to see it change as you reorder the steps.

In a lesson, select the world miniature in the margin or in the bar. The same landmark is pinned alongside a local graph and a list of destinations. The gold dot is the current stop. **Escape** closes the overlay and leaves the page, scroll position and draft in place. Choosing a different destination opens that page. The native detailed module map is still available from the local graph on a deep lesson.

### Extending the map

- The [adapter](../../tools/build/learning/assemble.py) retains the supplied front page, time sheets and native miniatures. The [book map](../../apps/omnia/study/book-map.ts) supplies the text and links for the facing page and its narrow layout. Keep `#map` and `#map--physics` for the book. The **Explore subjects** link opens `#region-physics`, the Omnia directory with the field’s experiments and world visits. Use a field key in `region-` links. Keep lesson IDs and note keys unchanged.
- A book inset owns one live miniature. Resize fits it. Removing it releases it. For the path, the book supplies a normalized position for the first subject in each field. When no position is available the link stays in a list. Missing markers must not be placed at invented coordinates. Check the book on the original archive before relying on those positions.
- The [sample atlas](../../apps/omnia/study/atlas.ts) illustrates the ten dates with original art. Its [ground](../../apps/omnia/study/ground.ts), [sky](../../apps/omnia/study/sky.ts), [shore](../../apps/omnia/study/biosphere.ts) and [culture](../../apps/omnia/study/culture.ts) share a 1000 by 610 plane. Draw a new example as a group keyed by the sheet ID. The reader reuses the drawing in lesson maps and My path. The examples are teaching illustrations. The time of an illustration says nothing about when a discipline began or a claim became true.
- The [sample front page](../../apps/omnia/study/chart.ts) keeps the drawing mounted while [date controls](../../apps/omnia/study/turn.ts) change the selected sheet. A higher index is earlier. A field or example is present when its `data-since` is at least the selected index. A road needs both ends. Keep landmarks and hit areas fixed. Add the field question and links to [first ideas](../../apps/omnia/study/domains.ts). Only the book’s prerequisites can add missing foundations.
- The [field maps](../../apps/omnia/study/field.ts) take the names and prerequisite edges from the subject index. Assign a new subject an unused position on its field. The small screen directory arranges the same destinations in two columns. The wider atlas retains its projection at every width. The [reader](../../apps/omnia/study/reader.ts) resolves field, subject, module and lesson identifiers for the [locator](../../apps/omnia/study/locator.ts). The locator reuses the field’s wide drawing with its contours and curved paths. A deep lesson uses the module's own coordinates and dependencies.
- Check direct addresses, search, Back, the overlay, a cross-field route and phone widths after an edit. The assembled check exercises the genuine interfaces of the local edition. It needs the reviewed source archive and a compatible world build.


## The connection to the world

- In the learning edition the top bar keeps Home, Learn and Search. Pages holds Library, Views and the open work. A direct learning link starts expanded. Restore shows the world beside the lesson, or above it on a phone. A visitor's explicit placement is remembered.
- The name beside the circle opens questions about the current view. The observation page follows Omnia. Suggestions use the subject, its kind and the width of the picture. The date describes the picture. It does not date a mathematical assertion. Selecting a lesson keeps it open as the world changes. Daylight and Light echo open as separate activities.
- The [bridge](../../apps/omnia/learning.ts) sends version 1 messages only between the same origin and the expected panel. It publishes the latest observation outside the drawing loop, at most ten times a second while the page is visible. Read the reported view, focus, pick, pointer, surface, layers and labels as separate observations. A label is not a catalogue of every visible object. Do not guess a location from a retained angle.
- Opening or closing a lesson never issues a travel command. Each figure has its own controls. The time sheets are a teaching diagram and their spacing is illustrative. Text size, Search, Back and page visibility pass between the retained page and its host. The embedded book can ask for an existing activity. It cannot run an arbitrary command.
- Paths, notes, visited lessons, understanding and the last lesson use local browser storage for this origin. Reopen on the same host and port. A request for another site or another browser does not carry them over. Short exercise feedback and figure settings are local to the open lesson.

## Rebuild this edition

The [builder](../../tools/build/learning/edition.ts) takes a copy of the supplied book and the worlds from a compatible built Omnia folder. The [adapter](../../tools/build/learning/assemble.py) checks the archived edition before reading a fixed list of files. An unfamiliar edition stops the build so the joins can be checked. Only generated output contains the supplied book, its typefaces and its typesetter. The output keeps its notices. A normal build without those files leaves the Learn activity out. The source archive stays unchanged.

With the project dependencies installed, use Node 22.20 or newer and Python 3. The last folder must be new. Use a built world from this branch or from the explorer work at a74afd76.

```sh
node tools/build/learning/edition.ts "$HOME/Downloads/Theory Space.zip" dist film/learning --serve
```

Open the address printed by the command. The direct reading link ends in `/omnia/?page=learn`. The independent book is at `/tile/`. In another shell run the [assembled reader check](../../tools/ride/learning.ts).

```sh
node tools/ride/learning.ts film/learning
```

## Add an idea

Start from a question a reader can test. The [field lessons](../../apps/omnia/study/domains.ts) declare a question, a subject key, search words, a diagram that changes, a check with explanations, a source and the next questions. Reuse an existing subject key from the supplied plate index. The [reader](../../apps/omnia/study/reader.ts) keeps suggestions separate from prerequisites. When extending a deeper map, match a node to its [lesson](../../apps/omnia/study/geometry.html), [figure](../../apps/omnia/study/geometry.ts) and references. Check the [lesson join](../../tools/build/learning/geometry.py). Add a path from the first experiment, test the drawing where a mathematical quantity ceases to exist and make sure Back returns to a useful place.

## Run without the supplied book

The [local sample](../../tools/build/learning/sample.ts) uses repository sources only. It shares the Control Panel, reader, locator, first ideas, investigations and Views. Its original illustrated plate lets us check the interactions in Cloud. It cannot establish how the private book looks. Its [small site](../../apps/omnia/study/sample/sample.ts) supplies an original subject index, example dates, local notes, search and routing. It has 14 regions, 16 subject outlines and four Physics investigations in addition to the 14 first ideas. The supplied book remains the place to test its 116 subjects and deep lesson maps.

After `npm ci`, run these commands from the repository root. The first cooks the tracked cosmos and test world from scratch without fetching packs. It can take a while. Output is local to `film/panel`. A rebuild replaces that generated site.

```sh
node --max-old-space-size=10000 --max-semi-space-size=128 tools/build/learning/sample.ts --serve
```

Open the printed address. For changes inside the reader, add `--reader` to reuse the cooked site. For the standalone sample alone use `node tools/build/learning/sample.ts --book-only --serve`. This builds `film/reader` and needs no world. The [walkthrough](../../tools/ride/panel.ts) defaults to pinned Chrome. To use installed Chromium for interactions on Cloud, run the matching command in another shell.

```sh
OMNIA_CHROMIUM=/usr/bin/chromium node tools/ride/panel.ts film/panel --capture
OMNIA_CHROMIUM=/usr/bin/chromium node tools/ride/panel.ts film/reader --book-only
```

The sample keeps progress in its own browser storage keys. Reuse the same origin and port. Notes, path, attempts and understanding survive reload. Continue remembers which kinetic energy example you chose. The trial values last for the open reader. A world without the cosmos hides the Earth visit and sunlight controls in the reader. Back closes search or the location map first. An open menu pauses the lesson without dropping the idea from its link. A world visit changes the world fragment. Return restores the saved world. Back from Views restores the reading.

## Follow motion into heat

Select the Earth formation sheet and open Collision. Two carts stick. Compare their shared speed with the incoming speed. Follow the question into Kinetic energy. Change the heating share, double speed and choose Bicycle brakes. In Thermal transfer compare the brake energy from that trial with a pad and rim in contact. Return to check the same sliders and illustration. My path offers the three steps together. A visit, answering a check and marking a Page understood are separate actions.

A cart collision illustrates how forward kinetic energy can change even as momentum is conserved. A heat fraction is an assumption. The isolated pad and rim predict a final temperature under stated assumptions. The comparison treats the pad as receiving the entire brake share first. No model here reconstructs an event on Earth. The Earth button visits the world at its own date. The dates on the fan describe examples. They do not date a discipline, a discovery or the truth of a statement.

The direct links use `/omnia/?page=learn&idea=` followed by `collision`, `kinetic-energy`, `kinetic-energy--brakes` or `thermal-transfer`. The suffix selects a demonstration. Both kinetic energy links share one note, path step and map node.

### Add a connected investigation

1. In [domains.ts](../../apps/omnia/study/domains.ts) add a unique, lowercase ID to `investigations`. Use an existing subject ID in both editions. Its subject determines the region. Keep the same ID for future revisions. Add a question, search terms, source with section and URL, an explicit model limit, controls, a labelled figure and a check with feedback. Use the shared figure functions. Keep executable code out of data modules.
2. Use `related` for onward Page IDs and `connects` for lines to nearby IDs on the same sheet. Neither makes a prerequisite. Add a return link from a neighbour. Give the new node an unused fixed position in [field.ts](../../apps/omnia/study/field.ts). The reader uses those coordinates again in the locator. Search, notes, attempts and path controls use the same Page ID.
3. Optionally set `target` to an existing destination such as `earth`, or `view` to `light-time` or `sunlight`. Omit both for an abstract idea. Only a deliberate click requests a named action. The [host](../../apps/omnia/control-panel.ts) resolves it. A Page cannot supply a camera or a script. State what the drawing assumes and when it applies.
4. Test the direct link, edge, mini-map, trial, budget or other invariant, keyboard and phone. Check the supplied edition separately whenever its archive is available.

## Earlier catalogue continuity

The owner reports a separate local-only branch `change/0037-knowledge-catalog` at `a42b33d3`. It is outside this checkout. Nothing here imports it.

OKF 0.2 Markdown uses YAML `x-omnia-entry` and `x-omnia-contribution`. Preserve earlier files byte for byte. A correction appends a complete revision with the same ID and kind, a later recorded UTC time and a reason. Keep multiple parents, aliases, Page and world IDs. Claims cite a source ID, revision and locator with qualifiers, original units, terms and upstream inputs. Keep observed, reconstructed, estimated, illustrative and counterfactual evidence distinct. Keep alternatives separate. Markdown `omniaModule.path`, `kind`, `subjects` and `claims` use `id@revision` pins for references.

A future crosswalk should connect the earlier collections and 17 fields to the 14 learning regions by stable ID. Keep a region such as `cities/nyc` or `epochs/earth-formation` distinct from a recurring phenomenon such as `phenomena/lightning`, an occurrence such as `events/sandy` (45 analysed fixes), or an abstract study such as `guides/beauty`. One honest example can explain a recurring class. Source records are leads. They do not count as authored lessons. No catalogue data or crosswalk is bundled here.

### Sources

The owner identified these references on the earlier local branch only. The references there are `top/knowledge/README.md`, `apps/omnia/knowledge/{types,modules}.ts` and `docs/handoff/{catalog,catalog-modules,reference-library}.md`.
