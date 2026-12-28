import type { Id } from '../../contract/names.ts';
import type { Plan, Spot, ThingSeen } from '../../engine/plan/plan.ts';
import { shorterWay } from '../oracles/sides.ts';

/* What hour of the day a plan shows over the ground of a body. */

const DEGREES = 180 / Math.PI;

export const dot = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const minus = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const long = (a: Spot) => Math.hypot(...a);

/** The way straight up from the place under the eye, as the eye sees it. Where the eye does not lean, that is the way to it. */
export function upIn({ eye }: Plan): Spot {
  const tilt = (eye?.tilt ?? 0) / DEGREES;
  return [0, Math.sin(tilt), Math.cos(tilt)];
}

/** The body that a picture is about, and the way from there to the lamp that gives it the most light. */
interface Lit {
  readonly it: ThingSeen;
  readonly of: Id;
  readonly lamp: Spot;
}

export function bodyAndLamp(plan: Plan, body: Id): Lit | undefined {
  const it = plan.things.find(({ thing }) => thing === body);
  if (!it?.ball) return undefined;
  const lamps = plan.lamps
    .filter(({ thing }) => thing !== body)
    .map(({ thing, at, watts }) => ({ of: thing, way: minus(at, it.at), watts }))
    .toSorted((a, b) => b.watts / long(b.way) ** 2 - a.watts / long(a.way) ** 2);
  return lamps[0] && { it, of: lamps[0].of, lamp: lamps[0].way };
}

/** How far the lamp is past noon over the place under the eye, in degrees. Over a pole there is no hour. */
export function hourIn(plan: Plan, body: Id): number | undefined {
  const seen = bodyAndLamp(plan, body);
  const axes = seen?.it.ball?.axes;
  const up = upIn(plan);
  if (!seen || !axes || Math.abs(dot(axes[2], up)) > 0.999) return undefined;
  const longitude = (way: Spot) => Math.atan2(dot(way, axes[1]), dot(way, axes[0])) * DEGREES;
  return shorterWay(longitude(up) - longitude(seen.lamp));
}
