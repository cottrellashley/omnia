# Pages inside Omnia

This guide describes the current reader. [The purpose](../why-omnia.md) and [the knowledge handoff](knowledge.md) explain how an article can be independent of geography, how [History](history.md) can link to it and when a Story may guide the world.

[Dated geography](geography.md) adds accounts from a file to Library while it is open. The local readings stay out of share links. Removing the file clears its readings. Published Franklin and Saratoga articles offer downloads of the dated places.

Open **Pages** beside History. **Library** searches subjects, events and places. Press Escape inside the Library to return to the article. The book opens only when asked. The other side of the window is still the live universe. Use **Following** to pin the page, move through space or time and press **Pinned** to follow again. Following a link inside a lesson pins the new article. Back and Forward belong to the reader. They restore its scroll position and the angle in the seasons figure.

| Control | Effect |
|---|---|
| Left or right half | The picture fits the other half. Below 700 CSS pixels the halves become top and bottom |
| Overlapping windows | Float over the picture. Drag the title bar to move and any edge or corner to resize |
| Arrows on the floating title bar | Move 16 CSS pixels. Hold Shift to resize |
| Four corners | Fill Omnia. Double-click the title bar to fill or restore |
| Close, or Escape while inside Pages | Return to the universe. Open Pages again to resume |

## Try it with the Earth

Open the Earth. Drag the month control from June to December. Watch the light cross the equator. The clock below the Earth stays where you left it. Read about the Moon through the link below the lesson. Go back. The month is still December. Follow the world again and pick a different object.

## How it fits

- [The site](../../apps/omnia/page.ts) imports the [window](../../apps/omnia/pages/window.ts) on first use. It forwards the same public picture notice as the rest of the site. Only an explicit visit in an article asks the site for a dated flight. Reading, searching and using a figure leave the world alone. A dock changes the actual size and origin of the picture. Hit tests use that origin. While a new frame is on its way, the old one keeps its proportions. Opening a lesson full screen keeps the same viewport behind it.
- [The choice of subject](../../apps/omnia/pages/subject.ts) uses a named pick if it still exists. Otherwise it uses the step at the foot of the picture. A change of date can remove a subject. While the camera travels, intermediate steps stay out of the reading trail. Repeated notices for one subject leave the article in place.
- [Placement](../../apps/omnia/pages/placement.ts) keeps one rectangle, the mode and where to return from full screen in local storage under `omnia.pages.placement`. If storage is unavailable it works for the visit. The last 50 readings live in memory. Closing Pages keeps them. Reloading clears them. An addressed article opens pinned again.
- [The book](../../apps/omnia/pages/book.ts) builds an article with text nodes, sources, a local figure and links. [The chapters](../../apps/omnia/pages/chapters.ts) supply the content. They are separate from the geography and from the engine's pages of cooked data.

## Add a lesson

For another lesson tied to a single existing thing, the first reader uses the stable thing id from a notice as its key. This shortcut is limited to those examples. For an idea or a story with dated episodes use [the History guide](history.md). Give it a name, field, opening paragraph, question, explanation, sources and the ids of related lessons. An optional local function returns an element. It receives the saved number for this visit to the article and a function to save a new one. Keep drawing and controls inside that element. Stop work when the figure leaves the screen. The [seasons example](../../apps/omnia/pages/seasons.ts) has its own time, supports reduced motion and saves only an angle.

The four short science lessons are the Earth, Moon, Sun and Solar System. The Earth figure uses a circular orbit and enlarged bodies. Its months mark stages of the orbit. It illustrates the tilt and sunlight, without predicting positions for the date on the globe. Subjects without text show the names and links available from the view. A material can only have its own article once the view identifies it. The first four lessons load together. For a large library, split the index from lesson bodies and fetch the requested chapter.

[Decision](../decisions/0273-the-pages-window.md) · [Browser tests](../../tests/omnia/omnia.chip.test.ts) · [Back to the handoff](README.md)
