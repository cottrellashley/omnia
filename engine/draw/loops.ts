import type { Sight } from '../plan/eye.ts';
import { boxOf, showsThrough } from '../plan/land.ts';
import type { Plan } from '../plan/plan.ts';
import { type CoverHeld, showsWater } from '../stages/ground/cover.ts';

/**
 * How a picture goes on moving on the beat while its view and its date stand still. Samples of matter move evenly, with
 * every picture. Water moves in steps, as in a film that is drawn by hand.
 */
export type Loops = 'evenly' | 'in steps';

/** What the ball of a body looks like where all of it is sea, with the land lying on that. */
const SEA = 'sea';

/** How a picture of this plan moves on the beat, or nothing where all of it stands still. */
export function loopsIn(
  plan: Plan,
  held: CoverHeld,
  { drawn, reach }: Pick<Sight, 'drawn' | 'reach'>,
): Loops | undefined {
  if (plan.samples) return 'evenly';
  // Only ink and colour lays strokes on water.
  if (drawn === 0) return undefined;
  return showsSea(plan, reach) || showsWater(plan, held) ? 'in steps' : undefined;
}

/** Once a piece of ground has come out in full, nobody sees the ball under it any more, but for what lies past its rim. */
function showsSea(plan: Plan, reach: Sight['reach']): boolean {
  if (plan.lands.length > 0 && !showsThrough(plan, boxOf(reach))) return false;
  return plan.things.some(({ ball }) => ball?.look === SEA || ball?.from?.look === SEA);
}
