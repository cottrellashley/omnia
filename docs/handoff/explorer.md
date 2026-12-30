# The controls around the world

Keep the place in view while a visitor decides where to go next. Omnia has one camera and one date. A control can offer a destination, a scale or a time. The engine decides how to get there.

## Try it

1. Open the Earth. Press **?** or select the question mark beside the zoom buttons. Try the arrow keys inside the guide. Close it with Escape. The Earth should still face the same way.
2. Press **/** or select **Find**. Type *Moon*. Use the arrow keys to choose a result, then Enter to fly. Try a second search and dismiss it with Escape. The second search should leave the first destination alone.
3. Move along the timeline without pressing. The label gives the date under the pointer. The gold diamond stays at the actual date. A named event has its own date. Press Tab to reach its button and see the same preview.
4. Drag the timeline or choose an event to travel. Dragging stops playback. A broad date can resolve to a nearby daylight view. For a precise instant use **Details** and **Go to a date**.
5. Use Tab to reach the scale at the right. Up and right show a wider span, down and left a narrower one. Home goes to the smallest span, End to the largest. On the timeline, Home and End go to the first and last dates.
6. Open **Pages**, dock it on each side and resize the window. The toolbar, date and playback controls should fit the space left to the world. Try reverse playback on Earth with **Cities** selected.

## Rules for controls

| Situation | Behaviour |
|---|---|
| The visitor is deciding | Hovering, looking through suggestions and reading help send no travel command. Time already running can continue. A flight starts only on an explicit choice. |
| Two actions look alike | A drag or pinch is never a tap, even if it ends where it began. Two stationary clicks can start a flight. A sideways scroll alone never interrupts one. |
| Text is being entered | Keep ordinary typing and input method composition in the field. Remove the active suggestion immediately on a query change. A delayed response for a different query cannot be selected. |
| Keys have more than one meaning | The active window or field gets the key first. The guide keeps keyboard and wheel input inside it. Show focus on the item itself, including an item in the scrolling row of scales. |
| A view changes size | Use the size of the universe container for controls over the picture. The browser width includes any docked reader. Keep actions separate, shorten their labels before hiding them, and retain an accessible name for each icon. |
| A surface changes colour | Use a dark surface behind controls that sit over the world, including form fields. Keep the warm accent for the current choice, focus and active time. Test against both stars and bright terrain. |
| A control reports a quantity | Give the slider a numeric value and a spoken value in ordinary units. Use the release's limits and the same conversion as the action. The time axis is not linear. |

## Where changes belong

- [Input](../../apps/omnia/hand.ts) handles the picture. [The guide](../../apps/omnia/guide.ts) and [search](../../apps/omnia/find.ts) handle their own interactions. [Pages](pages.md) has a separate reading history and keys.
- [The toolbar and timeline](../../apps/omnia/index.html) use [the explorer stylesheet](../../apps/omnia/omnia.css). Keep permanent controls marked with `data-over-picture` so [labels](../../apps/omnia/names.ts) can avoid them. Avoid relying on the width of an adjacent label.
- [The scale](../../apps/omnia/ruler.ts) and [the row of names](../../apps/omnia/steps.ts) use the last picture. [The timeline](../../apps/omnia/foot.ts) passes the current scale and event list to [the preview](../../apps/omnia/preview.ts) when it redraws. The preview has no access to the engine.
- [The engine's travel rules](moving-and-time.md) govern flights, movement and the clock. Keep them out of the visual components. The separate local survey viewer has its own controls.

## Check a change

Run `npm test -- tests/omnia/hand.test.ts tests/omnia/scale-controls.chip.test.ts tests/omnia/omnia.chip.test.ts --no-file-parallelism` and the repository checks. Check keyboard, pointer, reduced motion, long dates, search with no matches, and the reader both open and closed. The layout test covers 1200 × 650, 640 × 400, 390 × 844, 390 × 400, 667 × 188 and 320 × 568. Also try a real touch device before making claims about touch handling.
