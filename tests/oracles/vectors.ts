import { type Fraction, multiply, ONE, onCircle, type Precise } from './precise.ts';

/** Three distances along three axes. */
export type Vector = readonly [x: Precise, y: Precise, z: Precise];

/** Three directions of length 1, at right angles to each other. Seen from the end of z, y lies a quarter turn on from x. */
export type Axes = readonly [x: Vector, y: Vector, z: Vector];

export function add(a: Vector, b: Vector): Vector {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function subtract(a: Vector, b: Vector): Vector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scaled([x, y, z]: Vector, by: Precise): Vector {
  return [multiply(x, by), multiply(y, by), multiply(z, by)];
}

export function dot(a: Vector, b: Vector): Precise {
  return multiply(a[0], b[0]) + multiply(a[1], b[1]) + multiply(a[2], b[2]);
}

export function cross([ax, ay, az]: Vector, [bx, by, bz]: Vector): Vector {
  return [
    multiply(ay, bz) - multiply(az, by),
    multiply(az, bx) - multiply(ax, bz),
    multiply(ax, by) - multiply(ay, bx),
  ];
}

/** What lies so far along each of three axes. */
export function along([x, y, z]: Axes, [far, wide, high]: Vector): Vector {
  return add(add(scaled(x, far), scaled(y, wide)), scaled(z, high));
}

/** A vector turned about an axis of length 1, by so many whole turns. Seen from the end of the axis, it goes from x to y. */
export function turned(vector: Vector, axis: Vector, by: Fraction): Vector {
  const { sine, cosine } = onCircle(by);
  // What lies along the axis stays, and the rest goes round it.
  const still = scaled(axis, dot(vector, axis));
  const rest = subtract(vector, still);
  return add(still, add(scaled(rest, cosine), scaled(cross(axis, rest), sine)));
}

/** The axes that everything is measured along in the end. */
export const UPRIGHT: Axes = [
  [ONE, 0n, 0n],
  [0n, ONE, 0n],
  [0n, 0n, ONE],
];
