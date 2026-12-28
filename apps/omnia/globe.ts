import { dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt } from '../../contract/plane.ts';

const rad = Math.PI / 180;
const unit = (v: number) => Math.max(-1, Math.min(1, v));
export const wrap = (degrees: number) => (((degrees % 360) + 540) % 360) - 180;
export const position = (x: number, y: number): Pair => [wrap(x), Math.max(-89.99999, Math.min(89.99999, y))];

/** Project a marker onto the same orthographic sphere the shader samples. */
export function pinAt(eye: Pair, point: Pair, radius: number): Pair | undefined {
  const axis = compassAt(eye),
    p = compassAt(point).up;
  if (dot(p, axis.up) < 0) return undefined;
  return [radius * dot(p, axis.east), radius * dot(p, axis.north)];
}

/** East and north from the picture centre in metres. The sky has no position. */
export function under(eye: Pair, east: number, north: number, radius: number): Pair | undefined {
  const x = east / radius,
    y = north / radius;
  if (x * x + y * y > 1) return undefined;
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const s = Math.sin(eye[1] * rad),
    c = Math.cos(eye[1] * rad);
  return position(eye[0] + Math.atan2(x, z * c - y * s) / rad, Math.asin(unit(y * c + z * s)) / rad);
}

/** Solve for the north-up eye that keeps the ground point under the pointer when the scale changes. */
export function hold(point: Pair, east: number, north: number, radius: number): Pair {
  const x = east / radius,
    y = north / radius;
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const latitude =
    Math.asin(unit(Math.sin(point[1] * rad) / Math.sqrt(Math.max(1e-12, 1 - x * x)))) - Math.atan2(y, z);
  return position(
    point[0] - Math.atan2(x, z * Math.cos(latitude) - y * Math.sin(latitude)) / rad,
    latitude / rad,
  );
}
export function distance(a: Pair, b: Pair, radius: number) {
  const x = Math.sin(((a[1] - b[1]) * rad) / 2),
    y = Math.sin(((a[0] - b[0]) * rad) / 2);
  return (
    2 *
    radius *
    Math.asin(unit(Math.hypot(x, y * Math.sqrt(Math.max(0, Math.cos(a[1] * rad) * Math.cos(b[1] * rad))))))
  );
}
export function between(a: Pair, b: Pair, t: number): Pair {
  if (t >= 1) return b;
  if (t <= 0) return a;
  return position(a[0] + wrap(b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
}
