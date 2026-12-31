# A place to work beside the world

## The goal

Let the first view answer three questions. Where am I? What can I reach? What happens if I choose it? The Tile keeps the destinations, the preview and every page together in one frame. Preview any stop without losing your place. When you go back, each article should be where you left it. The world has one shared clock. A lesson can run a separate experiment. Opening a page or changing tabs must never set either of them in motion.

## Design rules

- **The world stays usable.** A tile shares the screen with the world. Drag, scroll, pinch and pick outside it. Typing, scrolling or reading inside it leaves the world alone. A single small title rests over the picture when the tile is collapsed.
- **Home is for discovery.** Start with the destinations that belong to the current view. Keep the live subject, width and date within reach. Leave search, instructions, lessons and article lists off Home. A thumbnail identifies a stop. Its size is independent of the size of the real object.
- **A tab is a task.** Keep each reading, search, draft or instrument in place while another tab is active. Opening a tool twice returns to the same tool. Home always stays in reach. Closing the tile preserves every tab in this session.
- **Use one visual language.** The cream paper and dark ink carry across the Tile. Serif headings and illustrations identify subjects. Blue identifies controls and previews. A rust mark follows the current scale. Use the same spacing and type choices for articles, instruments, maps and figures. Leave all artwork within the Tile.
- **Complexity follows intent.** A new tool gets a page within the tile. Its full controls appear when the visitor chooses the task. The world has no permanent toolbar or search box.

## The learning edition

When the owner’s book is present, **Learn** opens the [context map and personal path](learning.md). **Pages** also holds Library and Views. Search within Learn finds a field, question, subject, section or reading. Back returns through the book before it switches tasks. The world remains available beside it.

## Try a task

1. From Earth, trace the illustrations through New York to a brick. Move the pointer over a stop, or focus one and use the arrow keys. The name and span change while the world stays put. Click, tap or press Enter or Space to travel.
2. The events below the illustrations belong to the same view. Scroll, drag or swipe them. Expand Home to see a vertical chronology. Use the up and down arrows to preview dates there. Choosing an event visits its date.
3. Choose the live subject to open a reading, the width to adjust zoom or the date to control time. Leave a date unfinished. Choose **Library** and start an activity.
4. Choose **Pages** to see the open work. Return to the date draft. Use **Back** to retrace the route or **Home** to see the current view. Minimise the Tile and turn the globe. On reopening, Home should describe the new view.

**Views** groups the optional scales with five illustrated swatches for the ground styles. The illustrations identify palettes. Zoom down to see the style on the ground. At map scale on Earth, choose the switch beside **Borders** or **Historical places** to use that layer without travelling. Choose its name to open the full tool. Enabled layers stay within reach when you leave their range. The time and location still determine what the map can show.

**Library** starts with the existing lesson and simulation. A task marked **Continue** is already open. The historical maps appear in releases that supply them. Readings for the current subject and its neighbours come first. Their order stays put while you read. Try searching for “mirror” in the Library and then opening the same simulation through Search.

**Search** opens from the bar, **/** or **⌘/Ctrl K**. A destination moves the world. A result marked **Read** opens an article. An article has its own Back and Forward buttons. Hold ⌘ or Ctrl while following a link to start a separate reading. **Read along as I travel** keeps a live article open as the world changes.

**Pages** shows each open tab by type and name. On small screens look for the stacked pages with a count. Use the arrows, Home and End to focus a tab. Enter selects it. Delete or × closes it. Escape dismisses the list. The top bar stays available. **Tile and view options** holds layout, world style, link, help and credits. Drag a gap in the bar to move the Tile. Double-click a gap or use the expand button to fill the screen and return. Focus the bar in Float mode to move with the arrow keys or resize with Shift and the arrows.

## The live view

Home distinguishes **In view**, **Pointing at** and **Selected**. The current scale stays marked while another subject is previewed. On Earth, a click keeps a point when you leave the globe for the Tile. A new click, Escape over the world or moving the camera releases it. Over another open page, a temporary caption identifies the pointer target without moving the page.

**Tile and view options** has three **Text size** choices. Compact is the default, standard uses the previous body size and large increases it. The choice applies to the Tile and stays on the device when storage is available.

**Views** and **Tile and view options** share the same **Time scale** and **Zoom scale** switches. The **On world** switch on each control page has the same effect. Each scale has its own remove button. Both start off and keep the last choice on this device. A full-screen page or too little room can temporarily hide a scale without changing the choice.

Daylight starts at a sampled latitude when available. Light echo takes a copy of the width and assumes fixed space. Its moving pulse and mirror supply the values in its native MathML fractions. The return equation appears after the first question. Switching away or covering either activity pauses its clock. Keep future content separate from the navigation framework.

## Adding a page

- Start with what a person is trying to do. Put answers, figures, links and sources in a reading. Use an instrument when the task changes the world. Keep supporting choices with that task.
- The tile takes the existing picture and attention reports through `home.ts`. Keep changes in the tile. Never infer the visible subject from the object the camera follows. Keep the selected latitude while a pointer previews somewhere else.
- In `destinations.ts`, use the order of the reported steps and the date instrument’s named moments. Dates can arrive after the first frame. The time pins and current marker locate the nearest event on entry. Mark only a moment the instrument reports as current. Event spacing follows the labels. Keep the original controls mounted. Only explicit activation delegates to them.
- `covers.ts` maps exact subject IDs to twelve illustrations in `atlas-studies.webp`. Keep four columns and three rows in reading order. Other subjects and a pending or missing sheet use `miniatures.ts`. The portrait uses the same drawing and never reads the renderer.
- The two routes share one preview. With at least 315 CSS pixels of body height the dates reflow into a vertical chronology. The scale stays horizontal. Keep stop order and keyboard navigation aligned with the display. `scaleOffset` moves the underline between scales.
- Scope the theme selector to `#view-options #themes`. The separate Journey page has an unrelated `#themes` panel. A shared display rule can make a hidden menu intercept its controls.
- The shell in `apps/omnia/tabs.ts` owns selection, focus, Back, the Pages list, placement and minimising. The controls in `home.ts` open single instances of tools. Their panels live in `#tile-body`. Size the contents to the panel. A short panel must scroll.
- `pages/window.ts` owns article history, scroll and the active reading link. Authored articles have a stable key. A live article follows a settled subject. A pinned article changes only on explicit navigation. Keep IDs unique across inactive pages. Pause moving figures off screen.
- Give an activity a stable id, kind, title, search terms and cover in `activities.ts`. Add its panel to `#tile-body` and its title and lifecycle in `home.ts`. The same entry supplies Library and Search. A lesson plan can own an ordered set of plates within one tab. A standalone plate or simulation can own its own tab. A future recorded journey will need a player using the existing public controls. Opening a result or returning to the tab must leave travel awaiting an explicit choice.
- `workspace.ts` offers map controls according to the actual surface and width. The switches operate the existing map pages through the lazy loaders in `page.ts`. A switch and a page link are different actions. Keep the choice to show a layer separate from whether the current date has marks. Show the coverage supplied by the page. Keep unavailable datasets out of the list.
- Use the shared sheet sizes or multiply a type size by `--tile-text`. Keep touch targets and figures large enough at every text size. Leave the full date available to assistive technology when a narrow layout omits the clock.
- For a lesson, keep simulation state, guidance and the animation clock in its own page. The Daylight example uses `lesson.ts`, pure functions in `daylight.ts` and two canvas views of the same state. A reader or lesson may use the read-only `Look` from `look.ts`. Keep the field of view, pick, pointer and surface sample distinct. Never guess a position from a retained ground angle, an unclassified label or a point outside the globe.
- Optional controls on the picture share the tile controls’ commands, limits and readings. Use `world-scales.ts` for placement and preferences, `foot.ts` for dates and `ruler.ts` for width. Reserve space for labels with `data-over-picture` and keep any pointer capture through the end of the drag.
- Closing a History or Borders tab removes its layer. Merely switching tabs leaves its layer and work in place. A shared link may restore a published article and map settings. The layout and both world scale preferences are saved locally. Other tabs and unfinished edits belong to the current session.
- Check the actual picture with the tile open, collapsed, over a busy map, docked on either side and stacked on a phone. Try the keyboard, a long title and more tabs than fit. Verify that labels move clear of the tile and that pulling it over the world does not zoom the picture.
