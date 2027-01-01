# Learn in the Tile

## A first visit

The [Tile](explorer.md) is the [Control Panel](../why-omnia.md#the-control-panel). In the local learning edition, open the pill at the top left to see Home beside the world. Open `/omnia/?page=learn` for the full map. Use the sliders to move the world in time and scale. Selecting either label opens its detailed controls. Scroll up on the map itself to leaf through earlier time sheets. Drag, use the date control or select a date directly. The sheets have a separate clock.

Select Physics. Explore the Solar System to travel, open a subject to go deeper, or select **Kinetic energy** to try an experiment. Compare the impact with the bicycle. Hold mass fixed and double speed. The energy quadruples. The fraction converted to heat is an assumption you can vary. Both examples share one position, path step and note. Teal rings mark earlier visits.

In **Views**, try **Latitude & sunlight**, open its lesson and adjust time. Switch to **Light travel time** and change scale. **Turn off** removes the drawing at the current location. **Return** restores the original place, date and scale. The [panel](../../apps/omnia/control-panel.ts) resolves named requests from the visible reader. The [drawings](../../apps/omnia/lenses.ts) follow the reported picture. Other map layers are hidden while a study View is active. The latitude diagram uses the daylight lesson’s orbit approximation. The rings use vacuum propagation in the picture plane.

Open `/omnia/?page=learn&idea=kinetic-energy--brakes` to start with the bicycle. The page address travels in the query next to the world’s own fragment. A link omits drafts, slider values and temporary overlays. The reader alone at `/tile/` works without the host.

Return Home. Select Mathematics and try **A loop round a hole**. Change the radius until the circle touches the puncture, then move through it. Watch the count change. A curve through the missing point has no winding number about that point.

Open **Geometry & topology**. A click on a node opens its lesson. **Choose steps** changes the map to a path editor. Pick Topological spaces, Topological invariants and Homology. The numbers are your order. Choose a node again to remove it. Leave selection mode to read.

In **My path** you can move or remove steps, undo the last edit and add any missing foundations. Try adding Homology by itself. The reader offers to insert the ideas it assumes. A shared foundation appears once, before the first step that uses it. An exercise score never gates a lesson.

Use **First ideas** for one illustrated question from each of the fourteen fields. Every question has an experiment, feedback, further reading and three connections. The 116 subjects in the index describe a wider course of study. Two subjects have detailed lesson maps in this edition. Geometry and topology has 26 lessons. Field theory has 30. An outline or a reading list is not counted as a lesson.

## One geography at every depth

The map inside Learn is independent of the Earth view. Hover over a landmark or focus it with the keyboard to follow links between questions. Open a field to see its subjects. The flag opens an experiment, a book opens a lesson map and a diamond opens a reading outline. Use **All fields** to step back. The number beside a field on a personal route is the first step in that field. If the path crosses fields, expand the map in **My path** to see it change as you reorder the steps.

In a lesson, select the world miniature in the margin or in the bar. The same landmark is pinned alongside a local graph and a list of destinations. The gold dot is the current stop. **Escape** closes the overlay and leaves the page, scroll position and draft in place. Choosing a different destination opens that page. The native detailed module map is still available from the local graph on a deep lesson.

### Extending the map

- The [relief builder](../../tools/build/learning/relief.ts) publishes one set of field coordinates in a 1000 by 610 plane along with a shaded background. WebP is used when the optional cwebp command is installed. Otherwise the build embeds a lossless PNG in the same local edition. The shape and area of a region give it an identity. Its area says nothing about the extent or importance of the field.
- The [atlas renderer](../../apps/omnia/study/atlas.ts) draws the same projection at three sizes. Keep the field keys stable. For a new field give it a permanent location and an engraved landmark. Register its question and links in the [first ideas](../../apps/omnia/study/domains.ts). Related questions describe possible journeys. Only the book's prerequisites can add missing foundations.
- The [front page](../../apps/omnia/study/chart.ts) uses the ten time sheets of the supplied edition. Each field first appears with its earliest example in that edition. The [animated scenes](../../apps/omnia/study/era.ts) are illustrative reconstructions. These dates describe selected phenomena and do not date disciplines. User playback pauses while the Tile is hidden. Reduced motion keeps each scene legible at rest.
- The [field maps](../../apps/omnia/study/field.ts) take the names and prerequisite edges from the subject index. Assign a new subject an unused position on its field. The small screen layout arranges the same destinations in two columns. The wider atlas retains its projection at every width. The [reader](../../apps/omnia/study/reader.ts) resolves field, subject, module and lesson identifiers for the [locator](../../apps/omnia/study/locator.ts). A deep lesson uses the module's own coordinates and dependencies.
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
