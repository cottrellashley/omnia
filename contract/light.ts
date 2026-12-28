import type { LightFrom } from './outside.ts';
import type { Light } from './parts.ts';
import type { ExactDate } from './time/dates.ts';
import { notchAt, shareGone } from './time/notches.ts';

/* How light goes over from one lamp into another, and what a thing gives in all, by decision note D-0028. */

/**
 * The light on the way from one lamp to another, once a share of the way is gone. The one goes down as the other comes up,
 * both at one speed. The colour is the mean of the two, and each counts for as many watts as it still gives. So a light
 * that comes or goes keeps its own colour all the while.
 */
export function lightOnTheWay(
  from: Light | undefined,
  to: Light | undefined,
  share: number,
): Light | undefined {
  const [first, last] = [from ?? to, to ?? from];
  if (!first || !last) return undefined;
  const [before, after] = [from?.watts ?? 0, to?.watts ?? 0];
  const watts = before + share * (after - before);
  const ofTheLast = watts > 0 ? (share * after) / watts : 0;
  return { watts, kelvin: first.kelvin + ofTheLast * (last.kelvin - first.kelvin) };
}

/** All the light that a thing gives at a date, where its outside says so. When it is dark, it gives none. */
export function lightAt(lights: readonly LightFrom[], date: ExactDate): Light | undefined {
  const at = notchAt(
    lights.map(({ from }) => from),
    date,
  );
  const [now, next] = [lights[at], lights[at + 1]];
  if (!now?.blends || !next) return now?.light;
  const light = lightOnTheWay(now.light, next.light, shareGone(now.from, next.from, date));
  return light && light.watts > 0 ? light : undefined;
}
