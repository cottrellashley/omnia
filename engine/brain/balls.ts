import { isStable } from '../../contract/fit/ground.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Light, Phase } from '../../contract/parts.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';

/* What a body is at a date, by decision note D-0048. */

/** The ball that a body is at a date. While it goes from one phase to the next, its size and its light lie between the two. */
export interface BallAt {
  /** The phase that began last. */
  readonly phase: Phase;
  /** The one before it, for as long as the body is still on its way from there. */
  readonly from?: Phase;
  /** How much of that way is gone, from 0 up to 1. */
  readonly share: number;
  readonly radius: number;
  readonly light?: Light;
}

/** The ball that a thing is at a date. Before its first phase it is none, and neither is it while its part is not there. */
export function ballAt({ life, body }: Outside, date: ExactDate): BallAt | undefined {
  if (!body || !isThere(date, life) || (body.life && !isThere(date, body.life))) return undefined;
  const { phases } = body;
  const at = phases.findLastIndex((phase) => !phase.date || compareDates(phase.date.date, date) <= 0);
  const [phase, from] = [phases[at], phases[at - 1]];
  if (!phase) return undefined;
  const { radius, light } = phase;
  const end = comeTo(phase);
  if (!from || !phase.date || !end || compareDates(date, end) >= 0) {
    return { phase, share: 1, radius, ...(light && { light }) };
  }
  const share = shareGone(phase.date.date, end, date);
  const seen = lightBetween(from.light, light, share);
  return { phase, from, share, radius: between(from.radius, radius, share), ...(seen && { light: seen }) };
}

/** The instant at which a body has come to a phase. A phase without a date is there from the start. */
export function comeTo({ date, takes }: Phase): ExactDate | undefined {
  return date && takes ? addSpan(date.date, takes) : date?.date;
}

/** A light that comes or goes has its own colour all the while. */
function lightBetween(from: Light | undefined, to: Light | undefined, share: number): Light | undefined {
  const [first, last] = [from ?? to, to ?? from];
  if (!first || !last) return undefined;
  return {
    watts: between(from?.watts ?? 0, to?.watts ?? 0, share),
    kelvin: between(first.kelvin, last.kelvin, share),
  };
}

/** So much of the way from one amount to another, gone at one speed. */
function between(from: number, to: number, share: number): number {
  return from + share * (to - from);
}

/** The light that a ball gives. At the very instant at which a light begins to come, it gives nothing yet. */
export function lightOf({ light }: BallAt): Light | undefined {
  return light && light.watts > 0 ? light : undefined;
}

/** Whether a ball has a ground. Its surface is stable then, or it is on its way to such a surface or from one. */
export function isGround({ phase, from = phase }: BallAt): boolean {
  return isStable(phase) || isStable(from);
}
