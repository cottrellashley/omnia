# A place to work beside the world

## The goal

Follow something that catches your eye. See what it is, open two related questions and try a change of date or scale. When you go back, each article should be where you left it. There is one world and one clock. Opening a page or changing tabs must never set either of them in motion.

## Design rules

- **The world stays usable.** A tile shares the screen with the world. Drag, scroll, pinch and pick outside it. Typing, scrolling or reading inside it leaves the world alone. A single small title rests over the picture when the tile is collapsed.
- **Home is a live page.** Identify what the visitor has picked or what fills the picture. Tell them something worth following. Put the date and scale next to their controls. Keep technical identifiers out of the reading experience.
- **A tab is a task.** Keep each reading, search, draft or instrument in place while another tab is active. Opening a tool twice returns to the same tool. Home always stays in reach. Closing the tile preserves every tab in this session.
- **Use one visual language.** Let the sky show through a dark neutral surface. Reserve warm light for focus, selection and the current measurement. Use small, legible type, fine rules and space to separate groups. A heading should explain a subject. A control should show the value it changes.
- **Complexity follows intent.** A new tool gets a page within the tile. Its full controls appear when the visitor chooses the task. The world has no permanent toolbar or search box.

## Try a task

1. From Earth, choose **Why do the seasons change?** Move the year on the illustration. This changes only the figure.
2. Use the orbit at the start of the tab row to return to Home. Open **The Moon**, then choose **Time** on Home. Type a date and leave it unfinished.
3. Return to Earth. The figure and reading position should be intact. Return to Time. The date should still be waiting for you. Choose **Go** to move the shared clock.
4. Minimise the tile and turn the globe. Reopen the tile. Home should describe the new view, and each pinned article should still show its own subject.

**Explore** is the + in the tab row. It contains search, the library and the world tools available for the current release. **/** or **⌘/Ctrl K** opens Explore. A destination moves the world. A result marked **Read** opens an article. An article link continues in the same tab, with its own Back and Forward. Hold ⌘ or Ctrl while following it to start a separate reading. **Follow the view** keeps a live article open as the world changes.

The active tab has a close button. In the tab row, Left, Right, Home and End select tabs. Delete closes the active task. Scroll a long row or use the **…** menu to choose by full title. **…** also has the layout, world style, link and credits. Drag the gap in the bar to move the tile. Double-click the gap to fill the screen and return. Focus the bar in Float mode to move with the arrow keys or resize with Shift and the arrows.

## Adding a page

- Start with what a person is trying to do. Put answers, figures, links and sources in a reading. Use an instrument when the task changes the world. Keep supporting choices with that task.
- The shell in `apps/omnia/tabs.ts` owns selection, focus, the tab row, placement and minimising. The controls in `home.ts` open single instances of tools. Their panels live in `#tile-body`. Use the available width of the panel, not the width of the screen. A short panel must scroll.
- `pages/window.ts` owns article history, scroll and the active reading link. Authored articles have a stable key. A live article follows a settled subject. A pinned article changes only on explicit navigation. Keep IDs unique across inactive pages. Pause moving figures off screen.
- Closing a History or Borders tab removes its layer. Merely switching tabs leaves its layer and work in place. A shared link may restore a published article and map settings. Only the layout is saved as a local workspace preference. Other tabs and unfinished edits belong to the current session.
- Check the actual picture with the tile open, collapsed, over a busy map, docked on either side and stacked on a phone. Try the keyboard, a long title and more tabs than fit. Verify that labels move clear of the tile and that pulling it over the world does not zoom the picture.
