# Home and the world

A visitor looking at the world gets one way into the site, **Home**. Keep the picture available for turning, zooming and picking objects. Leave the required source credits and the names of places on the picture. Search, playback and the zoom ruler stay out of the way until requested.

## Try it

1. Open **Home** in the corner. Check the subject and date under **In view**. The Time and Scale tiles show the current pace and width. The world continues at its existing pace while Home is open. Dismiss Home with the cross, a click outside or Escape.
2. Choose **Find a place or moment**, or press **/** from the world. Type *Moon* and choose a result with the arrow keys and Enter. Open Home again and check the new subject. Escape from a search returns to Home.
3. Select **Time**. Point along the timeline or tab to a named event to preview its date. The gold diamond stays at the actual date. Drag to seek or choose an event to travel. Dragging stops playback. A broad date can resolve to a nearby daylight view. For a precise instant use **Home → Details → Go to a date**.
4. Choose **Home → Scale**. The row of destinations and the ruler replace the timeline. Focus the ruler. Up and right show a wider span, down and left a narrower one. Home and End reach the extremes. Choose **Done** or press Escape to clear the controls.
5. Open **Pages** from Home. Dock the reader on either side. Try both Time and Scale in the space left over. In the full world, try **History** for lives and events and **Borders** for historical maps.
6. Press **?** from the picture or choose **How to explore** in Home. Close the guide with Escape to return to where you started.

## Rules for controls

| Situation | Behaviour |
|---|---|
| Adding a feature | Put it in the relevant tile or in its own window. A new feature does not earn a permanent button over the world. Keep the world usable without opening Home. |
| A tool opens | Show the requested controls together and give them a clear way back. Time and Scale take turns. An active map, a selection and a loading problem can offer actions in context. |
| The visitor is deciding | Hovering, looking through suggestions and reading help send no travel command. Time already running can continue. A flight starts only on an explicit choice. |
| Two actions look alike | A drag or pinch is never a tap, even if it ends where it began. Two stationary clicks can start a flight. A sideways scroll alone never interrupts one. |
| Text is being entered | Keep ordinary typing and input method composition in the field. Remove the active suggestion immediately on a query change. A delayed response for a different query cannot be selected. |
| Keys have more than one meaning | The active window or field gets the key first. Home, search and the guide keep keyboard and wheel input inside them. Show focus on the item itself, including an item in the scrolling row of scales. |
| A view changes size | Home uses the whole viewport. Use the size of the universe container for controls over the picture. The browser width includes any docked reader. Keep actions separate, shorten their labels before hiding them, and retain an accessible name for each icon. |
| A surface changes colour | Use a dark surface behind controls that sit over the world, including form fields. Keep the warm accent for the current choice, focus and active time. Test against both stars and bright terrain. |
| A control reports a quantity | Give the slider a numeric value and a spoken value in ordinary units. Use the release's limits and the same conversion as the action. The time axis is not linear. |

## Where changes belong

- [Input](../../apps/omnia/hand.ts) handles the picture. [The guide](../../apps/omnia/guide.ts) and [search](../../apps/omnia/find.ts) handle their own interactions. [Pages](pages.md) has a separate reading history and keys.
- [Home](../../apps/omnia/home.ts) reads the same title, date, pace and width as the controls. [Its layout](../../apps/omnia/home.css) uses a native modal dialog and the existing search popover. Keep one set of actions for tiles and shortcuts.
- [The page and timeline](../../apps/omnia/index.html) use [the explorer stylesheet](../../apps/omnia/omnia.css). Keep permanent controls marked with `data-over-picture` so [labels](../../apps/omnia/names.ts) can avoid them. Avoid relying on the width of an adjacent label.
- [The scale](../../apps/omnia/ruler.ts) and [the row of names](../../apps/omnia/steps.ts) use the last picture. [The timeline](../../apps/omnia/foot.ts) passes the current scale and event list to [the preview](../../apps/omnia/preview.ts) when it redraws. The preview has no access to the engine.
- [The engine's travel rules](moving-and-time.md) govern flights, movement and the clock. Keep them out of the visual components. The separate local survey viewer has its own controls.

## Check a change

Run `npm test -- tests/omnia/hand.test.ts tests/omnia/scale-controls.chip.test.ts tests/omnia/omnia.chip.test.ts --no-file-parallelism` and the repository checks. Check keyboard, pointer, reduced motion, long dates, search with no matches, and the reader both open and closed. The layout test covers 1200 × 650, 640 × 400, 390 × 844, 390 × 400, 667 × 188 and 320 × 568. Also try a real touch device before making claims about touch handling.
