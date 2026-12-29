import { outOf } from '../../../contract/axes.ts';
import { directionOf, dot } from '../../../contract/directions.ts';
import type { Id } from '../../../contract/names.ts';
import type { Pair } from '../../../contract/places.ts';
import type { Shown } from '../../../engine/act/notices.ts';

/** A place on the globe at this date, in CSS pixels from the top left of the picture. */
export function project(
  { surface }: Pick<Shown, 'surface'>,
  body: Id,
  point: Pair,
  across: number,
  down: number,
): { x: number; y: number } | undefined {
  if (!surface || surface.thing !== body || surface.radius <= 0 || across <= 0 || down <= 0) return undefined;
  if (Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) return undefined;
  const { at, axes, radius, perspective } = surface;
  const normal = outOf(axes, directionOf(point));
  const right = at[0] + radius * normal[0];
  const up = at[1] + radius * normal[1];
  const toward = at[2] + radius * normal[2];
  const away = 1 - perspective * toward;
  // A place faces the eye only up to its horizon. With perspective that is less than half the globe.
  if (away <= 0 || dot(normal, [-perspective * right, -perspective * up, away]) <= 0) return undefined;
  const pixels = Math.min(across, down) / away;
  const x = across / 2 + right * pixels;
  const y = down / 2 - up * pixels;
  return x >= 0 && x < across && y >= 0 && y < down ? { x, y } : undefined;
}
