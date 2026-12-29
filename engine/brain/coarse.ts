import type { Outside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Ball } from '../plan/plan.ts';
import { comeIn, pictureOn } from './layers.ts';
import type { HeldBall } from './looks.ts';

/**
 * The coarse picture of the ground of a body at a date, as its parent holds it, and what all of that ground throws back.
 * There is neither while the body has no picture, nor where that has water in it.
 */
export function coarseOn(
  { outside, held }: { readonly outside: Outside; readonly held?: HeldBall },
  date: ExactDate,
): Pick<Ball, 'coarse' | 'tone'> {
  const map = held?.child.pictures && pictureOn(outside, date);
  const told = map && held.child.pictures.find((picture) => picture.map === map.name);
  if (!told) return {};
  const come = comeIn({ map }, outside, date);
  if (come === 0) return {};
  return { coarse: { page: held.page, grid: told.grid, come }, tone: { shares: told.tone, come } };
}
