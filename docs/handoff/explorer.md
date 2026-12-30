# A place to work beside the world

## The goal

Let the first view answer three questions. Where am I? What can I reach? What happens if I choose it? The Tile keeps the destinations, the preview and every page together in one frame. Preview any stop without losing your place. When you go back, each article should be where you left it. The world has one shared clock. A lesson can run a separate experiment. Opening a page or changing tabs must never set either of them in motion.

## Design rules

- **The world stays usable.** A tile shares the screen with the world. Drag, scroll, pinch and pick outside it. Typing, scrolling or reading inside it leaves the world alone. A single small title rests over the picture when the tile is collapsed.
- **Home is for discovery.** Start with the destinations that belong to the current view. Keep the live subject, width and date within reach. Leave search, instructions, lessons and article lists off Home. A thumbnail identifies a stop. Its size is independent of the size of the real object.
- **A tab is a task.** Keep each reading, search, draft or instrument in place while another tab is active. Opening a tool twice returns to the same tool. Home always stays in reach. Closing the tile preserves every tab in this session.
- **Use one visual language.** Keep all artwork within the Tile. Carry the colour of the preview into the background and reserve the pale blue light for focus, selection and the current measurement. Use compact type and fine rules to keep the names, actions and measurements distinct. A heading should explain a subject. A control should show the value it changes.
- **Complexity follows intent.** A new tool gets a page within the tile. Its full controls appear when the visitor chooses the task. The world has no permanent toolbar or search box.

## Try a task

1. From the first Earth view, trace **Space** from the universe through New York to a brick. Point at the Milky Way, or focus a stop and use the arrow keys. The picture on the left, its name and the proposed span change together. The world stays put. Activate a stop with a click, tap, Enter or Space. The short blue mark tracks progress between the scales.
2. Choose **Time**. Follow the points on the line. Scroll or swipe the events, or drag the narrow track underneath to move through the list. Choosing an event visits its date. The date in the readout opens playback, precise dates and the return to the present. The width opens zoom controls.
3. Choose the current subject next to the small arrow to open a reading. Choose the Omnia mark to return to Home. Use the **+** to open a nearby page. Open the date control and leave a date unfinished.
4. Switch between the two readings and the date control. The figures, reading positions and date draft should be intact. Minimise the tile and turn the globe. On reopening, Home should describe the new view.

**Explore** is the + in the tab row. It contains search, the library and the world tools available for the current release. **/** or **⌘/Ctrl K** opens Explore. A destination moves the world. A result marked **Read** opens an article. An article link continues in the same tab, with its own Back and Forward. Hold ⌘ or Ctrl while following it to start a separate reading. **Follow the view** keeps a live article open as the world changes.

On wide screens the open tabs move to the left when a page opens. On narrow screens they stay above the page. The active tab has a close button. Use the arrows, Home and End to select a tab. Delete closes the active task. Scroll a long list or use **Tile and view options** to choose by full title. The same menu has the layout, world style, link and credits. Drag the gap in the bar to move the tile. Double-click the gap to fill the screen and return. Focus the bar in Float mode to move with the arrow keys or resize with Shift and the arrows.

## The live view

The attention label distinguishes the current view, a passing pointer and a selection. A matching miniature brightens under the pointer while the blue mark stays at the actual scale. On Earth, a click keeps a point when you leave the globe for the tile. A new click, Escape over the world or moving the camera releases it. Over another open page, a temporary caption identifies the pointer target without moving the page.

The **Tile and view options** menu contains the independent **Time scale** and **Zoom scale** switches. The **On world** switch on each control page has the same effect. Each scale has its own remove button. Both start off and keep the last choice on this device. A full-screen page or too little room can temporarily hide a scale without changing the choice.

The previous experiments remain available through **New tab** and **Experiments**. Daylight starts at a sampled latitude when available. Light echo takes a copy of the width and assumes fixed space. Leaving either tab pauses its own clock. Keep future content separate from the navigation framework.

## Adding a page

- Start with what a person is trying to do. Put answers, figures, links and sources in a reading. Use an instrument when the task changes the world. Keep supporting choices with that task.
- The tile takes the existing picture and attention reports through `home.ts`. Keep changes in the tile. Never infer the visible subject from the object the camera follows. Keep the selected latitude while a pointer previews somewhere else.
- In `destinations.ts`, use the order of the reported steps and the date instrument’s named moments. Dates can arrive after the first frame. Keep the original controls mounted. Only an explicit activation delegates to them. The lower date track scrolls the list in event order, with equal space per event. It does not represent equal durations.
- `miniatures.ts` paints small transparent identifiers. Reuse the stop until its name or span changes. The large artwork copies pixels from that miniature. The Tile never reads the renderer’s canvas. Tilt only the illustrated cover so the underlying button stays still during a preview. `scaleOffset` in `tile-state.ts` uses logarithmic distance between consecutive widths and never interpolates through a visit elsewhere.
- The shell in `apps/omnia/tabs.ts` owns selection, focus, the tab row, placement and minimising. The controls in `home.ts` open single instances of tools. Their panels live in `#tile-body`. Use the available width of the panel, not the width of the screen. A short panel must scroll.
- `pages/window.ts` owns article history, scroll and the active reading link. Authored articles have a stable key. A live article follows a settled subject. A pinned article changes only on explicit navigation. Keep IDs unique across inactive pages. Pause moving figures off screen.
- For a lesson, keep simulation state, guidance and the animation clock in its own page. The Daylight example uses `lesson.ts`, pure functions in `daylight.ts` and two canvas views of the same state. A reader or lesson may use the read-only `Look` from `look.ts`. Keep the field of view, pick, pointer and surface sample distinct. Never guess a position from a retained ground angle, an unclassified label or a point outside the globe.
- Optional controls on the picture share the tile controls’ commands, limits and readings. Use `world-scales.ts` for placement and preferences, `foot.ts` for dates and `ruler.ts` for width. Reserve space for labels with `data-over-picture` and keep any pointer capture through the end of the drag.
- Closing a History or Borders tab removes its layer. Merely switching tabs leaves its layer and work in place. A shared link may restore a published article and map settings. The layout and both world scale preferences are saved locally. Other tabs and unfinished edits belong to the current session.
- Check the actual picture with the tile open, collapsed, over a busy map, docked on either side and stacked on a phone. Try the keyboard, a long title and more tabs than fit. Verify that labels move clear of the tile and that pulling it over the world does not zoom the picture.
