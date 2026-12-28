import { sineAndCosine } from './angles.ts';
import { directionOf } from './directions.ts';
import type { PlateTurn } from './parts.ts';

/* How a plate lies, once it has turned about a pole. */

/**
 * A turn as four numbers: the way to its pole, times the sine of half of its angle, and the cosine of half of its angle.
 * Their squares add up to 1. Two turns after which a plate lies the same have the same four, or the same with every sign
 * changed.
 */
export type Quaternion = readonly [x: number, y: number, z: number, w: number];

export function quaternionOf({ pole, by }: Pick<PlateTurn, 'pole' | 'by'>): Quaternion {
  const [sine, cosine] = sineAndCosine(by / 2);
  const [x, y, z] = directionOf(pole);
  return [sine * x, sine * y, sine * z, cosine];
}

/** The turn that takes a plate from how it lies after one turn to how it lies after another, as the shorter of its two. */
export function turnBetween(from: Quaternion, to: Quaternion): Quaternion {
  const [x, y, z, w] = after(to, [-from[0], -from[1], -from[2], from[3]]);
  return w < 0 ? [-x, -y, -z, -w] : [x, y, z, w];
}

/** One turn, and then another. */
export function after([bx, by, bz, bw]: Quaternion, [ax, ay, az, aw]: Quaternion): Quaternion {
  return [
    bw * ax + bx * aw + by * az - bz * ay,
    bw * ay - bx * az + by * aw + bz * ax,
    bw * az + bx * ay - by * ax + bz * aw,
    bw * aw - bx * ax - by * ay - bz * az,
  ];
}

type Pole = Pick<PlateTurn, 'pole'>;

/** Whether two turns go about the same pole. The plate then goes from the one to the other by the difference of their angles. */
export function sharePole({ pole: one }: Pole, { pole: other }: Pole): boolean {
  return one[0] === other[0] && one[1] === other[1];
}
