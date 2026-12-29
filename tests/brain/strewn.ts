import type { Id } from '../../contract/names.ts';
import type { Outside, SwarmOutside } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Window } from '../../contract/view.ts';
import { catalogueRead } from '../../engine/brain/catalogues.ts';
import type { Here } from '../../engine/brain/round.ts';
import { spaceIn } from '../../engine/brain/space.ts';
import type { Stand } from '../../engine/brain/stand.ts';
import { into, lookingFrom, minus, NO_WAY, UPRIGHT, type Vector } from '../../engine/brain/vectors.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';

/* Something strewn in space with no world round it, and views of it. */

/** As much perspective as every view in space has. */
export const PERSPECTIVE = inFull();

export const DAY_0: ExactDate = { day: 0, nanoseconds: 0 };

/** All that lies round a thing. It has always been there. */
export type Strewn = Pick<Outside, 'swarms' | 'clouds' | 'catalogue'>;

export interface Looking {
  /** In metres. */
  readonly width: number;
  /** The side from which the eye looks: a longitude and a latitude. */
  readonly from: Pair;
  /** What stands in the middle of the picture, in metres along the axes. Without this, it is the middle of the thing. */
  readonly at?: Vector;
  readonly date?: ExactDate;
}

/** One of several things in space, with all that lies round it. */
export interface Placed {
  readonly id: Id;
  /** In metres along the axes. */
  readonly at: Vector;
  readonly strewn: Strewn;
}

/** A plan of what the brain shows of all that lies round a thing. */
export function lookAt(strewn: Strewn, looking: Looking, window: Window): SpaceSeen {
  return lookAtAll([{ id: 'block:strewn', at: NO_WAY, strewn }], looking, window);
}

/** A plan of what the brain shows of all that lies round several things. */
export function lookAtAll(all: readonly Placed[], looking: Looking, window: Window): SpaceSeen {
  const { width, from, at = NO_WAY, date = DAY_0 } = looking;
  const eye = lookingFrom(from);
  const things = all.map(({ id, at: place, strewn }) => {
    const outside = { id, life: ALWAYS, maps: [], ...strewn } as unknown as Outside;
    const here = {
      outside,
      fixed: { axes: UPRIGHT },
      at: into(eye, minus(place, at)),
      width,
      share: 1,
      out: 1,
      shown: 1,
      alive: 1,
    };
    return here as unknown as Here;
  });
  const stand = { eye, width, perspective: PERSPECTIVE, high: 0 } as Stand;
  const space = spaceIn({ things, lights: [] }, [], stand, date, window);
  const { catalogue } = catalogueRead(ALL_HELD, things, stand, date, space);
  return { ...space, ...(catalogue && { catalogue }), width };
}

const ALL_HELD = { isHeld: () => true } as unknown as Known;

export type SpaceSeen = Pick<Plan, 'strewn' | 'points' | 'catalogue' | 'exposure' | 'width'>;

const ALWAYS = { start: { date: { day: -(10 ** 12), nanoseconds: 0 } } };

/** A swarm of lights in all that a test does not care about. */
export function lights(
  swarm: Pick<SwarmOutside, 'seed' | 'count' | 'spread'> & Partial<SwarmOutside>,
): SwarmOutside {
  const light = { watts: { least: 1e24, most: 1e30 }, kelvin: { least: 3000, most: 12_000 } };
  return { name: 'lights', look: 'stars', material: 'gas', each: { light }, ...swarm } as SwarmOutside;
}
