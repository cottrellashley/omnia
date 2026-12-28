import { sineAndCosine } from './angles.ts';
import { type Axes, outOf, turnedOnZ, type Vector } from './axes.ts';
import type { Orbit } from './places.ts';

/*
 * The shape of an orbit: a circle, or an ellipse. What goes round on an ellipse has the middle of its parent in one of the
 * two points that an ellipse is drawn round. It goes fast where it is near, and slowly where it is far out.
 */

/** Where something is on its orbit. */
export interface OnOrbit {
  /** The way to it from the middle of its parent. */
  readonly way: Vector;
  /**
   * The way to it from the middle of the orbit itself, and beside that one the way that it goes there. They tell the whole
   * orbit. Each place on it lies so much of the first and so much of the second from its middle as the cosine and the sine
   * of one angle say. On a circle both are as long as the radius.
   */
  readonly out: Vector;
  readonly along: Vector;
}

/**
 * Where something is once it has gone so many degrees of its round since its zero, counted by time. The radius is that of the
 * date, and the axes are those of the orbit.
 */
export function onOrbit(
  { eccentricity = 0, nearest = 0 }: Orbit,
  circle: Axes,
  degrees: number,
  radius: number,
): OnOrbit {
  if (eccentricity === 0) {
    const [out, along] = turnedOnZ(circle, degrees).map((way) => {
      return way.map((part) => radius * part) as unknown as Vector;
    }) as unknown as Axes;
    return { way: out, out, along };
  }
  const axes = turnedOnZ(circle, nearest);
  const [sine, cosine] = sineAndCosine(fromItsMiddle(degrees, eccentricity));
  const narrow = radius * Math.sqrt((1 - eccentricity) * (1 + eccentricity));
  return {
    way: outOf(axes, [radius * (cosine - eccentricity), narrow * sine, 0]),
    out: outOf(axes, [radius * cosine, narrow * sine, 0]),
    along: outOf(axes, [-radius * sine, narrow * cosine, 0]),
  };
}

const DEGREES = 180 / Math.PI;

/**
 * How far round something is from the middle of its orbit, in degrees, where it is so far round by time. This is the rule of
 * Kepler: that angle, less the eccentricity times its sine, grows evenly.
 */
function fromItsMiddle(degrees: number, eccentricity: number): number {
  const off = degrees - Math.round(degrees / 360) * 360;
  // The way back is like the way out.
  const gone = Math.abs(off);
  let angle = Math.min(180, gone + eccentricity * DEGREES);
  // By the rule of Newton. It sets out beyond the angle that is asked for, and each step comes closer from there. Once one
  // does not, no digits are left.
  for (let step = 0; step < STEPS; step += 1) {
    const [sine, cosine] = sineAndCosine(angle);
    const next = angle - (angle - eccentricity * DEGREES * sine - gone) / (1 - eccentricity * cosine);
    if (next >= angle) break;
    angle = next;
  }
  return off < 0 ? -angle : angle;
}

/** It takes 6 steps on most orbits, and never as many as this. */
const STEPS = 100;
