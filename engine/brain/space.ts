import type { ExactDate } from '../../contract/time/dates.ts';
import type { Window } from '../../contract/view.ts';
import type { Lamp, Plan } from '../plan/plan.ts';
import { exposureOf } from './exposure.ts';
import { byBrightest, litShare, pointsIn } from './points.ts';
import type { Round } from './round.ts';
import { type Halves, halvesOf } from './shares.ts';
import type { Stand } from './stand.ts';
import { shiningIn, strewnIn, strewnRound } from './strewn.ts';

/* What a picture shows of deep space, and how bright. */

type SpaceInPlan = Pick<Plan, 'strewn' | 'points' | 'exposure'>;

export const NO_SPACE: SpaceInPlan = { strewn: [], points: [], exposure: 0 };

/**
 * How much less of the light of all stars a globe in full light leaves, as it fills the picture. It goes with how large the
 * globe looks. So the stars stand back behind a planet, and none goes out at once.
 */
const DAZZLED = 10;

export function spaceIn(
  seen: Pick<Round, 'things' | 'lamps'>,
  lamps: readonly Lamp[],
  stand: Stand,
  date: ExactDate,
  window: Window,
): SpaceInPlan {
  const { perspective } = stand;
  // A flat picture is one of the ground, and no sky shows over it.
  if (perspective === 0) return NO_SPACE;
  const { across, down } = window.quality;
  const halves = halvesOf(window);
  const all = seen.things.flatMap((one) => strewnRound(one, stand, date));
  const shining = all.flatMap((round) => shiningIn(round, stand));
  const taken = { short: Math.min(across, down), perspective, share: shareTaken(halves, perspective) };
  const inTheDark = exposureOf(shining, taken) || byBrightest(seen, stand);
  const exposure = inTheDark / (1 + DAZZLED * Math.sqrt(litShare(seen, lamps, stand, halves)));
  return {
    strewn: strewnIn(all, stand, exposure, halves),
    points: pointsIn(seen, lamps, stand, exposure, halves),
    exposure,
  };
}

/** Which share of all that lies round the eye a picture takes in. */
function shareTaken([aside, up]: Halves, perspective: number): number {
  const [x, y] = [aside * perspective, up * perspective];
  return Math.asin((x * y) / Math.sqrt((1 + x * x) * (1 + y * y))) / Math.PI;
}
