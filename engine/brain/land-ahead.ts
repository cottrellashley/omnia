import type { Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Need, Stop } from '../plan/plan.ts';
import { pagesOfLand } from './land.ts';
import type { PictureAhead, PicturesAhead } from './lives-ahead.ts';
import { STEP } from './order.ts';

/**
 * The heights of the ground to ask for next, first things first.
 *
 * A picture has a few pages of them, and each is small. So all that the next pictures show comes first, whichever way the
 * view goes. Then come those for a drag and for the way out, and then those for the way in. As with the tiles of a map,
 * the order may stop at a `pause` until the next picture.
 */
export function* nextLands(
  known: Known,
  window: Window,
  { after, wider }: PicturesAhead,
  isComing: (page: Need) => boolean,
): Generator<Need | Stop, void> {
  const met = new Set<PictureAhead>();
  yield* missingFor(after(0));
  yield* missingFor(after(STEP));
  yield 'pause';
  yield* missingFor(after(2 * STEP));
  for (const times of [2, 4, 1 / 2]) yield* missingFor(wider(times));

  /** What is not coming yet for a picture. In a view that stands still, more than one picture is the same. */
  function* missingFor(picture: PictureAhead): Generator<Need | 'breath', void> {
    if (met.has(picture)) return;
    met.add(picture);
    yield 'breath';
    const { view, grounds } = picture;
    for (const need of pagesOfLand(known, view, window, grounds)) if (!isComing(need)) yield need;
  }
}
