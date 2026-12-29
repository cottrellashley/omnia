import type { Law } from '../../../contract/laws.ts';
import type { Arms, Spread } from '../../../contract/spreads.ts';

/** The number by which the shaders know each sort of spread. */
export const SORTS = { ball: 0, disc: 1, web: 2 } as const satisfies Record<Law['sort'], number>;
/** And the one by which they know the lights of a catalogue, which follow from no spread. */
export const LISTED = 3;

export function armsOf(spread: Spread): Arms | undefined {
  return 'disc' in spread ? spread.disc.arms : undefined;
}

/** How much further round an arm lies, in rounds, for each step outward of its logarithm. It trails behind. */
export function windingOf({ pitch }: Arms): number {
  return 1 / Math.tan((pitch * Math.PI) / 180) / (2 * Math.PI);
}

/** The distance that half of all lies within, as a share of the radius. There an arm crosses longitude 0. */
export function crossingOf(spread: Spread): number {
  if (!('disc' in spread)) return 1;
  const { radius, hole = 0, half } = spread.disc;
  return (half ?? Math.sqrt((hole * hole + radius * radius) / 2)) / radius;
}
