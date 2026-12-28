import type { ExactDate } from '../../contract/time/dates.ts';
import type { Window } from '../../contract/view.ts';
import type { Lamp, Plan } from '../plan/plan.ts';
import { exposureOf } from './exposure.ts';
import { byBrightest, litShare, pointsIn } from './points.ts';
import type { Round } from './round.ts';
import { type Halves, halvesOf } from './shares.ts';
import type { Stand } from './stand.ts';
import { gasIn, type Swarm, shiningIn, strewnIn, strewnRound } from './strewn.ts';
import { inFull, softly } from './widths.ts';

/* What a picture shows of deep space, and how bright. */

type SpaceInPlan = Pick<Plan, 'strewn' | 'points' | 'exposure'>;

export const NO_SPACE: SpaceInPlan = { strewn: [], points: [], exposure: 0 };

/**
 * How much less of the light of all stars a globe in full light leaves, as it fills the picture. It goes with how large the
 * globe looks. So the stars stand back behind a planet, and none goes out at once.
 */
const DAZZLED = 10;

export function spaceIn(
  seen: Pick<Round, 'things' | 'lights'>,
  lamps: readonly Lamp[],
  stand: Stand,
  date: ExactDate,
  window: Window,
): SpaceInPlan {
  // Where a picture goes flat, the ground fills all of it, and no sky shows over that.
  const full = inFull();
  const gone = (FIRST_SKY - stand.perspective / full) / (FIRST_SKY - LAST_SKY);
  const sky = 1 - softly(Math.min(1, Math.max(0, gone)));
  if (sky === 0) return NO_SPACE;
  const { across, down } = window.quality;
  const halves = halvesOf(window);
  const all = seen.things.flatMap((one) => strewnRound(one, stand, date));
  const gases = gasIn(all, stand, halves);
  const shining = shiningIn(all, stand, gases);
  // It is as bright as it would be in full depth. A flatter picture takes in less of the sky, and shows fewer stars.
  const share = shareTaken(halves, full);
  const taken = { short: Math.min(across, down), perspective: full, share, halves };
  const inTheDark = exposureOf([...shining.values()], taken, byBrightest(seen, stand));
  const dazzled = 1 + DAZZLED * Math.sqrt(litShare(seen, lamps, stand, halves));
  const exposure = (sky * inTheDark.all) / dazzled;
  const light = (swarm: Swarm) => {
    const one = shining.get(swarm);
    if (!one) return { times: 1, held: 1 };
    return { times: inTheDark.times(one), held: inTheDark.held(one) };
  };
  return {
    strewn: strewnIn(all, stand, exposure, halves, light, gases),
    points: pointsIn(seen, lamps, stand, exposure, halves),
    exposure,
  };
}

/** The sky goes out as a view flattens over a ground: from this share of the full depth of a picture down to the last. */
const [FIRST_SKY, LAST_SKY] = [0.8, 0.3];

/** Which share of all that lies round the eye a picture takes in. */
function shareTaken([aside, up]: Halves, perspective: number): number {
  const [x, y] = [aside * perspective, up * perspective];
  return Math.asin((x * y) / Math.sqrt((1 + x * x) * (1 + y * y))) / Math.PI;
}
