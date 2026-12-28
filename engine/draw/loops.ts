import { isWet } from '../../kit/looks/grounds.ts';
import type { Sight } from '../plan/eye.ts';
import { risenIn } from '../plan/land.ts';
import type { Plan } from '../plan/plan.ts';
import type { CoverHeld } from '../stages/ground/cover.ts';

/**
 * How a picture goes on moving on the beat while its view and its date stand still. Samples of matter move evenly, with
 * every picture. Water moves in steps, as in a film that is drawn by hand.
 */
export type Loops = 'evenly' | 'in steps';

/** What the ball of a body looks like where all of it is sea, with the land lying on that. */
const SEA = 'sea';

/** How a picture of this plan moves on the beat, or nothing where all of it stands still. */
export function loopsIn(plan: Plan, held: CoverHeld, { drawn }: Pick<Sight, 'drawn'>): Loops | undefined {
  if (plan.samples) return 'evenly';
  // Only ink and colour lays strokes on water.
  if (drawn === 0) return undefined;
  return showsSea(plan) || showsWaterClose(plan, held) ? 'in steps' : undefined;
}

/** Where a piece of ground has risen in full, nobody sees the ball under it any more. */
function showsSea(plan: Plan): boolean {
  if (plan.lands.length > 0 && risenIn(plan) === 1) return false;
  return plan.things.some(({ ball }) => ball?.look === SEA || ball?.from?.look === SEA);
}

function showsWaterClose({ stays }: Plan, held: CoverHeld): boolean {
  return stays.some(({ pages }) =>
    pages.some(({ page }) => held.cover(page)?.layers.some(({ look }) => isWet(look))),
  );
}
