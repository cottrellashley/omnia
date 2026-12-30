import type { Common } from './known-ground.ts';
import type { Reserve } from './made.ts';
import { compassAt } from './plane.ts';
import type { Direction } from './tiles.ts';

/** A block of open ground in the globe's own coordinates, across the date line too. */
export function blockOf({ at, bearing, width, length }: Common): Reserve {
  const { up, east, north } = compassAt(at);
  const angle = (bearing * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const right: Direction = [
    east[0] * c - north[0] * s,
    east[1] * c - north[1] * s,
    east[2] * c - north[2] * s,
  ];
  return { up, halfWidth: width / 2, strip: { right, halfLength: length / 2 } };
}

/** Signed clearance outside the boundary. Match over_settlements on the chip.
 * Subtract before projecting so metre-scale offsets survive on large globes. */
export function clearance({ up, halfWidth, strip }: Reserve, way: Direction, radius: number) {
  const x = (way[0] - up[0]) * radius,
    y = (way[1] - up[1]) * radius,
    z = (way[2] - up[2]) * radius;
  const squared = x * x + y * y + z * z;
  if (!strip) return Math.sqrt(squared) - halfWidth;
  const [a, b, c] = strip.right;
  const across = x * a + y * b + z * c;
  const along = Math.sqrt(Math.max(0, squared - across * across));
  return Math.max(Math.abs(across) - halfWidth, along - strip.halfLength);
}
