import type { Outside, SwarmOutside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Window } from '../../contract/view.ts';
import type { Here } from '../../engine/brain/round.ts';
import { spaceIn } from '../../engine/brain/space.ts';
import type { Stand } from '../../engine/brain/stand.ts';
import { into, lookingFrom, NO_WAY, times, UPRIGHT, type Vector } from '../../engine/brain/vectors.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { Plan } from '../../engine/plan/plan.ts';

/* Something strewn in space with no world round it, and views of it. */

/** As much perspective as every view in space has. */
export const PERSPECTIVE = inFull();

export const DAY_0: ExactDate = { day: 0, nanoseconds: 0 };

/** All that lies round a thing. It has always been there. */
export type Strewn = Pick<Outside, 'swarms' | 'clouds'>;

export interface Looking {
  /** In metres. */
  readonly width: number;
  /** The side from which the eye looks: a longitude and a latitude. */
  readonly from: Pair;
  /** What stands in the middle of the picture, in metres along the axes. Without this, it is the middle of the thing. */
  readonly at?: Vector;
  readonly date?: ExactDate;
}

/** A plan of what the brain shows of all that lies round a thing. */
export function lookAt(strewn: Strewn, looking: Looking, window: Window): SpaceSeen {
  const { width, from, at = NO_WAY, date = DAY_0 } = looking;
  const eye = lookingFrom(from);
  const outside = { id: 'block:strewn', life: ALWAYS, maps: [], ...strewn } as unknown as Outside;
  const here = {
    outside,
    fixed: { axes: UPRIGHT },
    at: times(-1, into(eye, at)),
    width,
    share: 1,
    out: 1,
    shown: 1,
  };
  const things = [here as unknown as Here];
  const stand = { eye, width, perspective: PERSPECTIVE, high: 0 } as Stand;
  return { ...spaceIn({ things, lights: [] }, [], stand, date, window), width };
}

export type SpaceSeen = Pick<Plan, 'strewn' | 'points' | 'exposure' | 'width'>;

const ALWAYS = { start: { date: { day: -(10 ** 12), nanoseconds: 0 } } };

/** A swarm of lights in all that a test does not care about. */
export function lights(
  swarm: Pick<SwarmOutside, 'seed' | 'count' | 'spread'> & Partial<SwarmOutside>,
): SwarmOutside {
  const light = { watts: { least: 1e24, most: 1e30 }, kelvin: { least: 3000, most: 12_000 } };
  return { name: 'lights', look: 'stars', material: 'gas', each: { light }, ...swarm } as SwarmOutside;
}
