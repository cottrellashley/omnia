# Learn in the Tile

## A first visit

Open **Learn** in the [Tile](explorer.md). The Context map is the front page. Select Mathematics and try **A loop round a hole**. Change the radius until the circle touches the puncture, then move through it. Watch the count change. A curve through the missing point has no winding number about that point.

Open **Geometry & topology**. A click on a node opens its lesson. **Choose steps** changes the map to a path editor. Pick Topological spaces, Topological invariants and Homology. The numbers are your order. Choose a node again to remove it. Leave selection mode to read.

In **My path** you can move or remove steps, undo the last edit and add any missing foundations. Try adding Homology by itself. The reader offers to insert the ideas it assumes. A shared foundation appears once, before the first step that uses it. An exercise score never gates a lesson.

Use **First ideas** for one illustrated question from each of the fourteen fields. Every question has an experiment, feedback, further reading and three connections. The 116 subjects in the index describe a wider course of study. Two subjects have detailed lesson maps in this edition. Geometry and topology has 26 lessons. Field theory has 30. An outline or a reading list is not counted as a lesson.

## The connection to the world

- In the learning edition the top bar keeps Home, Learn and Search. Pages holds Library, Views and the open work. A direct learning link starts expanded. Restore shows the world beside the lesson, or above it on a phone. A visitor's explicit placement is remembered.
- The name beside the circle opens questions about the current view. The observation page follows Omnia. Suggestions use the subject, its kind and the width of the picture. The date describes the picture. It does not date a mathematical assertion. Selecting a lesson keeps it open as the world changes. Daylight and Light echo open as separate activities.
- The [bridge](../../apps/omnia/learning.ts) sends version 1 messages only between the same origin and the expected panel. It publishes the latest observation outside the drawing loop, at most ten times a second while the page is visible. Read the reported view, focus, pick, pointer, surface, layers and labels as separate observations. A label is not a catalogue of every visible object. Do not guess a location from a retained angle.
- Opening or closing a lesson never issues a travel command. Each figure has its own controls. The time sheets are a teaching diagram and their spacing is illustrative. Text size, Search, Back and page visibility pass between the retained page and its host. The embedded book can ask for an existing activity. It cannot run an arbitrary command.
- Paths, notes, understanding and the last lesson use local browser storage for this origin. Reopen on the same host and port. A request for another site or another browser does not carry them over. Short exercise feedback and figure settings are local to the open lesson.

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
