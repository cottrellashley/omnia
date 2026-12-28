import { isStable } from '../../contract/fit/ground.ts';
import { lightOnTheWay } from '../../contract/light.ts';
import type { Outside } from '../../contract/outside.ts';
import { comeTo, type Light, type Phase } from '../../contract/parts.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';

/* What a body is at a date, by decision note D-0048. */

/**
 * The ball that a body is at a date. While it goes from one phase to the next, its size, its shape and its light lie
 * between the two.
 */
export interface BallAt {
  /** The phase that began last. */
  readonly phase: Phase;
  /** The one before it, for as long as the body is still on its way from there. */
  readonly from?: Phase;
  /** How much of that way is gone, from 0 up to 1. */
  readonly share: number;
  readonly radius: number;
  /** How much shorter it is from pole to pole than across, as a share of that: 0 for a round ball. */
  readonly flat: number;
  readonly light?: Light;
}

/** The ball that a thing is at a date. Before its first phase it is none, and neither is it while its part is not there. */
export function ballAt({ life, body }: Outside, date: ExactDate): BallAt | undefined {
  if (!body || !isThere(date, life) || (body.life && !isThere(date, body.life))) return undefined;
  const { phases } = body;
  const at = phases.findLastIndex((phase) => !phase.date || compareDates(phase.date.date, date) <= 0);
  const [phase, from] = [phases[at], phases[at - 1]];
  if (!phase) return undefined;
  const { radius, flat = 0, light } = phase;
  const end = comeTo(phase);
  if (!from || !phase.date || !end || compareDates(date, end) >= 0) {
    return { phase, share: 1, radius, flat, ...(light && { light }) };
  }
  const share = shareGone(phase.date.date, end, date);
  const seen = lightOnTheWay(from.light, light, share);
  const between = (one: number, other: number) => one + share * (other - one);
  const shape = { radius: between(from.radius, radius), flat: between(from.flat ?? 0, flat) };
  return { phase, from, share, ...shape, ...(seen && { light: seen }) };
}

/** The light that a ball gives. At the very instant at which a light begins to come, it gives nothing yet. */
export function lightOf({ light }: BallAt): Light | undefined {
  return light && light.watts > 0 ? light : undefined;
}

/** Whether a ball has a ground. Its surface is stable then, or it is on its way to such a surface or from one. */
export function isGround({ phase, from = phase }: BallAt): boolean {
  return isStable(phase) || isStable(from);
}
