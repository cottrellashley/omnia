# A place to work beside the world

## The goal

Let the first view answer three questions. Where am I? What can I reach? What happens if I choose it? The Tile keeps the destinations, the preview and every page together in one frame. Preview any stop without losing your place. When you go back, each article should be where you left it. The world has one shared clock. A lesson can run a separate experiment. Opening a page or changing tabs must never set either of them in motion.

## Design rules

- **The world stays usable.** A tile shares the screen with the world. Drag, scroll, pinch and pick outside it. Typing, scrolling or reading inside it leaves the world alone. A single small title rests over the picture when the tile is collapsed.
- **Home is for discovery.** Start with the destinations that belong to the current view. Keep the live subject, width and date within reach. Leave search, instructions, lessons and article lists off Home. A thumbnail identifies a stop. Its size is independent of the size of the real object.
- **A tab is a task.** Keep each reading, search, draft or instrument in place while another tab is active. Opening a tool twice returns to the same tool. Home always stays in reach. Closing the tile preserves every tab in this session.
- **Use one visual language.** Keep all artwork within the Tile. Use a graphite surface with a soft tint from the current cover. A white outline marks the current scale and blue marks what the visitor points to. Use the system typeface with a strong title, medium weight labels and regular gaps between controls. A heading should explain a subject. A control should show the value it changes.
- **Complexity follows intent.** A new tool gets a page within the tile. Its full controls appear when the visitor chooses the task. The world has no permanent toolbar or search box.

## Try a task

1. From the first Earth view, trace **Space** from the universe through New York to a brick. Point at the Milky Way, or focus a stop and use the arrow keys. The readout previews the name and proposed span. The world stays put. Activate a stop with a click, tap, Enter or Space. Expand Home to see several rows. Use the up and down arrows to move between rows.
2. Choose **Time**. Scroll or swipe the events. In the compact Tile you can also drag the track underneath to move through the list. Choosing an event visits its date. The date in the readout opens playback, precise dates and the return to the present. The width opens zoom controls.
3. Choose the current subject next to the chevron to open a reading. Choose the Omnia mark to return to Home. Use the **+** to open a nearby page. Open the date control and leave a date unfinished.
4. Switch between the two readings and the date control. The figures, reading positions and date draft should be intact. Minimise the tile and turn the globe. On reopening, Home should describe the new view.

**Views** groups the optional scales with five illustrated swatches for the ground styles. The illustrations identify palettes. Zoom down to see the style on the ground. At map scale on Earth, choose the switch beside **Borders** or **Historical places** to use that layer without travelling. Choose its name to open the full tool. Enabled layers stay within reach when you leave their range. The time and location still determine what the map can show.

**Library** starts with the existing lesson and simulation. A task marked **Continue** is open in another tab. Readings for the subject and nearby subjects come first on entry. The order stays put while you read. Try searching for “mirror” in the Library and then opening the same simulation through Explore.

**Explore** is the + in the tab row. It contains search, the library and the world tools available for the current release. **/** or **⌘/Ctrl K** opens Explore. A destination moves the world. A result marked **Read** opens an article. An article link continues in the same tab, with its own Back and Forward. Hold ⌘ or Ctrl while following it to start a separate reading. **Follow the view** keeps a live article open as the world changes.

On wide screens the open tabs move to the left when a page opens. On narrow screens they stay above the page. The active tab has a close button. Use the arrows, Home and End to select a tab. Delete closes the active task. Scroll a long list or use **Tile and view options** to choose by full title. The same menu has the layout, world style, link and credits. Drag the gap in the bar to move the tile. Double-click the gap to fill the screen and return. Focus the bar in Float mode to move with the arrow keys or resize with Shift and the arrows.

## The live view

Home normally shows the current subject. The attention label appears for a passing pointer or a selection. The white outline stays at the current scale while another subject can take the blue outline. On Earth, a click keeps a point when you leave the globe for the tile. A new click, Escape over the world or moving the camera releases it. Over another open page, a temporary caption identifies the pointer target without moving the page.

**Tile and view options** has three **Text size** choices. Compact is the default, standard uses the previous body size and large increases it. The choice applies to the Tile and stays on the device when storage is available.

**Views** and **Tile and view options** share the same **Time scale** and **Zoom scale** switches. The **On world** switch on each control page has the same effect. Each scale has its own remove button. Both start off and keep the last choice on this device. A full-screen page or too little room can temporarily hide a scale without changing the choice.

The activities in **Library** also appear under **New tab** and **Experiments**. Daylight starts at a sampled latitude when available. Light echo takes a copy of the width and assumes fixed space. Leaving either tab pauses its own clock. Keep future content separate from the navigation framework.

## Adding a page

- Start with what a person is trying to do. Put answers, figures, links and sources in a reading. Use an instrument when the task changes the world. Keep supporting choices with that task.
- The tile takes the existing picture and attention reports through `home.ts`. Keep changes in the tile. Never infer the visible subject from the object the camera follows. Keep the selected latitude while a pointer previews somewhere else.
- In `destinations.ts`, use the order of the reported steps and the date instrument’s named moments. Dates can arrive after the first frame. Keep the original controls mounted. Only an explicit activation delegates to them. The lower date track scrolls the list in event order, with equal space per event. It does not represent equal durations.
- `covers.ts` maps exact subject IDs to the twelve illustrations in `places.webp`. They are navigation art. Keep the three columns and four rows in reading order if replacing the sheet. Other subjects and a pending or missing sheet use `miniatures.ts`. The backdrop takes colour from the same canvas and never reads the renderer. The stop buttons stay still during preview.
- The height available inside the Tile determines the layout. At 314 CSS pixels of body height the lists reflow into vertically scrolling rows. The keyboard uses the displayed column count. Keep the original stop order and focus when resizing. `scaleOffset` pans the selected crop between neighbouring scales.
- Scope the theme selector to `#view-options #themes`. The separate Journey page has an unrelated `#themes` panel. A shared display rule can make a hidden menu intercept its controls. Only the open Tile uses a backdrop filter.
- The shell in `apps/omnia/tabs.ts` owns selection, focus, the tab row, placement and minimising. The controls in `home.ts` open single instances of tools. Their panels live in `#tile-body`. Use the available width of the panel, not the width of the screen. A short panel must scroll.
- `pages/window.ts` owns article history, scroll and the active reading link. Authored articles have a stable key. A live article follows a settled subject. A pinned article changes only on explicit navigation. Keep IDs unique across inactive pages. Pause moving figures off screen.
- Give an activity a stable id, kind, title, search terms and cover in `activities.ts`. Add its panel to `#tile-body` and its title and lifecycle in `home.ts`. The same entry supplies the Library and Explore. A lesson plan can own an ordered set of plates within one tab. A standalone plate or simulation can own its own tab. A future recorded journey will need a player using the existing public controls. Opening a result or returning to the tab must leave travel awaiting an explicit choice.
- `workspace.ts` offers map controls according to the actual surface and width. The switches operate the existing map pages through the lazy loaders in `page.ts`. A switch and a page link are different actions. Keep the choice to show a layer separate from whether the current date has marks. Show the coverage supplied by the page. Keep unavailable datasets out of the list.
- Use the shared sheet sizes or multiply a type size by `--tile-text`. Keep touch targets and figures large enough at every text size. Leave the full date available to assistive technology when a narrow layout omits the clock.
- For a lesson, keep simulation state, guidance and the animation clock in its own page. The Daylight example uses `lesson.ts`, pure functions in `daylight.ts` and two canvas views of the same state. A reader or lesson may use the read-only `Look` from `look.ts`. Keep the field of view, pick, pointer and surface sample distinct. Never guess a position from a retained ground angle, an unclassified label or a point outside the globe.
- Optional controls on the picture share the tile controls’ commands, limits and readings. Use `world-scales.ts` for placement and preferences, `foot.ts` for dates and `ruler.ts` for width. Reserve space for labels with `data-over-picture` and keep any pointer capture through the end of the drag.
- Closing a History or Borders tab removes its layer. Merely switching tabs leaves its layer and work in place. A shared link may restore a published article and map settings. The layout and both world scale preferences are saved locally. Other tabs and unfinished edits belong to the current session.
- Check the actual picture with the tile open, collapsed, over a busy map, docked on either side and stacked on a phone. Try the keyboard, a long title and more tabs than fit. Verify that labels move clear of the tile and that pulling it over the world does not zoom the picture.
