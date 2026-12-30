# A place to work beside the world

## The goal

Follow something that catches your eye. See what it is, open two related questions and try a change of date or scale. When you go back, each article should be where you left it. The world has one shared clock. A lesson can run a separate experiment. Opening a page or changing tabs must never set either of them in motion.

## Design rules

- **The world stays usable.** A tile shares the screen with the world. Drag, scroll, pinch and pick outside it. Typing, scrolling or reading inside it leaves the world alone. A single small title rests over the picture when the tile is collapsed.
- **Home is a live page.** Identify what the visitor has picked or what fills the picture. Tell them something worth following. Put the date and scale next to their controls. Keep technical identifiers out of the reading experience.
- **A tab is a task.** Keep each reading, search, draft or instrument in place while another tab is active. Opening a tool twice returns to the same tool. Home always stays in reach. Closing the tile preserves every tab in this session.
- **Use one visual language.** Let the sky show through a dark neutral surface. Reserve warm light for focus, selection and the current measurement. Use small, legible type, fine rules and space to separate groups. A heading should explain a subject. A control should show the value it changes.
- **Complexity follows intent.** A new tool gets a page within the tile. Its full controls appear when the visitor chooses the task. The world has no permanent toolbar or search box.

## Try a task

1. From Home, choose **The Earth** in the illustration to open **Why do the seasons change?** Move the year on the illustration. This changes only the figure.
2. Use the orbit at the start of the tab row to return to Home. Open **The Moon**, then choose **Time** on Home. Type a date and leave it unfinished.
3. Return to Earth. The figure and reading position should be intact. Return to Time. The date should still be waiting for you. Choose **Go** to move the shared clock.
4. Minimise the tile and turn the globe. Reopen the tile. Home should describe the new view, and each pinned article should still show its own subject.

**Explore** is the + in the tab row. It contains search, the library and the world tools available for the current release. **/** or **⌘/Ctrl K** opens Explore. A destination moves the world. A result marked **Read** opens an article. An article link continues in the same tab, with its own Back and Forward. Hold ⌘ or Ctrl while following it to start a separate reading. **Follow the view** keeps a live article open as the world changes.

The active tab has a close button. In the tab row, Left, Right, Home and End select tabs. Delete closes the active task. Scroll a long row or use the **…** menu to choose by full title. **…** also has the layout, world style, link and credits. Drag the gap in the bar to move the tile. Double-click the gap to fill the screen and return. Focus the bar in Float mode to move with the arrow keys or resize with Shift and the arrows.

## From a place to a question

On Earth, move across the globe. Home shows where the pointer meets the near side and estimates daylight there. A click keeps a point when you leave the world for the tile. A new click, Escape over the world or moving the camera releases it. A passing name can preview a different subject without replacing the selection. The compact title follows Home. Over another open page, a temporary caption identifies the pointer target without moving the page.

Choose **Catch the midnight Sun** on Home or in Explore. The question starts at a sampled latitude when available. Try a wrong answer, take the hint and try again. Drag the sky through a day or use its arrow keys. Look for a day without a sunset and then find one south of the equator. **Free play** keeps the unfinished question available. Sampling a new latitude from the globe there requires choosing **Use … from globe**. Switch tabs or minimise to pause playback. The lesson link opens at the beginning. Progress stays in this session.

The lake is an illustration. The model uses the geometry in the Earth reading, ignores refraction and measures a solar day against a level horizon. Its monthly anchors are the 21sts. Home uses approximate mean solar time for modern Cosmos dates. The engine can hold the lighting fixed at high speeds and uses its own orbit. Where a position or solar time is unavailable, Home offers the light experiment instead.

The illustration on Home is a place to try something. Drag across the daylight scene to preview an hour, or across the light track to measure the distance covered. Release to restore the current reading. Keyboard users can focus the illustration, use the arrow keys and return with Escape. The illustrated scene responds to the subject. Its artwork is illustrative and cannot be used to locate individual objects.

**How far can light travel?** takes a copy of the width when the experiment starts. Send the pulse, make a prediction and move the mirror to halve the round trip. The ruler assumes fixed space, even on a cosmological scale. It describes a distance divided by the speed of light. The age of the picture and the travel time through an expanding universe are different quantities. Leaving the tab pauses the pulse. The experiment keeps its width until you choose to use the latest span in free play or restart it.

The eye beside **Time** or **Zoom** switches that scale on or off. Choose the value itself to open the instrument. **Time scale** and **Zoom scale** in **…** toggle the same independent world instruments. The **On world** switch on each control page has the same effect. Each scale has its own remove button. Both start off and keep the last choice on this device. A full-screen page or too little room can temporarily hide a scale without changing the choice.

## Adding a page

- Start with what a person is trying to do. Put answers, figures, links and sources in a reading. Use an instrument when the task changes the world. Keep supporting choices with that task.
- The tile takes the existing picture and attention reports through `home.ts`. Keep changes in the tile. Never infer the visible subject from the object the camera follows. Keep the selected latitude while a pointer previews somewhere else.
- The shell in `apps/omnia/tabs.ts` owns selection, focus, the tab row, placement and minimising. The controls in `home.ts` open single instances of tools. Their panels live in `#tile-body`. Use the available width of the panel, not the width of the screen. A short panel must scroll.
- `pages/window.ts` owns article history, scroll and the active reading link. Authored articles have a stable key. A live article follows a settled subject. A pinned article changes only on explicit navigation. Keep IDs unique across inactive pages. Pause moving figures off screen.
- For a lesson, keep simulation state, guidance and the animation clock in its own page. The Daylight example uses `lesson.ts`, pure functions in `daylight.ts` and two canvas views of the same state. A reader or lesson may use the read-only `Look` from `look.ts`. Keep the field of view, pick, pointer and surface sample distinct. Never guess a position from a retained ground angle, an unclassified label or a point outside the globe.
- Optional controls on the picture share the tile controls’ commands, limits and readings. Use `world-scales.ts` for placement and preferences, `foot.ts` for dates and `ruler.ts` for width. Reserve space for labels with `data-over-picture` and keep any pointer capture through the end of the drag.
- Closing a History or Borders tab removes its layer. Merely switching tabs leaves its layer and work in place. A shared link may restore a published article and map settings. The layout and both world scale preferences are saved locally. Other tabs and unfinished edits belong to the current session.
- Check the actual picture with the tile open, collapsed, over a busy map, docked on either side and stacked on a phone. Try the keyboard, a long title and more tabs than fit. Verify that labels move clear of the tile and that pulling it over the world does not zoom the picture.
